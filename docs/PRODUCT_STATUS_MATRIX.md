# NoosGuard Product Capability & Status Matrix

Status definitions strictly enforced across the UI and codebase:
- **`AVAILABLE`**: Implemented, testable, and explicitly bounded — in this build, running in **sandbox** with the Amazoo reference merchant.
- **`IN_DEVELOPMENT`**: Architecture and contracts actively progressing.
- **`ROADMAP`**: Designed target architecture not yet implemented.

| Product / Capability | Status | Disclosure & Limitations |
| --- | --- | --- |
| NoosID Browser P-256 Enrollment & Unlink | `AVAILABLE` | Browser sandbox (`extractable=false`, IndexedDB); one active key per customer. Does not alone prove unique physical hardware. |
| NoosID 10-Field Canonical `approve`/`deny` Signing | `AVAILABLE` | Fields: version, tenant, session, order, amount, currency, customer, nonce, expiry, action. Amount is server-authoritative. |
| Native Android StrongBox / Play Integrity / iOS App Attest / RASP | `ROADMAP` | Designed with consideration for SBV Circular 77/2025/TT-NHNN; not implemented on web. |
| FIDO2/WebAuthn + W3C SPC + DBSC + Verified Recovery | `ROADMAP` | Prohibits downgrade to SMS OTP during recovery in target architecture. |
| NoosAI `ng-window-v1` (Softmax 3-class, `T=1.25`) on live 5-min windows | `AVAILABLE` | Runs on sandbox payment events. Benchmark `87.17%` accuracy / `0.844` Macro-F1 / `79.43%` review recall measured on **600 synthetic test windows (180 groups)** only; not a live fraud catch claim. |
| NoosAI `< 5` Signed Orders Small-Sample Gate | `AVAILABLE` | Locks policy proposals when sample size is insufficient. |
| Maker-checker policy proposals & held-order review (HITL) | `AVAILABLE` | Analyst submits, merchant approver activates (15-min snapshot) and releases / rejects holds. Enforced server-side. Technical windows never produce customer holds. |
| Out-of-time & Unseen-Merchant Evaluation Pipeline | `IN_DEVELOPMENT` | Required prior to commercial merchant pilots. |
| Hybrid Parallel GNN (`GraphSAGE`/`CARE-GNN` + `TRACE`) & `NoosCopilot` | `ROADMAP` | Designed with consideration for Circular 53/2026/TT-NHNN human oversight. |
| NoosGuard API (6 ops, HTTP 409 idempotency, policy snapshots) | `AVAILABLE` | Sandbox; tenant-scoped API keys stored as hashes. |
| Merchant webhooks (HMAC-signed, retried) & event ingestion | `AVAILABLE` | `session.held / released / rejected`, `policy.activated`. |
| Raw-body PSP webhooks, live PSP adapter & settlement reconciliation | `ROADMAP` | Sandbox payments settle through Amazoo's sandbox gateway; no live money. |
| NoosShield script inventory, authorization & tamper / CSP alerts | `AVAILABLE` | Sandbox on Amazoo's card page; mapped to the intent of PCI DSS v4.0.1 Req. 6.4.3 & 11.6.1; **not PCI DSS certified**. |
| NoosShield exfiltration-channel monitoring & AST/ML analyzer | `ROADMAP` | — |
| NoosPulse device & BIN sliding-window velocity, block / route to review | `AVAILABLE` | PostgreSQL ledger; thresholds per tenant. |
| NoosPulse Redis scale-out & bot sequence scoring | `ROADMAP` | — |
| Admin console sign-in | `AVAILABLE` (password) / `ROADMAP` (OIDC + hardware MFA) | Sessions are HttpOnly SameSite=Strict; mutations require a console header; audit events in a separate table. |
