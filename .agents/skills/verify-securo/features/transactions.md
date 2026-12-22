# Transactions

A user records an expense or income, finds it in the month's list, corrects it and deletes it. Account balances follow every change.

## Sub-features

- `tx-create` saves an entry with description, amount, category and account.
- `tx-search` narrows the list by text and says when nothing matches.
- `tx-edit` changes a saved entry.
- `tx-delete` removes it.

## How to get to it (user POV)

- `Transactions` in the sidebar, then `+ Add Transaction`.
- The `Add Transaction` icon button beside `Transactions` in the sidebar.
- An account's page, then `Add Transaction`.

## Driving it with securo ui

Preconditions:

- Baseline state. No transaction is named `Verify coffee beans`.

- **Fill the form.** The dialog shows the values and category `Groceries`.
  ```sh
  $S ui - <<'PY'
  go("/transactions")
  page.get_by_role("main").get_by_role("button", name="Add Transaction").click()
  d = page.get_by_role("dialog", name="Add Transaction")
  d.get_by_label("Description").fill("Verify coffee beans")
  d.get_by_label("Amount").fill("12.34")
  d.get_by_label("Account").select_option(label="Wallet")
  d.get_by_role("button", name="Category No category").click()
  page.get_by_role("option", name="Groceries", exact=True).click()
  expect(d.get_by_role("button", name="Category Groceries")).to_be_visible()
  shot("transactions-01-form")
  PY
  ```
- **Save.** `Transaction created` appears and the list has the row at $12.34.
  ```sh
  $S ui - <<'PY'
  page.get_by_role("dialog", name="Add Transaction").get_by_role("button", name="Save", exact=True).click()
  expect(page.get_by_text("Transaction created")).to_be_visible()
  row = page.get_by_role("main").get_by_role("row").filter(has_text="Verify coffee beans")
  expect(row).to_contain_text("12.34")
  expect(row).to_contain_text("Groceries")
  shot("transactions-02-saved")
  PY
  ```
- **Side effect.** One stored debit of 12.34 in `Groceries`, and `Wallet` at -12.34 when no other recipe used it.
  ```sh
  $S ui - <<'PY'
  rows = db("select t.description, t.amount::text, t.type, t.currency, c.name category, a.name account from transactions t join accounts a on a.id = t.account_id left join categories c on c.id = t.category_id where t.description = 'Verify coffee beans'")
  assert len(rows) == 1 and rows[0]["amount"] == "12.34" and rows[0]["type"] == "debit" and rows[0]["category"] == "Groceries", rows
  save("transactions-03-db", rows)
  listed = api("/api/transactions?q=coffee")
  assert listed["total"] == 1, listed["total"]
  save("transactions-03-api", {"transactions": listed, "accounts": [{"name": a["name"], "current_balance": a["current_balance"]} for a in api("/api/accounts")]})
  PY
  ```
- **Search.** `coffee` keeps the row; `volcano` shows `No transactions found`.
  ```sh
  $S ui - <<'PY'
  box = page.get_by_placeholder("Search transactions...")
  box.fill("coffee")
  expect(page.get_by_role("main").get_by_role("row").filter(has_text="Verify coffee beans")).to_be_visible()
  box.fill("volcano")
  expect(page.get_by_text("No transactions found").first).to_be_visible()
  shot("transactions-04-no-match")
  box.fill("")
  PY
  ```
- **Edit.** Open the row and change the amount. The list shows $15.00.
  ```sh
  $S ui - <<'PY'
  row = page.get_by_role("main").get_by_role("row").filter(has_text="Verify coffee beans")
  row.get_by_text("Verify coffee beans").click()
  d = page.get_by_role("dialog", name="Edit", exact=True)
  d.get_by_label("Amount").fill("15.00")
  d.get_by_role("button", name="Save", exact=True).click()
  expect(page.get_by_text("Transaction updated")).to_be_visible()
  expect(row).to_contain_text("15.00")
  shot("transactions-05-edited")
  PY
  ```
- **Delete.** Choose `Delete` in the dialog. The row is gone from the list and the database.
  ```sh
  $S ui - <<'PY'
  row = page.get_by_role("main").get_by_role("row").filter(has_text="Verify coffee beans")
  row.get_by_text("Verify coffee beans").click()
  page.get_by_role("dialog", name="Edit", exact=True).get_by_role("button", name="Delete", exact=True).click()
  expect(page.get_by_text("Transaction deleted")).to_be_visible()
  expect(row).to_have_count(0)
  shot("transactions-06-deleted")
  assert db("select 1 from transactions where description = 'Verify coffee beans'") == []
  PY
  ```

## Gotchas

- `Account` is preselected only while there is a single account. With more, `Save` does nothing until one is picked, and the browser's own "Please select an item" bubble appears in the screenshot but not in the ARIA snapshot. Always select it.
- `Delete` acts at once, with no confirmation.
- The list opens on the current month. An entry dated in another month is saved but not listed until the period changes.
