# Securo verification map

The maintained source for verifying what a user can do in Securo. Read this index, then follow the matching feature file.

## Baseline preconditions

- `$S launch` printed `READY` and `$S doctor` has no `FAIL` line, with `S=.agents/skills/verify-securo/scripts/securo` and the repository root as working directory.
- Seed state: one admin (`verify@example.com`, English, USD) in the `Personal` workspace, one `Wallet` checking account at $0.00, the default categories and the default rules. No transactions, budgets or bank connections.
- The browser is signed in. Off in this instance: bank providers, AI agents, plugins, email, scheduled jobs.

## Driving conventions

- Recipes are literal. They create rows named `Verify ...`, so each runs once per launch and in any order. To repeat one, delete its rows in the UI or do `cleanup` and `launch`.
- Address controls by role and accessible name. Scope to `page.get_by_role("main")` or the dialog: the sidebar repeats several names.
- The page stays open between `ui` calls, so a step continues where the previous one stopped.

## Proof and skip reporting

- Take `shot()` of the action (filled form) and of the result. Each writes a PNG and an ARIA snapshot; the sidebar shows `Running version verify-<commit>-<diff hash>`.
- Pair a mutation with a second view: `api()` or `db()`, stored with `save()`.
- Name artifacts `<feature>-<nn>-<what>` and report which entry point was used.
- An entry point listed in a feature file and not driven is reported as not verified.

## Feature entry contract

One H1, one paragraph, then exactly: `Sub-features`, `How to get to it (user POV)`, `Driving it with securo ui`, `Gotchas`. No implementation details.

## Features

- [Transactions](./transactions.md): add, find, edit and delete an entry.
- [Accounts](./accounts.md): add a manual account and read its balance.
- [Import](./import.md): load a statement file, and undo it.
- [Rules](./rules.md): categorize new transactions automatically.
- [Budgets](./budgets.md): set a monthly limit and compare it with spending.

Not mapped yet: first-run setup and conversation, reports, assets, goals, recurring, groups, invoices, bank connections, agents, plugins.
