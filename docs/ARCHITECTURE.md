# NoosGuard Technical Architecture & Boundaries

## 1. Brand & System Positioning
- **Noosforge**: Research, cryptography engineering, and AI experimentation lab.
- **NoosGuard**: Security and risk-intelligence platform designed to integrate *alongside* banks, PSPs, and digital commerce platforms—never replacing payment processors.

## 2. Cryptographic & Model Boundaries (Sandbox vs. Target Production)
| Area | Current Reference (Available / In Dev) | Target Production Roadmap |
| --- | --- | --- |
| **NoosID Key Material** | Web Crypto ECDSA P-256 (`extractable=false`) in IndexedDB; 1 active public key per sandbox account | Android StrongBox Key Attestation + Play Integrity API, iOS App Attest, FIDO2/SPC + DBSC, RASP runtime checks, verified non-SMS-OTP recovery |
| **Transaction Signing** | Fixed 10-field canonical payload covering both `approve` and `deny` | Dynamic linking over FIDO2/SPC + hardware assertion monotonic counters |
| **NoosAI Inference** | `ng-window-v1` 3-class Softmax (`T = 1.25`), 5 normalized window features, positive margin explainability, `< 5` signed orders proposal lock | Real-time Kafka/Redis event stream + XGBoost + passive Behavioral Biometrics + parallel GNN (`GraphSAGE`/`CARE-GNN` with `TRACE`) + PII-masked `NoosCopilot` |
| **API & Settlement** | REST contract (`create`, `enroll`, `decide`, `unlink`, `policy`, `merchantDecision`), HTTP 409 idempotency, 15-minute policy snapshots, `paid_demo` completion | Multi-tenant RBAC, `payment_attempt`, `provider_event`, immutable `audit_event`, raw-body PSP webhook verification, reconciliation |

## 3. Required Backend Auth Contracts Before Live Admin Use
1. **OIDC + Hardware MFA**: Server-managed `HttpOnly; SameSite=Strict` admin sessions bound to FIDO2/WebAuthn hardware tokens.
2. **Server-Side Tenant Isolation**: Every query must scope by server-verified `tenant_id` claims—never URL query strings.
3. **Maker-Checker Enforcement**: FraudOps analysts proposing 15-minute review policies cannot approve or release held orders on behalf of merchants.
4. **Separated Audit Store**: Security approval decisions write to `audit_event`, isolated from application debug logs.
