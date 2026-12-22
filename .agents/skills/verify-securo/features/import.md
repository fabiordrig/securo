# Import

A user loads a bank statement file, reviews what was read, picks the account and imports it. The import can be undone as a whole.

## Sub-features

- `import-preview` reads the file and lists its rows before anything is saved.
- `import-confirm` saves the rows into the chosen account and logs the import.
- `import-undo` removes every row the import created.

## How to get to it (user POV)

- `Import` in the sidebar, then click or drop a file (OFX, CSV, XLSX, QIF, CAMT).

## Driving it with securo ui

Preconditions:

- Baseline state. The import history has no `statement.csv`.

- **Choose a file.** The preview lists two rows and the import button stays disabled until an account is picked.
  ```sh
  $S ui - <<'PY'
  from datetime import date
  today = date.today().isoformat()
  statement = OUT / "statement.csv"
  statement.write_text(f"date,description,amount\n{today},Verify import rent,-45.00\n{today},Verify import refund,10.00\n")
  go("/import")
  page.locator("input[type=file]").first.set_input_files(statement)
  expect(page.get_by_text("2 transactions · format CSV")).to_be_visible()
  expect(page.get_by_role("button", name="Import 2 transactions")).to_be_disabled()
  assert db("select 1 from transactions where description like 'Verify import%'") == []
  shot("import-01-preview")
  PY
  ```
- **Import into Wallet.** The history shows `statement.csv` with 2 rows.
  ```sh
  $S ui - <<'PY'
  page.get_by_role("combobox").filter(has_text="Select account").select_option(label="Wallet (Checking)")
  page.get_by_role("button", name="Import 2 transactions").click()
  expect(page.get_by_role("row").filter(has_text="statement.csv")).to_contain_text("2")
  shot("import-02-history")
  PY
  ```
- **Side effect.** Two rows, one debit and one credit, in the list and in the database.
  ```sh
  $S ui - <<'PY'
  rows = db("select description, amount::text, type, source from transactions where description like 'Verify import%' order by description")
  assert [(r["amount"], r["type"]) for r in rows] == [("10.00", "credit"), ("45.00", "debit")], rows
  save("import-03-db", rows)
  go("/transactions")
  expect(page.get_by_role("row").filter(has_text="Verify import rent")).to_be_visible()
  shot("import-03-transactions")
  PY
  ```
- **Undo.** The history row and both transactions disappear.
  ```sh
  $S ui - <<'PY'
  go("/import")
  row = page.get_by_role("row").filter(has_text="statement.csv")
  row.get_by_role("button", name="Undo import").click()
  page.get_by_role("dialog").get_by_role("button", name="Delete all").click()
  expect(page.get_by_text("Import undone")).to_be_visible()
  expect(row).to_have_count(0)
  shot("import-04-undone")
  assert db("select 1 from transactions where description like 'Verify import%'") == []
  PY
  ```

## Gotchas

- The file input is hidden. Set the file on it; clicking the drop zone opens a native picker the harness cannot drive.
- `Skip duplicate transactions` is on by default, so importing the same rows twice imports nothing the second time.
