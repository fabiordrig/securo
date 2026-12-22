# Budgets

A user sets a monthly limit for a category and sees how much of it the month's spending used.

## Sub-features

- `budget-set` saves a limit for a category in the chosen month.
- `budget-spending` shows the category's spending beside the limit.

## How to get to it (user POV)

- `Budgets` in the sidebar.

## Driving it with securo ui

Preconditions:

- Baseline state. `Leisure` has no budget this month.

- **Spend something in the category.**
  ```sh
  $S ui - <<'PY'
  go("/transactions")
  page.get_by_role("main").get_by_role("button", name="Add Transaction").click()
  d = page.get_by_role("dialog", name="Add Transaction")
  d.get_by_label("Description").fill("Verify cinema")
  d.get_by_label("Amount").fill("20.00")
  d.get_by_label("Account").select_option(label="Wallet")
  d.get_by_role("button", name="Category No category").click()
  page.get_by_role("option", name="Leisure", exact=True).click()
  d.get_by_role("button", name="Save", exact=True).click()
  expect(page.get_by_text("Transaction created")).to_be_visible()
  PY
  ```
- **Set the limit.** Type 100 for `Leisure` and save. `Budgets saved` appears.
  ```sh
  $S ui - <<'PY'
  go("/budgets")
  page.get_by_label("Budget for Leisure").fill("100")
  shot("budgets-01-form")
  page.get_by_role("button", name="Save", exact=True).click()
  expect(page.get_by_text("Budgets saved")).to_be_visible()
  PY
  ```
- **Read it back.** After a reload the limit is still there and `Leisure` shows $20.00 spent.
  ```sh
  $S ui - <<'PY'
  page.reload()
  expect(page.get_by_label("Budget for Leisure")).to_have_value(re.compile(r"^100"))
  expect(page.get_by_text("Spending $20.00")).to_be_visible()
  shot("budgets-02-saved")
  PY
  ```
- **Side effect.** The comparison reports 100 budgeted and 20 spent.
  ```sh
  $S ui - <<'PY'
  found = [b for b in api("/api/budgets/comparison") if b["category_name"] == "Leisure"]
  assert len(found) == 1 and float(found[0]["budget_amount"]) == 100 and float(found[0]["actual_amount"]) == 20, found
  save("budgets-03-api", found)
  PY
  ```

## Gotchas

- The repeat toggle beside each limit is on by default, so a saved limit also applies to later months.
