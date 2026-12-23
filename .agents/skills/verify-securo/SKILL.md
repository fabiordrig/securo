---
name: verify-securo
description: Launch a disposable Securo (web app, API, worker, PostgreSQL, Redis) from this checkout, drive its web UI as a user would, and capture screenshots plus API or database proof. Use to verify a change in the running app, reproduce a UI bug, or produce evidence that a feature works.
---

# Verify Securo

One script does everything. Run it from the repository root:

```sh
S=.agents/skills/verify-securo/scripts/securo
$S launch                  # build this checkout, start it, sign the browser in
$S doctor                  # read-only: is this instance worth driving?
$S ui '<playwright code>'  # drive the open page; also reads code from stdin
$S logs backend            # last 80 lines of the named services, or of all
$S cleanup                 # remove the instance, keep the evidence
```

Needs Docker with Compose, `uv` and Google Chrome (`CHROME=<path>` for another Chromium). The first call downloads the Playwright client through `uv`.

## Launch

`$S launch` ends with `READY http://localhost:<port>` and the evidence folder. By then migrations have finished, the backend is healthy, the seed admin exists, and headless Chrome is signed in on the dashboard. A first build takes minutes, so run it in the background; later ones reuse the cache.

- **After editing code, run `launch` again.** The code is baked into the images, so nothing hot reloads. It rebuilds, applies new migrations, and keeps the data, ports and evidence folder.
- **Isolation.** The Compose project is `securo-verify-<hash of the checkout path>`, on free localhost ports, with its own volumes and Chrome profile. Worktrees can run side by side; one checkout has one instance, so do not drive it from two agents.
- **No secrets.** `.env` files, `secrets/` and provider variables in the shell are not read. The admin password is generated per launch and lives in `tmp/verify-securo/state/`, which `cleanup` deletes. Never put real bank, provider or API credentials in this instance.
- **Differences from `docker compose up`:** no bind mounts, no `celery-beat` (scheduled jobs do not fire), Tesouro Direto and benchmarks off, first-run conversation skipped.
- **Docker not running:** `open -g -a OrbStack` starts it, along with any of the owner's containers set to restart. If you started it, stop it at the end with `orbctl stop`.

## Doctor

`$S doctor` exits 1 if any line is `FAIL`: services running, port mapped by our project, containers built from the current source, API through the frontend, migrations at head, login, browser alive. Run it before driving and whenever something looks off. `runs this checkout` fails after an edit in `backend/` or `frontend/`: launch again.

## Drive

Start from the [feature map](features/README.md) and follow the file for the feature. The page persists between `ui` calls. The code is synchronous Playwright for Python with these names:

| Name | What it does |
|---|---|
| `page`, `expect`, `re` | the open page, Playwright assertions, regex |
| `go("/path")` | open a route of this instance |
| `tree("main")` | ARIA snapshot of a region: use it to find roles and names |
| `shot("name")` | screenshot and ARIA snapshot into the evidence folder |
| `api("/api/...")` | GET as the signed-in user |
| `db("select ...")` | rows from PostgreSQL, in a read-only session |
| `save("name", data)` | JSON into the evidence folder |
| `login()`, `OUT` | sign in again; the evidence folder as a `Path` |

The value of the last expression is printed. An exception exits 1 and saves `failure-<time>.png`: open that image first, since browser validation bubbles appear only there.

```sh
$S ui 'go("/budgets"); page.get_by_label("Previous month").wait_for(); tree()'
```

Console errors, failed requests and HTTP errors seen during a call go to `browser-errors.log` in the evidence folder. `qa-open`, `qa` and `qa-close` belong to the [qa-cliente](../qa-cliente/SKILL.md) skill: a separate browser, for any URL, without `api` or `db`.

## Evidence

Everything goes to `tmp/verify-securo/evidence/<launch time>/`, which git ignores. `actions.log` records each `ui` call and its result. A proof has:

- the user's path through the UI. `api` and `db` only read; do not create the state under test through them.
- a `shot` of the action and one of the result. Look at the images before reporting.
- the side effect, from `api` or `db`, stored with `save`.

A failed step is a finding. Report it; do not loosen the assertion to pass.

## Cleanup

`$S cleanup` stops the Chrome it started, removes its containers, networks and volumes, and deletes `tmp/verify-securo/state/`. Evidence stays. Run it after failed runs too. It works after a half-finished launch, and `--images` also removes the two images it built.
