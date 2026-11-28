# Architecture decisions

ADR-001 — Separate NoosGuard service integrated into Amazoo (not a library). (Phase 0)
ADR-002 — Hono + PostgreSQL (PGlite embedded for dev/tests, node-postgres in production). (Phase 0)
ADR-003 — Test/Live mode on every record, selected by API key prefix or console toggle, Stripe-style. (Phase 1)
ADR-004 — Passkeys via WebAuthn (@simplewebauthn); the WebAuthn challenge is SHA-256 of the canonical
          transaction text (dynamic linking). No SMS OTP; recovery codes only. (Phase 2)
ADR-005 — Sandbox Lab drives the real public API in-process with a short-lived test key; never a side door. (Phase 3)
ADR-006 — ng-txn: dependency-free softmax trainer; point-in-time features; attack-context features
          (BIN velocity, Pulse verdict) excluded after they were measured to flag real customers. (Phase 4)
ADR-007 — Champion model can only HOLD for human review (never approve/deny); promotion is maker-checker. (Phase 4)
ADR-008 — Single VPS + docker compose + Caddy (automatic HTTPS) for the judged deployment. (Phase 5, user choice)
ADR-009 — No auto-resume supervisor: the agent runs as an interactive CLI session; recovery is via
          docs/agent checkpoint files. Claimed only what is implemented.
ADR-010 — Directive scope mapping: the 2026-11-28 directive describes a website-scanning product
          (scan jobs, vulnerability inventory). NoosGuard is a payment trust / anti-fraud platform; there is no
          scanner and none will be built (no authorization to scan third-party sites, and it is not the product).
          Directive sections are mapped to real equivalents: "assessments" → Sandbox Lab runs + NoosShield
          page-integrity checks; "vulnerabilities" → security events/alerts, held sessions, blocked cards/devices;
          "scan profiles/schedules" → Lab scenarios, Pulse/playbook configuration.
