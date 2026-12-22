# Rules

A user writes a rule such as "description contains X, set category Y". Transactions added afterwards get the category without being asked.

## Sub-features

- `rule-create` saves a rule with a condition and an action.
- `rule-apply` categorizes a new matching transaction.

## How to get to it (user POV)

- `Rules` in the sidebar, then `Add`.
- A selected transaction in the list, then `Create rule`.

## Driving it with securo ui

Preconditions:

- Baseline state. No rule is named `Verify gym`.

- **Fill the rule.** `Save` becomes enabled once the condition has a value and the action a category.
  ```sh
  $S ui - <<'PY'
  go("/rules")
  page.get_by_role("main").get_by_role("button", name="Add", exact=True).first.click()
  d = page.get_by_role("dialog", name="New Rule")
  d.get_by_placeholder("Ex: Uber").fill("Verify gym")
  d.get_by_placeholder("Value...").fill("VERIFYGYM")
  d.get_by_role("button", name="Select category...").click()
  page.get_by_role("option", name="Health", exact=True).click()
  expect(d.get_by_role("button", name="Save", exact=True)).to_be_enabled()
  shot("rules-01-form")
  PY
  ```
- **Save.** The rule is listed with its condition and `→ Health`.
  ```sh
  $S ui - <<'PY'
  page.get_by_role("dialog", name="New Rule").get_by_role("button", name="Save", exact=True).click()
  expect(page.get_by_role("dialog")).to_have_count(0)
  page.get_by_placeholder("Search rules...").fill("Verify gym")
  expect(page.get_by_text('Description contains "VERIFYGYM"')).to_be_visible()
  shot("rules-02-listed")
  PY
  ```
- **Trigger it.** Add a transaction that matches and leave its category empty. The saved row shows `Health`.
  ```sh
  $S ui - <<'PY'
  go("/transactions")
  page.get_by_role("main").get_by_role("button", name="Add Transaction").click()
  d = page.get_by_role("dialog", name="Add Transaction")
  d.get_by_label("Description").fill("VERIFYGYM MONTHLY")
  d.get_by_label("Amount").fill("30.00")
  d.get_by_label("Account").select_option(label="Wallet")
  expect(d.get_by_role("button", name="Category No category")).to_be_visible()
  d.get_by_role("button", name="Save", exact=True).click()
  expect(page.get_by_role("main").get_by_role("row").filter(has_text="VERIFYGYM MONTHLY")).to_contain_text("Health")
  shot("rules-03-applied")
  PY
  ```
- **Side effect.** The stored category is `Health`.
  ```sh
  $S ui - <<'PY'
  rows = db("select t.description, c.name category from transactions t left join categories c on c.id = t.category_id where t.description = 'VERIFYGYM MONTHLY'")
  assert rows == [{"description": "VERIFYGYM MONTHLY", "category": "Health"}], rows
  save("rules-04-db", rows)
  PY
  ```

## Gotchas

- `Add` matches several buttons on the page. The first one in `main` is the categorization rule's; the others belong to other sections.
- The dialog applies the rule to existing transactions by default. Uncheck that box when the proof is about new transactions only.
