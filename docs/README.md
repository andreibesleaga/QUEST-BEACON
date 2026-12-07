# BEACON — documents

This page lists the current documents by what a reader wants to do. The 50 decision records are listed
one by one, each with a line, in the index at the end of
[`architecture/C4_ARCHITECTURE.md`](architecture/C4_ARCHITECTURE.md). The project's front page is
[`../README.md`](../README.md); the one-page evidence map for reviewers is
[`../JUDGE_MATRIX.md`](../JUDGE_MATRIX.md).

Older point-in-time records are in [`archive/`](archive/README.md). The repository exactly as it was
before the documents were tidied on 7 December 2026 is the tag
[`snapshot-2026-12-07`](https://github.com/andreibesleaga/QUEST-BEACON/tree/snapshot-2026-12-07). The
contest entry is the tag
[`v1.0.0-submission`](https://github.com/andreibesleaga/QUEST-BEACON/tree/v1.0.0-submission).

## Start here

| Document | What it gives you |
|---|---|
| [QUICK_GUIDE.md](QUICK_GUIDE.md) | A one-page map of everything |
| [SUMMARY.md](SUMMARY.md) | The executive summary: what was built, against the accepted concept |
| [FINAL_HANDOFF.md](FINAL_HANDOFF.md) | The state of the finished product: what is verified and how, what is not done |

## Use it

| Document | What it gives you |
|---|---|
| [USER_GUIDE.md](USER_GUIDE.md) | What you see on the screen and what to trust |
| [OPERATOR_GUIDE.md](OPERATOR_GUIDE.md) | How each role works: report, logistics, routing, alerts, offline use |
| [DEMO_SCRIPT.md](DEMO_SCRIPT.md) | The story of the demonstration (the shot list is in `FINAL_LIVE_TEST_AND_DEMO.md`) |
| [FINAL_LIVE_TEST_AND_DEMO.md](FINAL_LIVE_TEST_AND_DEMO.md) | Every scenario run live, the keys each needs, what you must see |

## Run and deploy it

| Document | What it gives you |
|---|---|
| [DEPLOYMENT.md](DEPLOYMENT.md) | Every target on one page: laptop, Docker host, Railway, Kubernetes |
| [LIVE_PRODUCTION_GUIDE.md](LIVE_PRODUCTION_GUIDE.md) | Running with every source live, a real database, AI, alerts and routing |
| [RELEASE_GUIDE.md](RELEASE_GUIDE.md) | Release steps, every supported variable, what a live deployment must set |
| [CLOUD_DEPLOY_RAILWAY.md](CLOUD_DEPLOY_RAILWAY.md) | The Railway deployment and reviewer access |
| [DEMO_INFRA_RAILWAY.md](DEMO_INFRA_RAILWAY.md) | The demonstration services on Railway: app, database, database admin |
| [LIVE_STATUS_SOURCE_OF_TRUTH.md](LIVE_STATUS_SOURCE_OF_TRUTH.md) | What was live on the reference deployment on 15 September 2026, and its update of 7 December 2026: the state of every source and what each one that is not live needs |
| [architecture/CONFIGURATION.md](architecture/CONFIGURATION.md) | Every setting and feature flag |

## Understand how it is built

| Document | What it gives you |
|---|---|
| [DEVELOPER_HANDBOOK.md](DEVELOPER_HANDBOOK.md) | The whole system end to end: code map, flows, where to plug in |
| [architecture/C4_ARCHITECTURE.md](architecture/C4_ARCHITECTURE.md) | Architecture diagrams and the index of decision records |
| [architecture/DOMAIN_MODEL.md](architecture/DOMAIN_MODEL.md) | The domain model and its state machines |
| [architecture/decisions/](architecture/decisions/) | The 50 decision records (ADR-001 to ADR-048, 008a, and two files numbered 036); one line each in the index of `architecture/C4_ARCHITECTURE.md` |
| [SPEC.md](SPEC.md) | The technical specification; its section 13 is the list of limitations |
| [SPEC-FINAL-VERSION-DELTA.md](SPEC-FINAL-VERSION-DELTA.md) | What the final version added to the specification |
| [api/openapi.yaml](api/openapi.yaml) | The API contract: 36 paths |
| [LIBRARIES.md](LIBRARIES.md) | The libraries and outside services used, with versions |
| [UI_UX_DESIGN.md](UI_UX_DESIGN.md) | The design charter of the interface and its accessibility bar |
| [ENGINEERING_PRINCIPLES.md](ENGINEERING_PRINCIPLES.md) | The quality bar and the definition of done |

## Requirements

| Document | What it gives you |
|---|---|
| [requirements/PRD.md](requirements/PRD.md) | The product requirements |
| [requirements/EARS_FINAL_VERSION.md](requirements/EARS_FINAL_VERSION.md) | Requirements of the final version, each with its test |
| [requirements/EARS_ADDENDUM_LIVE_DEMO.md](requirements/EARS_ADDENDUM_LIVE_DEMO.md) | Requirements of the live-demonstration increment |
| [discovery/PROBLEM_STATEMENT.md](discovery/PROBLEM_STATEMENT.md) | The problem the product answers |
| [discovery/MARKET_SCAN.md](discovery/MARKET_SCAN.md) | Related tools and where this one stands |
| [discovery/OPPORTUNITY_ASSESSMENT.md](discovery/OPPORTUNITY_ASSESSMENT.md) | Why the product is worth building |
| [features/ROADMAP-POST-V1.md](features/ROADMAP-POST-V1.md) | Ideas kept out of the build, for later |
| [features/LIVE_VIEWS_FEATURE_PLAN.md](features/LIVE_VIEWS_FEATURE_PLAN.md) | The plan of the camera and outside-link feature (built) |
| [features/DIFFERENTIATORS_RESEARCH.md](features/DIFFERENTIATORS_RESEARCH.md) | Findings from authoritative sources behind the impact estimates |
| [features/GLOBAL_ZONE_SOURCE_RESEARCH.md](features/GLOBAL_ZONE_SOURCE_RESEARCH.md) | Verified source dossiers for the regions outside the United States |

## Data and responsibility

| Document | What it gives you |
|---|---|
| [audit/DATA_SOURCE_VERIFICATION.md](audit/DATA_SOURCE_VERIFICATION.md) | Every data source: licence, checks made, fallbacks |
| [RESPONSIBLE_DATA.md](RESPONSIBLE_DATA.md) | The responsible-data policy |
| [SUSTAINABILITY.md](SUSTAINABILITY.md) | How the energy and carbon estimate is made, and its limits |
| [audit/UNIMPLEMENTED_REGISTER.md](audit/UNIMPLEMENTED_REGISTER.md) | What is not built or is inert, stated openly |

## Security and compliance

| Document | What it gives you |
|---|---|
| [../SECURITY.md](../SECURITY.md) | How to report a vulnerability; what is and is not protected |
| [architecture/THREAT_MODEL.md](architecture/THREAT_MODEL.md) | The threat model |
| [SECURITY_BASELINE.md](SECURITY_BASELINE.md) | Controls mapped to the OWASP lists |
| [security/SECURITY_REVIEW.md](security/SECURITY_REVIEW.md) | The security review of July 2026 |
| [architecture/COMPLIANCE_MATRIX.md](architecture/COMPLIANCE_MATRIX.md) | Governance and compliance, control by control |

## Tests and delivery

| Document | What it gives you |
|---|---|
| [TEST_PLAN.md](TEST_PLAN.md) | The test matrix |
| [EVAL_PLAN.md](EVAL_PLAN.md) | How the AI layer is evaluated |
| [E2E_TESTING_PLAYBOOK.md](E2E_TESTING_PLAYBOOK.md) | The browser tests, step by step |
| [CI_CD.md](CI_CD.md) | The pipeline and its gates |

## Audits of record

| Document | What it gives you |
|---|---|
| [audit/FINAL-AUDIT-2026-09-16.md](audit/FINAL-AUDIT-2026-09-16.md) | The final audit of code and documents |
| [audit/FINAL_LIVE_AUDIT-2026-08.md](audit/FINAL_LIVE_AUDIT-2026-08.md) | Built and live against planned, with findings and resolutions |
| [audit/LIVE_VERIFICATION.md](audit/LIVE_VERIFICATION.md) | The first live verification |
| [audit/V2-A4-SEED-SOURCING-2026-09-10.md](audit/V2-A4-SEED-SOURCING-2026-09-10.md) | Where the shelter and resource seed data come from |
| [audit/V2-CSS-POLISH-REVIEW.md](audit/V2-CSS-POLISH-REVIEW.md) | The review of the visual polish, with before and after pictures |
| [audit/v1/PHASE2_AUDIT.md](audit/v1/PHASE2_AUDIT.md) | The review of the Phase 2 concept at the start of the build |
| [audit/v1/CLARIFICATIONS.md](audit/v1/CLARIFICATIONS.md) | The decisions that clarified the concept |

## History

[`archive/`](archive/README.md) holds ten earlier records, unchanged: seven dated audits, an early positioning
note, a feature-plan pointer and an options report. Nothing in the code refers to them. The build backlog is
in [`../project/`](../project/TASKS.md) and the delivery history in [`../CHANGELOG.md`](../CHANGELOG.md).
