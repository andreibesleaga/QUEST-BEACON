# BEACON — Final audit and state of the product (2026-12-07)

> **What this is.** The latest audit of the product, and the one page that states everything as it is on
> `main` on 7 December 2026: what is built and working (§4), every data source and what the ones that are
> not live need (§5), how the delivery stands against the five judging criteria and the Phase-2 concept
> (§6), where its scope ends and what would extend it (§7), and the state of the reference deployment (§8). It replaces the audit of
> 16 September 2026, which is kept in [`../archive/audit/`](../archive/audit/FINAL-AUDIT-2026-09-16.md).
> Every figure was produced on that day from the repository, from the CI run on this tree, or from the
> running deployment; nothing is quoted from memory. §9 says how to produce each one again.

## 1. Verdict

**The product is complete, gated, live and consistent with its documents.** The audit read the Phase-2
concept, the Phase-3 entry, every current document and the code against each other, and checked the running
deployment. The whole path works: map and layers, cited report, prediction, public report, human
verification, alert approval, delivery, routing and logistics.

On the same day the product gained a resizable layout, a tab that now shows on every build, two more live
sources, a header whose data age follows the newest live read, and documents that say exactly what the code
does (§3). Where the scope ends, and what would
extend it, is in §7.

Gates on this tree (CI on the same tree as `main`, 2026-12-07): type check 0 errors · lint 0 · format
clean · **0 boundary violations in 929 modules** · **5,515 tests passed, 6 skipped** (411 test files passed and 1 skipped, of 412),
every coverage floor met · production build OK · integration against a real PostgreSQL, 23 of 23 tables ·
**220 browser tests passed, 32 skipped, 0 failed** · 0 known vulnerabilities in production dependencies ·
0 open code-scanning findings · 0 open secret-scanning findings.

**Update of 2026-12-08.** A click-through of the running page in a browser, as each of the four roles, found
five faults that the server-side checks had not shown. All five were fixed that day, with 17 new tests
(`CHANGELOG.md`, Unreleased, "Fixed" and "Changed"): a report sent with no incident selected was stored
but did not appear in the queue on screen until a reload; the Verify tab said "Queue clear" to a reader the
server had refused; the damage and needs panel refused a table that holds two incidents, which the shipped
reference data does; tasking a resource was refused on a deployment with a database, because the store
wrote the incident's domain id into a uuid column; and the "no live incident" notice took a full-width
block of the toolbar. The test count in this document is the one of 8 December (5,515; it was 5,498 on
7 December). Nothing else in the audit changed.

## 2. What was checked, and how

1. **Promised against built.** The Phase-2 documents (concept, requirements, architecture, data sources,
   responsible data, form answers), the Phase-3 entry, the front page, the judge matrix, the guides and the
   configuration reference were read against the code and the settings of the reference deployment. Each
   promise was classed as built, built and switched off, partly built, or not built, with the file that
   shows it.
2. **Counts** were derived again from the tree: adapters (`config/adapters.json`), adapters used by a
   region (`config/regions.json`), regions, languages (`messages/`), map layers (`LAYER_IDS`), API paths
   (`docs/api/openapi.yaml`), tables (`schemas/schema.sql`), decision records, tests, modules.
3. **The reference deployment** was started from "off", checked with live data only, switched once to the
   labelled exercise incident to walk the whole alert path, and switched back (§8).
4. **Every data source that was not live** was looked at one by one: its setting, the provider's current
   address, and what would make it live (§5).
5. **Recorded issues.** Every open, known, residual or deferred item in the register, the specification's
   limits section, the security baseline, the changelog and the code comments was checked for whether it
   is still true.
6. **Links.** Every relative link in every Markdown file was resolved by script. Two do not resolve; both
   are inside the archived build backlog and point to working files that were never part of the repository.

## 3. What this audit improved

| Improvement | Result |
|---|---|
| A divider between the map and the panels | Drag it, or move it with the arrow keys, to give the panels more room on a desktop screen; a double click sets it back. 20 unit tests and a browser spec; right-to-left covered (`app/_components/dock-resizer.tsx`) |
| The Anticipatory tab shows on every Docker build | Its flag is now a build argument (`infra/Dockerfile`, `infra/docker-compose.yml`); before, the browser removed the tab the server had drawn |
| Two more sources live | The Romanian weather service (ANM), and GloFAS river points in all five regions (§5.2) |
| The header's data age follows the newest live read | On a quiet map the header now shows how many minutes ago a source last answered live; before, it counted from the oldest stored source record. Four unit tests (`app/_components/status-strip.tsx`) |
| The documents say exactly what the code does | Three statements made precise: the Phase-2 sentence on the front page now names its exceptions; the drill composition is described as tested code without a screen; `FEATURE_SPATIAL` is documented as `turf` |
| One list of what is open | The [register](UNIMPLEMENTED_REGISTER.md) now shows open items first and everything closed since as done; ten scope boundaries of the Phase-2 concept were added to it |
| Only current documents in place | `docs/README.md` lists them by purpose; the earlier records are in `docs/archive/`, each marked at its top and listed in [`../archive/README.md`](../archive/README.md) |
| Current figures everywhere | Test, module and source counts in the front page, the judge matrix, the summary and `llms.txt` are those of §1 and §5 |

The repository as it was before that day is the tag
[`snapshot-2026-12-07`](https://github.com/andreibesleaga/QUEST-BEACON/tree/snapshot-2026-12-07); the contest
entry is the tag `v1.0.0-submission`. Every change is dated in [`../../CHANGELOG.md`](../../CHANGELOG.md).

## 4. What is built and working

### 4.1 Product surfaces

"On" means switched on and seen working on the reference deployment on 2026-12-07.

| Surface | State | Where |
|---|---|---|
| Common operating picture: 15 map layers (fire, flood, storm, flood zones, infrastructure, outage, cell, weather, cameras, exposure, reports, prediction, route, shelters, and a satellite precipitation overlay), each with its own LIVE / CACHED / MOCK / DB badge, plus an accessible list that carries the same features | on | `app/_components/map`, `app/_lib/types.ts` |
| Resizable layout: a divider between the map and the panels; light and dark; phone, tablet and desktop | on | `app/_components/cop-layout.tsx`, `dock-resizer.tsx` |
| Situation report: figures computed before the model writes, every claim cited, news fusion ranked by authority, escalation trend; the same report with AI off | on | `src/application/sitrep-synthesis` |
| Prediction: fire spread cone, flood zone ∩ forecast crest, likelihood and lead time, predicted impact (population, shelter demand), each with method, inputs and uncertainty | on | `src/application/prediction-projection`, `impact` |
| Public report (SOS): consent, human verification, position visible by role, deletion on the retention date | on | `src/domain/public-report.ts`, `routes/queue.ts` |
| Alerting: threshold rules raise drafts only; CAP v1.2 (JSON and XML), all-clear, approval by a signed-in person only; Telegram broadcast after approval | on | `src/adapters/interop`, `alerting`, `channels/messaging` |
| Evacuation routing: road routes from OpenRouteService that avoid hazard polygons; a labelled straight-line fallback | on | `src/adapters/routing` |
| Logistics: resource roster, tasking, shelter capacity against demand, pre-positioning from predictions, EDXL-RM exchange through the API, EDXL-SitRep | on | `src/adapters/logistics`, `routes/logistics.ts` |
| Operator panels: supplies, volunteer teams, shelter status, damage reports, EMS overlay; incident summary export; casualty tally | on; they show the operator's records when the database holds them and labelled samples otherwise | `routes/panels.ts` |
| Anticipatory action: five illustrative early-action protocols as data, a deterministic trigger engine, a governance ledger | on (tab shown since 2026-12-07) | `config/eap`, `src/application/anticipatory` |
| Live views: camera layers that link out, external context links, the citizen live-view link | on | `src/adapters/sources`, `app/_components/panels` |
| AI compliance gateway in front of every model call: role scope, rate limit, breaker, firewall, policy, redaction, cost limits, hash-chained audit; fails closed | on | `src/adapters/compliance` |
| Image analysis (advisory, with consent, screened for personal details) | on | `src/adapters/ai/vision` |
| Sign-in and roles: named accounts, session token, a role check on every route (public, responder, verifier, emergency manager) | on | `rbac.ts`, `credentials.ts` |
| Persistence: 23 tables; reports, audit trail, logistics, report history, citations and routes survive a restart | on | `src/adapters/persistence` |
| Live updates: server-sent events with a polling fallback; all sources read again every 300 s; a half-built picture is never shown | on | `routes/stream.ts`, `live-composition.ts` |
| 14 languages, right-to-left for Arabic and Urdu; official texts stay in their original language | on | `messages/`, `app/_lib/i18n.tsx` |
| Channels: HTTP API (36 paths), command line, Telegram | on | `src/adapters/channels` |
| Sustainability disclosure | on | `GET /.well-known/sustainability` |
| Installable app that keeps the last public picture offline and says when it was saved | built and tested; a build option, off on the reference deployment | `public/sw.js`, `app/_lib/pwa` |
| Ranked outlook section in the report panel | built and tested; a build option, off | `outlook-panel.tsx` |
| Stricter CAP profile for IPAWS (`CAP_PROFILE=ipaws`) | built and tested; off | `src/config/cap-profiles.ts` |
| Database editor for the operator's own records (Directus) | deployed; started on request | `docs/OPERATOR_GUIDE.md` |
| Deployment: Docker, Compose, Kubernetes manifests, and the Railway reference | Railway in use; the others provided and documented | `infra/` |

### 4.2 Counts, derived from the tree on 2026-12-07

| What | Count | Where |
|---|---|---|
| Source adapters registered · used by at least one region | 45 · 41 | `config/adapters.json`, `config/regions.json` |
| Regions · languages | 5 · 14 | `config/regions.json`, `messages/` |
| Map layers | 15 | `LAYER_IDS` in `app/_lib/types.ts` |
| API paths | 36 | `docs/api/openapi.yaml` |
| Database tables | 23 | `schemas/schema.sql` |
| Decision records | 50 files (001–048, 008a, and two that share 036) | `docs/architecture/decisions/` |
| Tests · test files | 5,515 passed, 6 skipped (2026-12-08) · 411 passed, 1 skipped, of 412 | CI, `npm test` |
| Browser tests | 220 passed, 32 skipped | CI, Playwright, 4 device sizes × 5 regions |
| Modules under the boundary rules | 929, 0 violations | `./node_modules/.bin/depcruise src app` |

### 4.3 Quality gates and scanners

- **CI, six lanes, all green on this tree:** static (type check, lint, format, boundaries), unit with
  coverage floors (99% on domain and application), build, integration (migrations against a real
  PostgreSQL; 23 tables asserted), browser (Playwright with axe for WCAG 2.2 AA, visual baselines, live
  push, a real offline reload), security (dependency audit, secret scan, OSV; non-blocking).
- **Production dependencies:** `npm audit --omit=dev` reports 0 vulnerabilities.
- **Development tooling:** GitHub lists four open advisories, two each in `happy-dom` and `tinypool`
  (test tooling). None is in the code that runs; the updates are scheduled with the next tooling update.
- **GitHub scanners:** 0 open code-scanning findings, 0 open secret-scanning findings.
- **Browsers:** the automated tests run in Chromium, in four device sizes. Other browsers were tried by
  hand, not by the gates.

## 5. Data sources

### 5.1 The 45 adapters

38 can serve live data on free credentials: 29 with no key and 9 with a free key. The other 7 cannot on a
free public route: ITU and CAMARA/GSMA (operator access only), EAGLE-I (agency access only), USGS Water
and EFFIS (each needs a change in its adapter, see below), CNADNR (the agency publishes no machine-readable
feed) and HIFLD (a 2019 list, held out of every region). 41 are used by at least one region; `itu`,
`camara-gsma`, `hifld` and `dot511` are used by none. Every adapter can run in four modes (live, cached,
sample, failing) and each mode is covered by tests on recorded answers. Per-source verdicts and licences:
[`DATA_SOURCE_VERIFICATION.md`](DATA_SOURCE_VERIFICATION.md).

### 5.2 On the reference deployment, 2026-12-07

Each region lists 38 source rows: 34 adapters and 4 source records that the database has held since it was
first filled in September. **27 rows were live, 3 cached, 8 labelled sample; the same in all five regions.**
Counting adapters only: **26 live, 8 labelled sample.**

**Live (27):** `agency-rss`, `airnow`, `anm`, `bluesky`, `caphub`, `cemsrm`, `eonet`, `firms` (listed
twice: the adapter, and the stored record "NASA FIRMS"), `gdacs`, `glofas`, `hdxpop`, `lanceflood`, `mastodon`,
`meteoalarm-es`, `meteoalarm-gr`, `meteoalarm-ro`, `metno`, `nifc`, `nri`, `nwps`, `nws`, `open-meteo`,
`openaq`, `openfema`, `reliefweb`, `sensorcommunity`. The camera and shelter layers are counted on the
map, not in this list: 193 shelters and 369 cameras in California that day, 33 cameras in Romania.

**Cached (3):** the stored records "Copernicus EFFIS", "Copernicus GloFAS" and "MeteoAlarm (Romania)",
marked cached and dated September. They are records in the database, not adapters; the adapters `glofas`
and `meteoalarm-ro` are in the live list above, and `effis` is in the table below.

**Labelled sample (8), and what each needs.** "Works today for" names who can run it live with the code
as it is.

| Source | What it needs | Works today for |
|---|---|---|
| `census` (US population) | a free key: `CENSUS_API_KEY`, then `SOURCE_CENSUS_MODE=live`. FEMA's county table already serves population live | anyone with a Census key |
| `eagle-i` (US power outages) | an agency's access to the operational service: `SOURCE_EAGLE_I_URL`, then mode `live`. Until then outages are inferred per county and marked "assumed" | an agency that holds that access |
| `osm-overpass` (hospitals, substations, masts) | nothing to set: a region-sized request does not return on the public mirrors, so the source is asked only for the small areas around incidents | anyone, around an incident; an operator with its own Overpass server sets `SOURCE_OSM_OVERPASS_URL` |
| `gdelt` (news) | nothing to buy: a free service that limits requests per address; it returns by itself | anyone, when the provider allows |
| `effis` (EU fires) | a change in the adapter: an open feature service exists (found 2026-12-07), but its field names differ, and wiring it without its dates would stamp old burnt areas as current | nobody yet |
| `usgs-water` (US river gauges) | a change in the adapter for the provider's newer interface. NOAA's gauges (`nwps`) serve live | nobody yet |
| `wmo-swic` (Philippine warnings) | a change in the adapter: WMO removed the per-source feed it reads | nobody yet |
| `worldpop` (population) | the provider: its service address led to a missing page on 2026-12-07. HDX and FEMA's table serve population live | nobody while the provider's service is down |

Not in the list of a quiet day: `opencellid` (asked only around an incident; key present), `cnadnr-ro` (a
hand-checked list of camera links), `itu` and `camara-gsma` (sample only, used by no region; a live mode is
refused at start, by design, until an operator agreement and its adapter exist).

Two settings were changed on 2026-12-07, each after a trial on a local copy: `SOURCE_ANM_MODE=live`, and
`SOURCE_GLOFAS_POINTS` with 13 river points (Romania 1, Spain 3, Greece 2, the Philippines 3, California 4).
The full record is [`../LIVE_STATUS_SOURCE_OF_TRUTH.md`](../LIVE_STATUS_SOURCE_OF_TRUTH.md) §6.

## 6. Against the five judging criteria and the Phase-2 concept

The evidence for each line, claim by claim, is in [`../../JUDGE_MATRIX.md`](../../JUDGE_MATRIX.md) §2.

| Criterion | The Phase-2 concept promised | Delivered | More than the concept |
|---|---|---|---|
| Timeliness, real-time responsiveness, technical reliability | near-real-time data, push to the browser, fallbacks | all sources read again every 300 s; server-sent events with a polling fallback; the map and the cited report within 2 s on seed data in CI; every source steps down live → cached → sample, labelled on the screen | a picture that is never shown half-built; the same product with no network and no keys, in one command |
| Comprehensiveness, use of available data, novel data discovery | some live sources for a US demonstration | 45 adapters, 38 able to serve live on free credentials, 27 live on the reference deployment on a quiet day | 5 regions on 3 continents added by configuration; camera layers and outside context links without scraping; a cell-coverage layer beside the hazard layers |
| Integration, synthesis quality, responsible data handling | a cited AI report with a person in the loop | figures are computed first and the model only narrates; citations are required by the types; approval of an alert is possible only for a signed-in person; consent at the type level; retention with deletion | a compliance gateway in front of every model call that fails closed; the same report with AI switched off |
| Usability, clarity, operational readiness | WCAG 2.1 AA, a web interface | WCAG 2.2 AA checked in CI; 14 languages with right-to-left; four roles; operator, user and developer guides; a reference deployment | an installable offline copy (build option); a resizable layout; a database editor for the operator's own records |
| Scenario fit, insight, innovation, technical and data creativity | wildfire and flood, early warning to logistics | one model from early warning through the operating picture and the report to logistics; prediction with method and uncertainty on every figure | anticipatory-action protocols as replaceable configuration; corroboration between independent physical signals; a sustainability disclosure endpoint |

Where a source needs a key, an account or an agency's access to run live, §5.2 names who it works for
today. Where the scope ends, §7 says what would extend it.

## 7. Where the scope ends, and what would extend it

The complete list is the [register](UNIMPLEMENTED_REGISTER.md). The core does not change for any of these.

| To add | What it needs |
|---|---|
| Alert drafts kept through a restart; a request rhythm and a counted budget per source; a confidence score for a new public report; cleaning of a report's text before storage; reports queued while offline; spoken alerts; a screen for the drill composition; boards for mutual aid, rumors and reunification links (their logic is built and tested) | time only |
| SMS intake; several servers (Redis, a queue); PostGIS; a self-hosted routing engine; terrain in the flood estimate; a fire-danger index; GLIDE disaster numbers; automated tests in more browsers than Chromium | an account, a server or a further adapter |
| Live US outages (EAGLE-I), mobile-network data (CAMARA, ITU), sending to a national alerting system, cell broadcast, the agency's own identity system, resources and evacuation zones | an agreement that only an agency or an operator can sign |
| EFFIS, USGS Water and WMO warnings live | a change in each adapter for the provider's current interface (§5.2) |

Today a report's text is stored as typed, up to 2,000 characters, and deleted on its retention date; the
form asks for no name and no phone number. Alert drafts and approvals are held in memory, so the service is
not restarted between a draft and its approval. A region is a configuration entry. The product has not been
used in an exercise or an incident, is not certified, and its projections and machine translations are not
independently validated; it makes none of these claims.

## 8. The reference deployment on 2026-12-07

`https://quest-beacon.up.railway.app`, production posture, named-account sign-in, started from "off" that
morning. It answers about two minutes after a start; the first complete picture is ready about five
minutes after the first request.

| Check | Result |
|---|---|
| Live data only (`LIVE_PICTURE=auto`), after the last deploy of the day | 0 failed. The repository's own check (`npm run check:live`) passed 13 of 13 for California and 13 of 13 for Romania, with one note each on the sources that were not live. The operator's wider check passed 28 of 28: the pages and their speed, sign-in for the three roles, the security headers, the live push stream, the precipitation tiles, the sources against their baseline, the settings, the deployed commit |
| Incidents | none in any of the five regions that day. An incident is declared from live readings only, so the map showed the layers that had data and no report, route or alert. That is the correct picture of a quiet day |
| The labelled exercise incident beside live data (`LIVE_PICTURE=hybrid`), run once that morning | the cited report was written, a road route was returned, and an alert was drafted, approved by a signed-in emergency manager and delivered to Telegram. The setting was then put back to `auto` |
| In a browser, after the last deploy | the Anticipatory tab is shown; the divider moves the panel from 384 to 588 px and a double click sets it back; the header's data age shows the minutes since the newest live read; no browser error |
| Roles | a signed-out request for the resource list is refused (403); each of the three roles signs in and gets its own view |

The deployment is switched off by the operator between demonstration windows; the address then shows an
offline page. The product does not depend on it: the repository runs locally with one command, with no
keys and no network (`README.md`, "Run it").

## 9. Produce these figures again

```bash
npm ci
npm run typecheck && npm run lint            # 0 and 0
./node_modules/.bin/depcruise src app         # 0 violations, 929 modules
npm test                                      # 5,515 passed, 6 skipped
./node_modules/.bin/playwright test           # 220 passed, 32 skipped
npm audit --omit=dev                          # 0 vulnerabilities
npm run check:live -- --base <address>        # the repository's deployment check of §8, against any running copy
```

The source states of §5.2 are what `GET /api/v1/sources?regionId=<region>` answered on that day; they change
from day to day, and the screen always shows the current ones.
