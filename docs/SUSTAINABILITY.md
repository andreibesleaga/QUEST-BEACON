# BEACON — Sustainability Declaration: How It Is Served, Made and Checked

> **Out-of-core OPTIONAL plugin / basic alignment example — non-blocking.** This is a minimal demonstration of sustainability-reporting alignment (the `.well-known/sustainability-data` Internet-Draft, revision -12, + the author's SFC profile 1.1), not a core BEACON feature or acceptance criterion.

> **Provenance (verified 2026-06-29; revision updated 2026-12-11):** the `.well-known/sustainability-data` spec
> (`draft-besleaga-sustainability-wellknown-12`) is an **individual IETF Internet-Draft authored by
> the project author** — **NOT an RFC and NOT an adopted IETF/working-group standard** — and the **SFC
> engineering profile 1.1 is the author's own profile**, not an adopted industry standard. Both are cited
> here only as *author-originated alignment examples*. The recognized external standards this page
> draws on are **GSF SCI (ISO/IEC 21031:2024)**, **GHG Protocol**, **CSRD/ESRS-E1**, and **RFC
> 8615**. The draft may change again before publication; section "When the draft changes" says what to update.

> **What BEACON does.** It serves the **operator's own declaration** at `GET /.well-known/sustainability-data`
> (see `docs/architecture/decisions/ADR-020-sustainability-reporting.md`). BEACON computes no energy or
> carbon figure and holds no default one: a product that cannot meter its host does not publish numbers
> for it. With no declaration supplied, the address answers 404 (honest-limitations rule; the LLM never
> produces these numbers, Constitution Art. XII).

engineering framework. It draws on the **Green Software Foundation Software Carbon Intensity (SCI)**
specification — standardized as **ISO/IEC 21031:2024** — the **GHG Protocol** (scopes/accounting), the
**EU CSRD / ESRS-E1** disclosure expectations, and the **Sustainability-First Consensus (SFC) engineering
profile 1.1** (criteria C1–C4) as documented in `rfc-sustainability-wellknown/sfc-compliance/PROFILE.md`. BEACON
does not depend on SFC; SFC is one engineering profile we align our checklist to.

---

## Serving a declaration

| | |
|---|---|
| Address | `GET /.well-known/sustainability-data`, at the origin root, public, no sign-in |
| Setting | `SUSTAINABILITY_DECLARATION`: the declaration's whole JSON text on one line (`docs/architecture/CONFIGURATION.md` §5a) |
| Body | The text of the setting, unchanged: one declaration object, or an array of them. A `signed` member stays as supplied, so the signature verifies |
| Media type | `application/sustainability-data+json` |
| Caching | `Cache-Control: public, max-age=3600`, a strong `ETag`, `304` for a consumer that holds the current text |
| Cross-origin | `Access-Control-Allow-Origin: *`: a declaration is public data |
| No declaration | 404, the same answer as any unknown path |
| Not a declaration | Never served. The address answers 500 and names the fault (not JSON, a missing member, a value outside a closed set) |
| Query parameters | Ignored, as the draft allows for a static declaration |

The check uses the draft's own schema, a JSON Type Definition (RFC 8927) copied unchanged into
`schemas/sustainability-data.jtd.json`. An array is checked object by object.

## Making and checking a declaration

1. **Write it.** A declaration is a small JSON object: seven mandatory members and at least one figure or
   evidence link (section 6 shows one). The draft's repository,
   <https://github.com/andreibesleaga/rfc-sustainability-wellknown>, has the text, examples for every case,
   and the publisher library `sustainability-wellknown-publisher` (npm), which builds a declaration from
   usage readings, checks every rule of the draft and signs it.
2. **Name what it is about.** For a BEACON deployment, `target` is the deployment's host name and
   `target-type` is `origin`. `methodology-uri` links to the page that says how the figures were made.
3. **Sign it (optional).** The `signed` member is a JWS over the other members. BEACON needs no key: it
   serves the signed text as it is.
4. **Supply it.** Put the text, on one line, in `SUSTAINABILITY_DECLARATION` and restart. Nothing else changes.
5. **Check it from outside**, with the draft's consumer library:

   ```bash
   npx -p sustainability-wellknown-consumer sustainability-fetch https://your-host --verify --strict
   ```

   It fetches the address, applies every rule of the draft (the schema states only some of them) and
   verifies the signature when there is one. The draft requires HTTPS, so against a local run
   (`http://localhost:3000`) add `--allow-http`; add `--require-signed` to fail on an unsigned declaration.

## When the draft changes

The draft is under review and its schema may change. Then: replace `schemas/sustainability-data.jtd.json`
with the new revision's file, update the three fixtures in `fixtures/sustainability/` from the draft's
examples, run `npx vitest run src/adapters/channels/http/sustainability.test.ts`, and correct the revision
number in this page, ADR-020 and `docs/api/openapi.yaml` (its `SustainabilityDeclaration` schema lists the
members). The handler, `src/adapters/channels/http/sustainability.ts`, names no member and needs no change
unless the address or the media type changes.

---

## 1. Scope and boundary

- **System boundary:** the BEACON application boundary only — Next.js app + API routes, Postgres, the
  ingestion workers, and any cloud LLM/vision calls that BEACON itself makes. Upstream data
  providers (NASA, NOAA, Copernicus, OSM, CAMARA, etc.) are **out of boundary** — the operator reports the
  deployment's compute, not theirs.
- **Functional unit (R):** when a declaration carries a `sci-score`, its `functional-unit` is one of the
  draft's twelve values; for a service such as BEACON, `per-request`.
- **Reporting period:** the `period` member, two date-times: `start` included, `end` excluded. A month or a
  year is usual.
- **Aggregation only:** values are aggregate for the target; nothing per user and nothing below a day
  (privacy considerations of the draft).

---

## 2. A modeled basis an operator can use

BEACON runs two ways (CONFIGURATION §1, `DEPLOY_MODE`), and neither gives a power meter:

1. **Cloud basis.** On a cloud host, energy is **modeled from the usage the platform reports**: compute
   time, memory, bytes sent and request counts, each multiplied by a published energy coefficient for that
   class of resource. The declaration then states `measurement-method: third-party-modeled`, and the
   methodology page names every coefficient and its source.
2. **Local / air-gapped basis.** In `DEPLOY_MODE=local`, energy is modeled from the host machine's class
   and run time. Still `third-party-modeled`.

**Carbon from energy.** Carbon is derived from modeled energy and a grid carbon intensity:

```
carbon (gCO2e) = energy (kWh) × carbon-intensity (gCO2e/kWh)
```

- A **location-based** grid intensity is the default (`carbon-accounting: location-based`); the
  `carbon-intensity-gCO2e-per-kWh` member carries the value used.
- A **market-based** figure (renewable contracts) is a separate object for the same target and period,
  and only where the operator holds procurement evidence.

**Embodied carbon (M).** Hardware lifecycle carbon can be **amortized** over the period from a typical
server-lifetime figure and the deployment's share of the host; say so in the methodology page.

**Units.** A declaration uses the draft's unit literals (`Wh`, `kWh`, `MWh`, `GWh`; `gCO2e`, `kgCO2e`,
`tCO2e`), one `energy-unit` and one `carbon-unit` per object.

A deployment with real metering states `measurement-method: hardware-metered` instead; nothing in BEACON
changes.

---

## 3. Software Carbon Intensity (SCI) — GSF / ISO/IEC 21031:2024

A declaration may carry a `sci-score`, computed with the GSF SCI equation:

```
SCI = ((E × I) + M) / R
```

| Variable | Meaning (BEACON) | Source in the model |
| :--- | :--- | :--- |
| **E** — Energy | Modeled kWh consumed within the BEACON boundary over the period | §2 modeled basis (cloud-billing proxy or host-class) |
| **I** — Carbon intensity | gCO2e/kWh for the hosting region | location-based grid intensity (`carbon-intensity-gCO2e-per-kWh`) |
| **M** — Embodied carbon | Amortized hardware-lifecycle carbon for BEACON's host share over the period | §2 embodied amortization |
| **R** — Functional unit | one request served (`functional-unit: per-request`) | §1 boundary |
| **SCI score** | `((E×I)+M)/R` → gCO2e per request | computed by the operator, published as `sci-score` |

The SCI score is the actionable figure to reduce. It is deterministic given the modeled inputs — never
LLM-produced (Art. XII).

---

## 4. SFC engineering profile 1.1 — C1–C4 checklist (applied to BEACON)

The SFC profile (criteria C1–C4; conformance checks C-SFC-*) is summarized in
`rfc-sustainability-wellknown/sfc-compliance/PROFILE.md`. BEACON is not a blockchain/DLT system, so we apply the
**applicable engineering intent** of each criterion to a web service and surface the result in the
well-known document. The figures are the operator's, stated in its declaration.

| Check | SFC intent (profile 1.1) | BEACON applied | Well-known field(s) |
|---|---|---|---|
| **C1 — Energy < 1 GWh** | Annualized boundary energy below 1 GWh | ✅ Trivially met: a single free-tier web app's modeled annual energy is far below 1 GWh (orders of magnitude under). Stated as modeled. | `energy-consumption` + `energy-unit`; `estimated-annual-emissions-kgCO2e` (optional) |
| **C2 — Hardware (general-purpose)** | General-purpose hardware, no single-use ASICs | ✅ Met by design: BEACON runs on commodity CPUs (cloud free tier or a laptop); no ASICs/GPU-mining; optional vision uses general-purpose inference (Ollama/LiteLLM). Documented here (no on-chain analog). | (documented in this methodology; not a numeric field) |
| **C3 — Carbon transparency (Scope 2 & 3)** | Native carbon transparency incl. GHG Scope 2 & 3, accounting basis | ✅ Supported: a declaration carries `scope-2` (purchased-energy carbon from modeled E×I) and `scope-3` (value-chain — modeled embodied/amortized + cloud-service share); `carbon-accounting` declares location- vs market-based. Scope 1 ≈ 0 (no direct combustion). | `scope-2`, `scope-3`, `carbon-accounting`, `carbon-footprint`, `renewable-energy` |
| **C4 — Regulatory readiness (CSRD / ESRS-E1)** | Machine-readable CSRD/ESRS-E1 disclosure | ✅ Ready: the well-known document is machine-readable, schema-validated (`schemas/sustainability-data.jtd.json`), carries the GHG-scope + accounting fields ESRS-E1 expects, and links its methodology here; an optional `verifiable-attestation-uri` slot is reserved for future signed attestations (anti-greenwashing). | full document + `methodology-uri` (this file) + optional `verifiable-attestation-uri` |

> **C2 and cryptographic attestation remain SFC-side concerns** for true DLT operators; BEACON documents
> the hardware posture (C2) here and *links* to attestations rather than defining them — matching the RFC's
> own non-goals (`sfc-compliance/PROFILE.md`).

---

## 5. Green-software notes on BEACON's design

Following the `GREEN_SOFTWARE_REPORT_TEMPLATE` structure. This section carries no figure: BEACON has no
measured or modeled value of its own to state here.

### 5.1 Executive summary
BEACON's footprint is dominated by (a) the ingestion workers polling upstream sources and (b) any cloud
LLM/vision calls. The biggest controllable offenders are over-frequent polling and unnecessary cloud-AI
calls — both already mitigated by config (poll cadence, `AI_MODE=off`/local, vision off by default).

### 5.2 SCI estimate

None is given here. An operator who models energy (section 2) computes the score with the equation of
section 3 and publishes it as `sci-score` with `functional-unit: per-request`.

### 5.3 High-impact reduction targets (carbon/energy efficiency)
1. **Ingestion polling cadence** — *current:* per-source polling (`INGEST_DEFAULT_INTERVAL_SEC=300`); *green proposal:* widen cadence + event-driven/delta ingestion + heavy caching (`CACHE_TTL_SEC`); *est. savings:* High.
2. **Cloud LLM/vision calls** — *current:* optional cloud synthesis/vision; *green proposal:* prefer local Ollama / deterministic-only (`AI_MODE=local|off`, `FEATURE_VISION=off`), batch SitRep synthesis; *est. savings:* High.
3. **Realtime channel** — *current:* SSE push; *green proposal:* debounce/coalesce deltas (`SSE_DEBOUNCE_MS`), fall back to polling only when needed; *est. savings:* Medium.
4. **Data lifecycle** — purge PII at incident-lifecycle end (already mandated, Art. XIV) and prune stale cache (the "joy of delete," *never* forensic/audit logs — green-software guardrail); *est. savings:* Low–Medium.

### 5.4 Infrastructure / hardware audit
- **Carbon-aware region:** prefer low-intensity hosting regions; report `carbon-intensity-gCO2e-per-kWh`.
- **Scale-to-zero:** serverless/edge for the app + CRON-default workers keep idle energy near zero (offline/air-gapped uses local compute).
- **Caching/density:** last-known-good cache reduces redundant upstream fetches; modes (`live→cached→mock`) avoid wasteful retries when a source is down.

### 5.5 ESG (Social / Governance)
- **Social:** advisory AI, cited and confidence-scored, never auto-acts; accessibility is a UI goal; no demographic bias in deterministic geometry.
- **Governance:** every datum has provenance; the sustainability document is auditable, schema-validated, and links its methodology (this file); data collection is transparent and consent-gated (Art. XIV).

---

## 6. Example declaration

The example of the draft's introduction, used unchanged as a test fixture
(`fixtures/sustainability/declaration-draft-introduction.json`). It is about "Example Corp", not about any
BEACON deployment:

```json
{
  "updated": "2026-03-01T12:00:00Z",
  "capabilities": "basic",
  "provider": "Example Corp (sustain@example.com)",
  "measurement-method": "third-party-modeled",
  "methodology-uri": "/sustainability/methodology",
  "period": {
    "start": "2025-01-01T00:00:00Z",
    "end": "2026-01-01T00:00:00Z"
  },
  "target": "Example Corp",
  "target-type": "organization",
  "carbon-footprint": 4140,
  "carbon-unit": "kgCO2e"
}
```

---

## 7. References

- Internet-Draft `draft-besleaga-sustainability-wellknown-12` — the well-known URI, the declaration, CDDL and JTD schemas: <https://datatracker.ietf.org/doc/draft-besleaga-sustainability-wellknown/>.
- `schemas/sustainability-data.jtd.json` — the draft's JSON Type Definition schema, which the served text is checked against.
- `docs/architecture/decisions/ADR-020-sustainability-reporting.md` — the decision to expose this surface, and its amendment of 2026-12-11.
- <https://github.com/andreibesleaga/rfc-sustainability-wellknown> — the draft's repository: publisher and consumer libraries, examples, and `sfc-compliance/` (SFC engineering profile 1.1; C1–C4 checks).
- Green Software Foundation **Software Carbon Intensity (SCI)** = **ISO/IEC 21031:2024**.
- **GHG Protocol** (Corporate Standard; scopes, location- vs market-based accounting).
- **EU CSRD / ESRS-E1** (machine-readable climate disclosure expectations).
- BEACON green-software / sustainability-checks skills + `GREEN_SOFTWARE_REPORT_TEMPLATE` (the author's agentic-AI engineering framework).
