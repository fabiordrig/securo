# Accounts

A user adds an account by hand with an opening balance, sees it in the list and the sidebar, and opens it to read its movements.

## Sub-features

- `account-create` saves a manual account with type, currency and opening balance.
- `account-detail` shows the balance and an `Opening balance` movement.

## How to get to it (user POV)

- `Accounts` in the sidebar, then `Add Account`.
- An account's name in the sidebar's own `Accounts` list opens its page.

## Driving it with securo ui

Preconditions:

- Baseline state. No account is named `Verify Savings`.

- **Fill the form.**
  ```sh
  $S ui - <<'PY'
  go("/accounts")
  page.get_by_role("button", name="Add Account").click()
  d = page.get_by_role("dialog", name="Add Account")
  d.get_by_role("textbox").first.fill("Verify Savings")
  d.get_by_role("combobox").first.select_option("savings")
  d.get_by_label("Balance", exact=True).fill("250.00")
  shot("accounts-01-form")
  PY
  ```
- **Save.** `Account created` appears and the account is listed under `Manual Accounts`.
  ```sh
  $S ui - <<'PY'
  page.get_by_role("dialog", name="Add Account").get_by_role("button", name="Save").click()
  expect(page.get_by_text("Account created")).to_be_visible()
  expect(page.get_by_role("main").get_by_role("link", name="Verify Savings")).to_be_visible()
  shot("accounts-02-list")
  PY
  ```
- **Open it.** The page shows $250.00 and an `Opening balance` row.
  ```sh
  $S ui - <<'PY'
  page.get_by_role("main").get_by_role("link", name="Verify Savings").click()
  expect(page.get_by_role("heading", name="Verify Savings", level=1)).to_be_visible()
  expect(page.get_by_role("row").filter(has_text="Opening balance")).to_contain_text("$250.00")
  shot("accounts-03-detail")
  PY
  ```
- **Side effect.** The API returns a savings account at 250.
  ```sh
  $S ui - <<'PY'
  found = [a for a in api("/api/accounts") if a["name"] == "Verify Savings"]
  assert len(found) == 1 and found[0]["type"] == "savings" and float(found[0]["current_balance"]) == 250, found
  save("accounts-04-api", found)
  PY
  ```

## Gotchas

- `Account name`, `Type` and `Currency` in the dialog have no accessible name. Take them by position inside the dialog, as above.
