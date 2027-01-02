# Security Policy — BEACON

## Reporting a vulnerability
Please report suspected vulnerabilities **privately** — do not open a public issue.

- **Contact:** open a GitHub **private security advisory** on this repository
  (*Security → Report a vulnerability*), or email the maintainer listed in the repo profile.
- You will receive an acknowledgment within **72 hours** and a triage verdict within **7 days**.
- Please include: affected file/endpoint, reproduction steps, impact assessment, and any suggested fix.
- Coordinated disclosure: we ask for a reasonable embargo until a fix ships; credit is given unless you
  prefer otherwise.

## Scope
BEACON is a **finished contest entry** (IEEE Response Quest 2026, Phase 3): the implementation is complete and
gated, but it has not been operated by an emergency service and carries no production warranty. Since January 2027
the repository is kept as it is; before a real deployment, update the dependencies and run the checks below again.
In scope: the web app and API routes (`app/**`), the domain/application core and adapters (`src/**`),
the AI-compliance gateway, and the interop surfaces (CAP v1.2 / EDXL-RM).
Out of scope: third-party data providers' own services (report those upstream), and the gitignored
governance/memory tooling (`agents/`, `.gabbe/`), which ships in no artifact.

## Security posture (summary)
Secrets only via environment, never committed (`.gitignore:11-14` ignores every `.env*` except the
example, plus `*.pem` / `*.key`) · RBAC + org-ownership before protected routes · per-user HS256 bearer JWT, fail-closed to
`PUBLIC` on any verification failure · fail-closed AI-compliance gateway on every model call
(prompt-injection / PII / policy screens) · hash-chained append-only audit log · XXE-hardened XML ·
`AlertSinkPort.emit` accepts only an approved ACTUAL alert **at the type level**, so no code path can emit
a public alert from an unverified report · SSE connection cap + rate limiting as availability guards.
Details: `docs/architecture/THREAT_MODEL.md` + `docs/architecture/COMPLIANCE_MATRIX.md`.

## What CI actually runs — and what it does not
Stated precisely, because an over-claimed control is worse than a missing one.

| Control | Status |
|---|---|
| `npm audit --audit-level=high` (SCA) | ✅ wired — `.github/workflows/ci.yml` `security` job, as `npm audit --omit=dev --audit-level=high` (runtime dependencies only) |
| **gitleaks** (secret scan, full history) | ✅ wired — same job, `fetch-depth: 0` |
| **OSV-Scanner** (lockfile CVEs) | ✅ wired — same job |
| **CycloneDX SBOM** + SHA-256 digests | ✅ wired — `.github/workflows/release.yml`. ⚠️ State on 2026-10-29: that workflow has failed at its SBOM step in all 6 runs so far (5 tags) and is disabled on GitHub, so no release carries an SBOM |
| **cosign keyless signing** + SLSA-3 provenance | ✅ wired — `.github/workflows/release.yml`. ⚠️ Never reached: both jobs run after the SBOM step above, so no release is signed or carries provenance |
| **SAST (CodeQL)** | ✅ on — GitHub's own default setup, since 24 November 2026 (JavaScript, TypeScript, Actions); it is not part of `ci.yml`, and its findings are on the Security tab (0 open on 2027-01-02). Semgrep is not wired; it was run once by hand in the review of 2027-01-02. |
| **Container scanning (Trivy)** | ⛔ **NOT wired.** Planned; `.github/PINNING_CHECKLIST.md`. |

⚠️ The `security` job is **non-blocking** today (`continue-on-error: true`, `ci.yml:184`) — a deliberate
"earn the right to block" posture so a scanner quirk or rate-limit cannot red the first CI runs. It
graduates to blocking once calibrated on real runs (`docs/CI_CD.md` §3). Until then a finding in that
job **will not fail a build**, and reviewers must read the job output rather than trust the ✅.

Dependency state (`npm audit`, re-run 2026-08-02): **0 high, 0 critical**; 4 moderate, all
dev-only and transitive under `drizzle-kit`.

Re-run 2026-10-29: `npm audit --audit-level=high` reports **2 critical, 2 high, 6 moderate**. Only one is
in a runtime dependency: `zod` < 4.6.6 (high), which is also what the CI step above reports. The rest are
dev-only (`tinypool`, `@vitest/mocker` and the `vitest` packages that depend on them, `happy-dom`, and
`esbuild` under `drizzle-kit`).

Re-run 2026-11-21, after the dependency update: `npm audit --omit=dev --audit-level=high` exits **0** —
no high or critical advisory in a runtime dependency (`zod` is now 4.6.7). The full tree reports
**2 critical, 1 high, 22 moderate**, all in development tools: `tinypool` under Vitest 3 (critical),
`happy-dom` (high) and moderates under the Vitest, coverage and `drizzle-kit` toolchains. Vitest 5 and
happy-dom 21 were both tried that day and are held for measured reasons (coverage remapping below three
enforced floors; unhandled animation rejections); each advisory is listed in `osv-scanner.toml` with
its reason and an expiry of 2027-02-01, and OSV-Scanner over the lockfile reports nothing unrecorded.

Re-run 2026-11-28: OSV-Scanner showed one advisory without an entry — GHSA-5fpq-26gf-qwcr, `happy-dom`
cookie-scope forgery (Medium, test tooling only, fixed in 20.14.6). It is now listed with its reason;
the entry for the withdrawn `braces` advisory was removed the same day. Ten accepted advisories remain,
all in development tools.

Security review 2027-01-02, before the repository was closed: virus scan, secret scan of the whole history,
OSV-Scanner over the lockfile, Semgrep (OWASP Top Ten, security-audit, Dockerfile and GitHub Actions rules), and a
reading of the authentication, gateway, audit and deployment code. Fixed: the audit chain's link is now SHA-256 (it
was a 32-bit checksum); the Compose database port answers on the local machine only; the Kubernetes containers may
not gain privileges; every GitHub Action except the SLSA generator is pinned to a commit. The secret scan's nine hits
are three harmless lines (a test constant, the name of an environment variable, the name of a type). Dependencies:
runtime **0**; whole tree **0 critical, 0 high**, and two accepted moderate advisories in Vitest's mocking package, which the
tests use and the runtime image does not contain (`osv-scanner.toml`).
Known limits that remain: the content-security policy allows inline scripts; the gateway's audit chain is held in
memory and lost on restart; a hash chain shows an edited entry but not a complete rewrite by someone with write access
to the store; the security job in CI reports without blocking; no penetration test has been made.
