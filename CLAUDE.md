# Paid & Penalized — site monorepo

Code for paidandpenalized.org: a family of explainer sites for CMS hospital payment programs.
**This repo is public.** Write every file, commit message and comment as if the world reads it.

## Never in this repo
- PHI of any kind. Public, aggregate CMS/federal data only.
- Partner or collaborator names, idea ratings, compensation, or private planning reasoning.
- Restricted third-party material: CPT descriptors, copyrighted guides, proprietary measure specs (see `NOTICE`).

## Planning context
- Planning lives in a separate private repo. Sessions may read it (e.g., `--add-dir`) for context, **read-only**,
  and never copy text, briefs, ratings or names from it into this repo. Restate what you need in your own words.
- Specs go in `docs/specs/`, implementation plans in `docs/plans/`. Both are public.

## Layout
- `engine/js/`: shared plain ES modules. Top-level files (`csv.js`, `stats.js`) are program-neutral.
  Program formulas live in `engine/js/<program>/` as pure functions (data in, result out; no `fs`, network, DOM
  or clock) so the page build and the browser share one copy.
- `sites/<program>/`, `hub/`: sites import the engine, never each other. `hub/` is the family landing page. A site's
  own CSS (`sites/<program>/web/styles.css`, `hub/styles.css`) is a stylesheet of its own, linked after the shared one;
  its browser scripts are in `client/`.
- `web/`: what every page shares: `site.js` (name, origin, the hub's release state, each site's path, names and release state,
  and the registry of every program, live and under consideration), `programs.js` (the programs' method constants and deks), `render/`
  (escaping, formatting, the page shell, and `components.js`: page parts a site fills with its own words),
  `styles/` (`tokens.css` is the only CSS or JS file under `web/` or `hub/` that may hold a color value (hex, rgb/hsl, or a named color); `transparent`, `currentColor` and forced-colors system colors are allowed anywhere; `favicon.svg` is the one other file with colors, since an icon can't read CSS variables), self-hosted fonts with their
  licenses, the favicon, and the share cards (`share-card.js`: each page's link-preview image; the PNGs and their stamp
  in `og/`, drawn by `tools/og/`).
- `pipeline/site/`: the page build. `build.js` empties `dist/`, builds the assets (`assets.js`: the shared stylesheet,
  `tokens.css` then the rest of `web/styles/` but the chart and what-if kit (`KIT_STYLES`, which a program site's own
  sheet carries; the chart kit is `charts-map.css`, the part the hub's page of a hospital outside the programs draws, then
  `charts.css`, and the hub's sheet carries `charts-map.css` alone); a stylesheet per site from its manifest's `styles`, named by its id, which
  its pages link after the shared one through `layout.js` `page({ sheets })`; one ES module per JS entry, led by the
  license notices of any package code it bundles; all content-hashed), writes the hub's data asset once and computes the shell's facts that every
  page shows (`ctx.assets.shell`), then runs each site in its `SITES` list (hub last). Each site exports
  a manifest `{ id, entries, styles, generate }` from its generator (`sites/<program>/web/generate.js`,
  `hub/pages.js`). Generators write only through the context (`context.js`: `emit` for pages and files, `asset` for
  hashed data, `robotsFor`, the one indexing rule). Last, the build writes Cloudflare's `dist/_headers`
  (`headers.js`: the CSP, security headers, caching, `X-Robots-Tag: noindex` on every build but production, and
  the parser and matcher that read it back as Cloudflare does) and `dist/_redirects` (`redirects.js`: the short links,
  302s to the Inpatient-Only lookup's own site until it moves under `/ipo/`, and their parser and matcher). `serve.js`
  previews `dist/` locally with those headers and short links. `dist/` is build output and gitignored.
- `data/pinned/`: CMS inputs pinned byte-for-byte; `manifest.json` records SHA-256, source URL and dates.
  A test fails if a pinned file changes. Files of 10 MiB (10,485,760 bytes) or more never go in git: the pre-commit
  hook blocks them and a test fails on any tracked file that size.
- `data/curated/`: this site's own tables, not CMS files, each row with its sources and held to its schema in `schemas/`.
  `ownership.json` lists the hospitals whose Care Compare owner type is wrong (`listed`, and `ownership`, the value used
  instead); the hospital master reads it, and the build stops when Care Compare gives anything but `listed`, so a row goes
  when CMS catches up. A change to it is a methods change (`docs/METHODS-LOG.md`, `hospital`).
- `pipeline/`: build-time Node helpers (repo files, the data-contract envelope). File I/O and the clock live here
  and in `sites/*/pipeline/`, never in `engine/`.
- `engine/py/pp_engine/` (pure: no file, network or clock access) and `pipeline/py/pp_pipeline/` (file I/O, CLIs):
  stdlib-only Python, 3.9 or later; CI runs 3.12. Run everything through `python3 -I pipeline/py/run.py
  <test|emit|extract-pos>`, which puts both packages on the path; nothing is installed. Python and JS write
  identical JSON text (numbers as JavaScript prints them, keys in UTF-16 order); shared vectors in
  `schemas/conformance/` pin it.
- The hospital master, `data/emitted/hospital/fy<YYYY>/hospital_master.json`: one record per CCN in Care Compare,
  the IPPS impact file or any program file, with per-program `inProgram` and a reason code (rules and order in
  `pp_engine/master.py` and `docs/METHODS-LOG.md`) and a location (point, county, CBSA, region; rules in
  `pp_engine/location.py`). Sites join on it by CCN. A test (`pipeline/py/pp_pipeline/tests/test_tdr_check.py`) still requires the retired Thirty Day Readmissions site's
  hospitals' names and locations to equal those of a master built on the Care Compare file it used
  (`hgi-2026-07`); a second test holds that the shipped master, on the newer file, differs from that build only in
  Care Compare's own fields, and only for hospitals whose Care Compare row changed. Two commands use the network, both run by hand and never by
  the build or the tests: `run.py geocode` (the Census Geocoder; its output is a pinned input) and `make refresh`
  (CMS's files from data.cms.gov; below).
- The HCRIS layer, `data/emitted/hcris/fy<YYYY>/hcris.json` (FY2011 on): Medicare cost reports, one row per acute or
  critical access hospital and HCRIS year, rebuilt from per-year cells tables pinned from CMS's zips (rules in
  `pp_engine/hcris/`, files in `pp_pipeline/hcris/`, commands under `run.py hcris`). Sites read it through
  `pp_engine.hcris.reader` (design: `docs/specs/2026-11-05-hcris-layer-design.md`). CMS's raw zips stay out of git.
- `schemas/`: JSON Schemas for every emitted file (`common.schema.json` holds the envelope and CCN definitions),
  validated by `engine/js/schema.js`, which throws on any keyword it doesn't support. `schemas/conformance/`
  holds language-neutral test cases; `engine/py/pp_engine/schema.py`, the Python twin, passes the same set.
- `data/emitted/<site>/fy<YYYY>/`: each site's emitted data, committed. It is the golden snapshot: a test
  rebuilds it from the pins and must match. Every file carries `schema_version`, `methods_version`,
  `source_manifest`, `sources`, `built_at`, `fy`.

## Rules
- **Aim high visually.** Pages should be creative and visually impressive, with many analyses and graphs that let readers explore the data. Start from an existing site's page components and improve on them; a section of text usually sits beside a figure. Draft first, then verify: claims and copy review follow the look and never cut a visual.
- **Anchor on CMS.** Every reproduction must equal CMS's published values exactly where CMS publishes them.
  Acceptance tests must pass or the build fails.
- **No hand-typed numbers.** Every number in page copy or code comes from data. Exceptions: method constants
  (e.g., the 5th/95th percentiles) and documented tolerances.
- **Test fixtures name no hospital.** Pick rows by property ("a row with an assigned measure"), or use synthetic
  rows.
- **Dependencies: few, pinned, flagged.** The engine, the pipeline's data code and their tests use none; tests run on
  Node's built-in `node:test` (`npm test`, which needs no browser). The page build uses esbuild, d3-scale, d3-array and
  d3-format (dev dependencies) and d3-geo and topojson-client (dependencies: the maps); parts of d3 reach the HACRP
  program page's script, which carries their license notices (`pipeline/site/assets.js` `licenseNotice`; `NOTICE`).
  The browser checks (`npm run e2e`, `tools/e2e/`) use playwright and axe-core, and the share cards' generator
  (`npm run og`) uses playwright too (`package-lock.json`; CI runs `npm ci`). The README's Dependencies section lists
  them. Flag anything more, and any other install or download (including a Playwright browser), to Dalton before
  running it. Pin exact versions.
- **Commit identity:** `275741810+daltonhaslam@users.noreply.github.com` (repo-local `user.email`).
- **Review gates** at each milestone: `/simplify` → tests → `/code-review` → `/security-review`
  (the last when a change touches external input or credentials).
- **Emitted data changes need a reason on record** in the same change, or CI's change gate fails
  (`tools/ci/change-gate.js` has the exact rule). The corrections log is append-only: a change that edits,
  retypes or deletes a dated entry fails, so a typo in an entry is fixed by a new entry. Removing an entry is Dalton's
  call. A plain removal is a standalone change: the gate fails on its PR and on the push to `main` after the
  merge, then passes again. Private information is different: deleting the file leaves the text in git history,
  so it needs a history rewrite and force-push instead (Dalton's OK; the gate refuses the lost base, so check
  that range by hand). A new entry
  `corrections/YYYY-MM-DD-<slug>.md` (a real calendar date; a regular `.md` file under 1 MiB with non-blank text
  that isn't a copy of any `.md` already under `corrections/`) covers the whole change. Otherwise each changed emitted file must be:
  - **new** (a first emission); or
  - **re-pinned**: an input's SHA-256 changes in the same change, with the same `sources` and `methods_version`
    and a `source_manifest` that is the true hash at HEAD. Pin and `make emit` go together. Adding or dropping
    an input doesn't count; that's a methods change; or
  - **bumped**: its own `methods_version` moved to its site's new newest `## <site> methods_version N` heading
    in `docs/METHODS-LOG.md`, added in the same change.
  Deleting or renaming an emitted file needs a corrections entry. Tests require each site's newest year to carry
  the newest version; older years keep theirs. Run `make emit` after any engine or pin change (the golden test
  fails until you do); it keeps `built_at` when nothing else changed.
- **Commit hooks** (`make hooks`, once per clone): pre-commit blocks files of 10 MiB or more, strings from a
  private blocklist, and secrets (gitleaks); commit-msg checks the message against the blocklist. The blocklist
  lives outside the repo (`~/.config/paid-and-penalized/blocklist.txt`, or `$PP_BLOCKLIST`) and is never copied
  in, quoted, or echoed; hits report only an entry number. Tests use invented names.
- **CI** (`.github/workflows/ci.yml`): actions pinned by full SHA, a read-only token, no `pull_request_target`,
  no `${{ }}` inside `run:` (pass values through `env`). `tools/test/workflow.test.js` enforces these.
- **Deploy** (`wrangler.jsonc`): a static-assets Cloudflare Worker serving `dist/` at paidandpenalized.org only
  (workers.dev off). Workers Builds deploys each merge to `main` as the production build; preview builds are off.
- **Outward actions need Dalton's explicit OK in the session:** pushing to a public remote, changing repo
  visibility, deploys, DNS, GitHub Releases.

## Commands
- `npm ci`: once per clone, installs the pinned build dependencies (`make build` and its tests need them).
- `make test`: all tests (`npm test`, then `python3 -I pipeline/py/run.py test`), including the golden checks.
- `make emit`: rebuild `data/emitted/` from the pins (both emitters).
- `make hooks`: point git at `.githooks/`.
- `make build`: write the site to `dist/`. Every build is `noindex` unless `PP_ENV=production` (Workers Builds' build of
  `main` is production too: `buildEnv` in `pipeline/site/context.js`). `PP_ENV` is `production`, `preview` or unset;
  any other value stops the build.
- `make serve`: preview `dist/` at http://127.0.0.1:8080/.
- `make refresh SITE=<site>`: a dry run of a site's data refresh (`pipeline/py/pp_pipeline/refresh.py`; sites and their
  CMS datasets in `refresh_sites.py`). Fetches each dataset's current file from data.cms.gov, pins what changed (a new
  year keeps the old year's pin under its archive id), runs `make emit`, the site's reproduction report and `make test`,
  diffs `data/emitted/` against `main`, and writes the pull request's text (pins, checks, golden diff, the steps left
  by hand) to a temporary folder. Only `data/pinned/` and `data/emitted/` change; nothing is committed. `PR=1` (from
  an up-to-date `main`, or the `refresh-<site>-<date>` branch it makes) also commits those two folders on that branch,
  runs the change gate, pushes and opens a draft pull request: a push to this public repo, so it needs Dalton's OK in
  the session. When a step fails (a new year also needs code; the run's list says which), it stops on that branch: fix
  and commit there, then run it again; the pins are already current and it goes on from the rebuild.
- `npm run og`: redraw the share cards (`web/og/<id>.png`, 1200×630) in the installed Google Chrome and rewrite
  `web/og/stamp.json`. A test fails when a card is stale (its data, the tokens, the fonts or its design changed): run it
  and commit the PNGs and the stamp. The build only copies them (it runs with no browser). Not part of `make test`.
- `npm run e2e`: browser checks over `dist/` (run `make build` first), served with its real `_headers`; a test that takes over 3 minutes fails. Chromium runs the
  installed Google Chrome (the Chromium Playwright installs when `CI` is set); `E2E_ENGINE=firefox` or `webkit` picks
  another engine; `E2E_BASE_URL=<url>` tests a running site instead of serving `dist/` (the build still picks the pages). Not part of
  `make test`.
  On a Mac, run WebKit (here and in `e2e:launch`) as `caffeinate -u -d -i npm run ...`: Playwright's WebKit since 1.65 sends
  clicks to the wrong place once the display sleeps and the screen locks, and tests then time out
  (microsoft/playwright#44960). Drop this when a fixed Playwright is pinned.
- `E2E_BASE_URL=<site> npm run e2e:launch`: the launch check, run by hand where all three browser engines are installed.
  Compares the site's live response headers with `dist/_headers` first (home, program and hospital pages, a request for
  each `_headers` rule, an unknown path, a missing hashed asset, two redirects with their Location: the program
  page without its "/" and `/404.html`, and each short link in `_redirects`), then runs `npm run e2e` on Chromium, Firefox and WebKit
  against the site. Needs a `dist/` built from the deployed commit the way it was deployed (`PP_ENV=production make build` for the live
  site). CI's `browser` job runs `npm run e2e` on Chromium only.
