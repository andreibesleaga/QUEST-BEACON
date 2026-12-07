# BEACON — Live status: the single source of truth (2026-09-15)

**Every line below was produced by running `npm run check:live`, reading the deployment log and the
adapter registry on 2026-09-15.** It supersedes any live/mock claim in any other document. Re-run before
quoting: the deployment changes as its variables do.

## 1. The reference deployment

https://quest-beacon.up.railway.app — production posture (`DEPLOY_MODE=cloud`, dev seams hard-off),
`DATA_SOURCE_COMPOSITION=adapters`, re-ingest every 300 s, `FEATURE_STORE=postgres` (migrated, seeded by
the app when it finds the database unseeded — ADR-046), named-account sign-in, live posture chip,
CSP + HSTS on every route, boot warm-up so the first request never waits for the composition.

`npm run check:live --region us-ca` → **12 pass / 2 warn / 0 fail**; `--region ro` → **11 / 2 / 0**
(anonymous). The two warnings are the same on both: some sources are not live (below), and the
signed-in checks are skipped without an account. Signed in, the checker also proves the SitRep with
cited fields, the resource roster, an evacuation route with its distance and shelters, a public report
landing in the verification queue, and every served layer inside the region outline.

## 2. Per-source truth on the deployment (region us-ca and ro, 38 sources consulted)

| Tier | Sources | Why |
|---|---|---|
| **LIVE now** (26) | FIRMS · NIFC · NWS · NWPS · Open-Meteo · GDACS · EONET · agency RSS · ReliefWeb · Mastodon · Bluesky · MeteoAlarm (ES/GR) · met.no · WMO SWIC · NFHL · NRI · OpenFEMA · CAP hub · LANCE flood · HDX population · OpenCelliD (metered) · Caltrans CCTV · ALERTWildfire · Windy webcams · OpenAQ · Sensor.Community · FEMA shelters · CEMS-RM | fetched every cycle; each stamped with its own `fetchedAt` |
| **CACHED by configuration** | ANM (RO), CNADNR (RO), Census (needs a free key), EAGLE-I (entitled endpoint), EFFIS (no queryable service), and the Sentinel-2/GWIS/InciWeb mode variables, which have no adapter of their own (`NOT WIRED` in `.env.example`; GWIS ships inside `effis`, InciWeb inside `agency-rss`) | `cached` on a platform with an in-memory cache is MOCK after every restart until the mode is `live` |
| **CACHED → MOCK by reachability** | **OSM Overpass** — `overpass-api.de` answers `fetch failed` from the Railway host every cycle (and `406` to any client without a User-Agent — fixed 2026-09-15); **GloFAS** for regions with no configured reporting point (the log now says so); **GDELT** rate-limits by IP | mirror ladder + User-Agent (see §4); `SOURCE_GLOFAS_POINTS` per region |
| **MOCK by design** | ITU · CAMARA/GSMA (operator-gated) · USGS Water (partial OGC migration; NWPS is the live US gauge rung) · WorldPop (regional sync unsupported upstream) | documented limitations |
| **Not consulted** | `hifld` (held out of every region), `dot511` (covers Georgia only; removed from California) | coverage, not failure |

**Incidents.** Live-only picture (`LIVE_PICTURE=auto`): California shows the wildfires discovered from
FIRMS/NIFC/NWS; Romania shows **no incident while no live fire or flood is published there**, and says so
on screen. `LIVE_PICTURE=hybrid` draws the seeded demo scenario beside the live picture, labelled.

## 3. Verified capabilities (each executed against the deployment)

| Capability | Evidence |
|---|---|
| Live composition, five regions, 300 s re-ingest | `check:live` freshness ≤ 5 min; `/api/v1/health` `startedAtMs` vs `fetchedAt` |
| Named-account sign-in, fail-closed roles | wrong password → 401; spoofed `x-beacon-role` → PUBLIC; `/me` shows the verified role |
| Full persona chain | PUBLIC report 201 → VERIFIER queue → verify → EM approve → CAP DRAFT→ACTUAL, audited |
| Precision gating | PUBLIC gets `position`; RESPONDER+ additionally `precisePosition` |
| Routing | `POST /routes` 200 with distance/duration and nearest shelters (ORS with heuristic fallback logged) |
| Threshold rules from the table | `GET /threshold-rules` (EM) lists the seeded rules; live signals evaluate them every cycle (ADR-044) |
| Security headers | `Content-Security-Policy`, `Strict-Transport-Security` on page and API routes (`x-powered-by` still appears on page routes on this platform — cosmetic) |
| Self-seed | deploy log `[beacon] seeded 5 regions, 43 resources, 3 shelters, 3 threshold rules, 4 users` |

## 4. Operator actions that change the tiers above

| Change | Effect |
|---|---|
| `SOURCE_OSM_OVERPASS_MIRRORS=https://lz4.overpass-api.de/api/interpreter,https://overpass-api.de/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter` + `SOURCE_OSM_OVERPASS_TIMEOUT_MS=30000` | Overpass tries a second and third instance when the first is unreachable from the host; the deployment build after 2026-09-15 also sends a User-Agent |
| `SOURCE_GLOFAS_POINTS` with one reporting point per region (Romania: `27.512,45.556`) | GloFAS LIVE for that region |
| `AIRNOW_API_KEY` (free) | AirNow live instead of excluded |
| `CENSUS_API_KEY` (free) | Census live |
| `LIVE_PICTURE=hybrid` + redeploy | demo scenario shown beside live |
| `LOG_LEVEL=info` | one degraded line per source per cycle stops |
| `NEXT_PUBLIC_PWA=on` (build) | installable, offline-capable COP |

A variable change is applied only by a redeploy; the give-away that it was not is a source whose mode
differs from the store — compare with `railway ssh --service Quest-BEACON -- sh -c 'env | grep ^SOURCE_'`.

## 5. How to run it — three lanes

```bash
# A) AIR-GAPPED (no keys, no egress, ≈ $0) — the reproducibility floor
docker compose -f infra/docker-compose.yml up -d --build   # or: nvm use && npm ci && npm run dev

# B) FULL LIVE, LOCAL (.env) — docs/LIVE_PRODUCTION_GUIDE.md profile
npm run docker:up                    # renders .env for compose, builds, runs
BEACON_DEBUG_LIVE=1 npm run live:probe

# C) CLOUD (Railway) — docs/CLOUD_DEPLOY_RAILWAY.md; docs/RELEASE_GUIDE.md §3 lists what must be set
npm run demo:on && npm run check:live
```

The gates stay immune to `.env` (`playwright.config.ts` pins the offline profile), so `npm test` and
`playwright test` mean the same thing on every machine and a test can never message real humans.

## 6. Update 2026-12-07 — source states, and what each source that is not live needs

Measured on the reference deployment on 2026-12-07 with `LIVE_PICTURE=auto` (live data only). §2 above is
the record of 2026-09-15; this section is the later one.

**38 source rows listed per region: 27 live, 3 cached, 8 labelled sample; the same in all five regions.**
Four of the 38 are source records that the database has held since it was first filled in September ("NASA
FIRMS" marked live; "Copernicus GloFAS", "Copernicus EFFIS" and "MeteoAlarm (Romania)" marked cached); the
other 34 are adapters, of which 26 were live and 8 labelled sample.
No incident was discovered in any region that day, so the map showed the layers that had data (shelters,
cameras, river points, weather, air quality) and no situation report, route or alert.

Two settings changed that day, both after a trial on a local Docker copy:

| Setting | Effect |
|---|---|
| `SOURCE_ANM_MODE=live` | The Romanian weather service (ANM) is read live; no key. It was `cached` since September because its host did not answer when the adapter was built |
| `SOURCE_GLOFAS_POINTS` with 13 reporting points | GloFAS is live in all five regions: Romania 1 (Siret), Spain 3 (Ebro at Zaragoza and at Castejón, Minho), Greece 2 on rivers that enter Greece (Struma, Maritsa/Evros), the Philippines 3 (Cagayan at Tuguegarao and at its mouth, Tineg), California 4 (Sacramento, San Joaquin, Klamath twice). Live coverage is exactly these points; each was confirmed with the adapter's own request |

### What each source that is not live needs

Every row below falls back to recorded sample data, labelled as such on the screen. "Works for" names who
can run the source live with the code as it is.

| Source | State on 2026-12-07 | What it needs | Works today for |
|---|---|---|---|
| Census (US population) | sample; FEMA's county table serves population live | a free key: `CENSUS_API_KEY`, then `SOURCE_CENSUS_MODE=live` | anyone with a Census key. The live path is covered by tests on recorded answers; it was not run on this deployment |
| EAGLE-I (US power outages) | sample; outages are inferred per county and marked "assumed" | an agency's access to the operational service: its address in `SOURCE_EAGLE_I_URL`, then mode `live` | an agency that holds that access. The public data is a historical download |
| ITU, CAMARA/GSMA (mobile-network data) | sample only, used by no region | an agreement with a network operator, and an adapter for that operator's interface | nobody on a public route; `live` is refused at start, by design |
| CNADNR (Romanian road cameras) | a hand-checked list of links | nothing to set: the agency publishes no machine-readable feed | — |
| OpenCelliD (cell towers) | sample on a quiet map | nothing: the service answers 4 km² at a time, so it is asked only around an incident. Key present | anyone with a free key, around an incident |
| OSM Overpass (hospitals, substations, masts) | sample on a quiet map | nothing to set: a region-sized request does not return on the public mirrors, so the source is asked for the small areas around incidents. Two further public mirrors were tried on 2026-12-07 and did not serve region-sized requests either | anyone around an incident; an operator with its own Overpass server sets `SOURCE_OSM_OVERPASS_URL` |
| EFFIS (EU fires) | sample | a code change. An open feature service exists (`maps.effis.emergency.copernicus.eu`, WFS layer `ms:modis.ba.poly`, GeoJSON, no key; found 2026-12-07), but its field names differ from the ones the adapter reads, so a burnt area of any year would be stamped as observed now. It stays `cached` until the mapping and a date filter are written | nobody yet |
| USGS Water (US river gauges) | sample; NOAA's gauges (NWPS) serve live | a code change: the older service refuses an area as large as a state, and the adapter does not speak the newer interface yet | nobody yet |
| WMO SWIC (Philippine warnings) | sample | a code change: WMO removed the per-source feed the adapter reads (it answers 404 for every source checked on 2026-12-07); its combined list has another shape | nobody yet |
| WorldPop (population) | sample; HDX and FEMA's table serve population live | the provider: its service address redirected to a missing page on 2026-12-07 | nobody while the provider's service is down |
| GDELT (news) | sample on that day | nothing to buy: a free service that limits requests per address; it returns by itself | anyone, when the provider allows |
| `hifld`, `dot511` | not consulted | `hifld` is a 2019 list held out of every region; `dot511` needs the host and key of the state in question | — |

Not set on the reference deployment, optional: `CENSUS_API_KEY` (a free registration with the US Census
Bureau). AirNow is read from its keyless file product and needs no key.

