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

## 3. Service Implementation (this build, sandbox)
- **NoosGuard service** (`server/`): Hono on Node, PostgreSQL (PGlite embedded for local runs). Tables keep `tenant_id` on every merchant-scoped row; `audit_event` lives in its own table.
- **Merchant API** (`/v1`): secret API keys (SHA-256 hashed at rest), `Idempotency-Key` with HTTP 409 on body mismatch, ECDSA P-256 verification (IEEE-P1363) of the canonical payload, inline NoosPulse at session creation.
- **NoosAI scheduler**: every 20 s, ng-window-v1 evaluates each tenant's last 5 minutes of payment events; review windows with ≥ 5 signed orders draft policies, technical windows draft ops notices only.
- **Console API** (`/api`): HttpOnly SameSite=Strict session cookies (token hashes in DB), console header required on mutations, login throttling, role + tenant scoping, maker ≠ checker enforced server-side.
- **Webhooks**: HMAC-SHA256 over `"<t>.<raw body>"`, exponential backoff, delivery log visible in the console.

## 4. Required Backend Auth Contracts Before Live Admin Use
1. **OIDC + Hardware MFA** (roadmap): this build already uses server-managed `HttpOnly; SameSite=Strict` sessions; binding them to FIDO2/WebAuthn hardware tokens remains to be done.
2. **Server-Side Tenant Isolation**: Every query must scope by server-verified `tenant_id` claims—never URL query strings.
3. **Maker-Checker Enforcement** (implemented): FraudOps analysts proposing 15-minute review policies cannot approve them or release held orders on behalf of merchants.
4. **Separated Audit Store** (implemented): security approval decisions write to `audit_events`, isolated from application logs.
