# NoosGuard Product Capability & Status Matrix

Status definitions strictly enforced across the UI and codebase:
- **`AVAILABLE`**: Implemented, testable, and explicitly bounded in current code/sandbox specs.
- **`IN_DEVELOPMENT`**: Architecture and contracts actively progressing toward multi-tenant readiness.
- **`ROADMAP`**: Designed target architecture not yet implemented in production.

| Product / Capability | Status | Disclosure & Limitations |
| --- | --- | --- |
| NoosID Browser P-256 Enrollment & Unlink | `AVAILABLE` | Operates at browser sandbox level; does not alone prove unique physical device hardware. |
| NoosID 10-Field Canonical `approve`/`deny` Signing | `AVAILABLE` | Enforces fixed field ordering and server-authoritative pricing. |
| Native Android StrongBox / Play Integrity / iOS App Attest / RASP | `ROADMAP` | Designed with consideration for SBV Circular 77/2025/TT-NHNN; not implemented on web. |
| FIDO2/WebAuthn + W3C SPC + DBSC + Verified Recovery | `ROADMAP` | Prohibits downgrade to SMS OTP during recovery in target architecture. |
| NoosAI `ng-window-v1` (Softmax 3-class, `T=1.25`) | `AVAILABLE` | `87.17%` accuracy / `0.844` Macro-F1 / `79.43%` review recall measured on **600 synthetic test windows (180 groups)**; not a live fraud catch claim. |
| NoosAI `< 5` Signed Orders Small-Sample Gate | `AVAILABLE` | Automatically locks policy proposals when sample size is insufficient. |
| Out-of-time & Unseen-Merchant Evaluation Pipeline | `IN_DEVELOPMENT` | Required prior to commercial merchant pilots. |
| Hybrid Parallel GNN (`GraphSAGE`/`CARE-GNN` + `TRACE`) & `NoosCopilot` | `ROADMAP` | Designed with consideration for Circular 53/2026/TT-NHNN human oversight. |
| NoosGuard API Sandbox Contract (6 `op`, HTTP 409, Snapshots) | `IN_DEVELOPMENT` | Expanding into multi-tenant RBAC endpoints and raw-body PSP webhooks. |
| NoosShield (Anti-Card Skimmer / DOM Telemetry / AST) | `ROADMAP` | Designed with consideration for PCI DSS v4.0.1 Req. 6.4.3 & 11.6.1; not PCI DSS certified. |
| NoosPulse (Anti-Loop Card Checker / Redis BIN Velocity) | `ROADMAP` | Pre-authorization sliding-window BIN protection planned for PSP gateway integration. |
| Live Monetary PSP Adapter & Settlement Reconciliation | `ROADMAP` | Current sandbox references use `paid_demo`; live monetary routing is not active. |
