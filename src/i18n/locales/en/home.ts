import { ROUTES } from '../../../config/brand';
import type { HomeMessages } from '../../../types/i18n';

export const homeEn: HomeMessages = {
  meta: {
    title: 'NoosGuard — Trust, Engineered for the Digital World | Noosforge',
    description:
      'NoosGuard unifies cryptographic device identity (NoosID), explainable risk intelligence (NoosAI), and enterprise integration (NoosGuard API).',
  },
  hero: {
    eyebrow: 'NOOSFORGE · DIGITAL TRUST INFRASTRUCTURE',
    headline: 'Trust, Engineered for the Digital World.',
    subheadline:
      'NoosGuard unifies device identity, transaction protection, and AI-powered risk intelligence to help businesses secure digital interactions and operate with greater confidence.',
    primaryCta: 'Deploy NoosGuard',
    secondaryCta: 'Explore the Platform',
    boundaryPill: 'Complementary trust layer · Works alongside existing PSPs and banking cores',
    trustPoints: [
      {
        label: 'CRYPTOGRAPHIC IDENTITY',
        value: 'ECDSA P-256 · 10-Field Sign',
        detail: 'Local non-extractable keys (Sandbox IndexedDB); StrongBox & App Attest roadmap.',
      },
      {
        label: 'EXPLAINABLE RISK AI',
        value: 'ng-window-v1 · 3-Class Softmax',
        detail: 'Separates Normal / Review / Technical with feature attributions and < 5 order lock.',
      },
      {
        label: 'HUMAN GOVERNANCE',
        value: 'Human-in-the-Loop · Circular 53',
        detail: 'Designed with consideration for human accountability and auditable oversight.',
      },
    ],
    diagram: {
      title: 'NoosGuard Unified Trust Network',
      subtitle: 'Select any node to inspect its technical role and implementation boundary.',
      centralLabel: 'NoosGuard Trust Layer',
      centralSub: 'Identity · AI · Policy Boundary',
      hint: 'Click any component node to inspect contracts and availability',
      nodes: [
        {
          id: 'devices',
          label: 'Devices & NoosID Keys',
          role: 'Client Cryptographic Anchor',
          status: 'AVAILABLE',
          summary: 'Generates non-extractable P-256 keys locally and signs canonical approve/deny transaction payloads.',
          boundary: 'Available at browser sandbox level; native hardware attestation is on the Roadmap.',
        },
        {
          id: 'enterprise-app',
          label: 'Enterprise Applications',
          role: 'Web / Mobile / E-commerce',
          status: 'AVAILABLE',
          summary: 'Integrates order verification and risk context via NoosGuard API without rewriting payment cores — running in sandbox with the Amazoo reference store.',
          boundary: 'Sandbox REST contract with HTTP 409 idempotency and HMAC-signed webhooks; live-money PSP adapters are on the Roadmap.',
        },
        {
          id: 'protection',
          label: 'NoosShield & NoosPulse',
          role: 'Checkout & Velocity Guard',
          status: 'AVAILABLE',
          summary: 'Payment-page script inventory and tamper alerts (NoosShield) plus a device/BIN velocity guard against card testing (NoosPulse).',
          boundary: 'Sandbox on the Amazoo card page; not a PCI DSS certification. Redis scale-out and bot scoring are on the Roadmap.',
        },
        {
          id: 'fraudops',
          label: 'NoosAI & FraudOps',
          role: 'Explainable Window Triage',
          status: 'AVAILABLE',
          summary: 'Classifies 5-minute windows into Normal, Review, or Technical so analysts review clear evidence.',
          boundary: 'ng-window-v1 validated on synthetic data; GNN & NoosCopilot remain on the Roadmap.',
        },
        {
          id: 'psp',
          label: 'PSPs & Banking Systems',
          role: 'External Settlement Infrastructure',
          status: 'ROADMAP',
          summary: 'Existing payment processors and bank rails complemented—never replaced—by NoosGuard.',
          boundary: 'Live PSP adapters, raw-body webhooks, and financial reconciliation sit on the pilot roadmap.',
        },
      ],
    },
  },
  problem: {
    eyebrow: 'OPERATIONAL FRAGMENTATION',
    title: 'Digital transactions need more than isolated security tools.',
    description:
      'Enterprises frequently run authentication, device identification, payment processing, fraud scoring, and incident monitoring in separate silos. When declines surge, fragmented context leads to costly misjudgment.',
    toggleLabel: 'Compare architectures',
    fragmentedLabel: 'Fragmented Silos',
    unifiedLabel: 'Unified NoosGuard Layer',
    fragmentedSummary:
      'Device signals, gateway error codes, and fraud rules live in disconnected dashboards—forcing manual guesswork during critical traffic spikes.',
    unifiedSummary:
      'NoosGuard preserves a single chain of evidence from cryptographic device signatures to 5-minute window attributions and policy approvals.',
    siloTools: [
      'Session Auth & SMS OTP',
      'Static Device Fingerprinting',
      'Payment Gateway / PSP',
      'Static Fraud Rules',
      'Infrastructure Monitoring',
      'Manual Incident Triage',
    ],
    situationsTitle: 'Three distinct operational situations teams must separate accurately',
    situations: [
      {
        key: 'normal',
        title: 'Normal Activity',
        description:
          'A sharp rise in requests driven by legitimate customer demand across diverse enrolled and organic devices.',
        riskIfConfused: 'False blocks needlessly reject valid revenue and frustrate genuine buyers.',
      },
      {
        key: 'review',
        title: 'Suspicious Activity',
        description:
          'Concentrated declines or repeated attempts across few devices or multiple checkouts signaling abuse or card testing.',
        riskIfConfused: 'Missed clusters leave merchants exposed to automated testing or account compromise.',
      },
      {
        key: 'technical',
        title: 'Technical Incident',
        description:
          'Payment failures triggered by gateway timeouts, upstream outages, or provider misconfigurations rather than fraud.',
        riskIfConfused: 'Triggers unnecessary fraud freezes instead of immediate technical remediation.',
      },
    ],
  },
  approach: {
    eyebrow: 'THE NOOSGUARD APPROACH',
    title: 'One trust layer. Multiple security capabilities.',
    description:
      'Four connected capabilities operating on shared transaction context—with clear transparency between implemented features and roadmap modules.',
    cards: [
      {
        id: 'noosid',
        name: 'NoosID — Device Identity & Transaction Signing',
        valueProp: 'Binds digital accounts to local cryptographic keys so every order decision is explicitly signed.',
        capabilities: [
          'ECDSA P-256 keys (extractable=false) in IndexedDB',
          '10-field canonical payload signing for approve & deny',
          'Single active public key policy per sandbox account',
          'Roadmap: StrongBox, Apple App Attest & FIDO2/SPC',
        ],
        status: 'AVAILABLE',
        ctaLabel: 'Explore NoosID',
        to: ROUTES.productNoosId,
      },
      {
        id: 'noosai',
        name: 'NoosAI — Explainable Risk Intelligence',
        valueProp: 'Translates 5-minute window telemetry into clear 3-class triage and feature attributions for FraudOps.',
        capabilities: [
          'ng-window-v1 calibrated 3-class Softmax (T = 1.25)',
          'Top positive margin contributions between top two classes',
          'Proposal lock below 5 signed orders (small-sample guard)',
          'Roadmap: Hybrid GNN (TRACE) & NoosCopilot assistant',
        ],
        status: 'AVAILABLE',
        ctaLabel: 'Explore NoosAI',
        to: ROUTES.productNoosAi,
      },
      {
        id: 'api',
        name: 'NoosGuard API — Enterprise Integration',
        valueProp: 'Connects existing applications to cryptographic verification, risk windows, and policy snapshots.',
        capabilities: [
          'Standardized 6-operation REST sandbox contract',
          'Strict requestId idempotency & HTTP 409 conflict checks',
          'Immutable policy snapshot bound at order creation',
          'Tenant-scoped API keys and HMAC-signed merchant webhooks',
        ],
        status: 'AVAILABLE',
        ctaLabel: 'Explore API',
        to: ROUTES.productApi,
      },
      {
        id: 'protection',
        name: 'NoosShield & NoosPulse — Transaction Protection',
        valueProp: 'Sandbox protection for the payment page and the card form: script tampering and automated card-testing are caught before authorization.',
        capabilities: [
          'NoosShield: MutationObserver sensor on the card page',
          'NoosShield: script inventory, authorization and hash-change alerts (PCI DSS 6.4.3 / 11.6.1 intent)',
          'NoosPulse: device & BIN sliding windows on PostgreSQL',
          'NoosPulse: block card-testing devices, route BIN bursts to human review',
        ],
        status: 'AVAILABLE',
        ctaLabel: 'Explore NoosShield',
        to: ROUTES.productNoosShield,
      },
    ],
  },
  deployment: {
    eyebrow: 'ENTERPRISE DEPLOYMENT',
    title: 'Designed to integrate into the systems businesses already operate.',
    description:
      'Enterprises do not need to rebuild existing payment infrastructure to adopt NoosGuard. Our trust layer sits cleanly alongside web/mobile apps, PSPs, and operational workflows.',
    nonReplacementNote:
      'Architectural boundary: NoosGuard complements PSPs, banks, and e-commerce platforms — it never replaces them.',
    flowSteps: [
      {
        layer: 'Customer / Digital User',
        detail: 'Initiates checkout and authorizes orders using an enrolled NoosID key.',
      },
      {
        layer: 'Enterprise Application / E-commerce Platform',
        detail: 'Submits SKU-verified order context without trusting client-side pricing.',
      },
      {
        layer: 'NoosGuard Integration Layer',
        detail: 'NoosGuard API enforces idempotency, key lookups, and immutable policy snapshots.',
      },
      {
        layer: 'Identity Verification + Risk Intelligence + Protection Modules',
        detail: 'Evaluates P-256 signatures, 5-minute window dynamics, and planned page/velocity guards.',
      },
      {
        layer: 'Enterprise Operations / FraudOps',
        detail: 'Analysts review attributions; authorized admins approve or reject 15-minute review policies.',
      },
      {
        layer: 'Existing Payment Service Provider / Banking Infrastructure',
        detail: 'Authorized settlement continues through your existing gateway and banking rails.',
      },
    ],
    integrationTargetsLabel: 'Supported architectural integration points:',
    integrationTargets: [
      'Web applications',
      'Mobile applications',
      'Enterprise APIs',
      'Existing payment providers',
      'Security monitoring systems',
      'Internal operational workflows',
    ],
    stagesTitle: 'Five-stage structured enterprise onboarding workflow',
    stages: [
      {
        step: '01',
        title: 'Assessment',
        description:
          'Understand the enterprise architecture, threat model, payment topology, and operational constraints.',
        requirements: 'Existing checkout/auth sequence diagrams, FraudOps staffing, and tolerance thresholds.',
        outputs: 'Integration boundary blueprint and recommended module phasing.',
        modules: ['NoosGuard Enterprise', 'NoosID', 'NoosAI'],
      },
      {
        step: '02',
        title: 'Integration Design',
        description:
          'Identify relevant NoosGuard modules, minimal data flows, authentication boundaries, and tenant rules.',
        requirements: 'Canonical payload mapping, idempotency keys, and policy approval ownership.',
        outputs: 'Formal API integration spec, snapshot rules, and RBAC responsibility matrix.',
        modules: ['NoosGuard API', 'NoosID'],
      },
      {
        step: '03',
        title: 'Technical Integration',
        description:
          'Connect REST endpoints, client key enrollment flows, window telemetry streams, and internal dashboards.',
        requirements: 'Client key registration flow and server-side signature/order validation hooks.',
        outputs: 'Staging integration covering signed orders and live window scoring.',
        modules: ['NoosGuard API', 'NoosID', 'NoosAI'],
      },
      {
        step: '04',
        title: 'Validation & Testing',
        description:
          'Verify cryptographic signatures, expiry controls, HTTP 409 conflicts, model calibration, and security boundaries.',
        requirements: 'Negative testing on mismatched keys, expired orders, small-sample gates, and concurrency.',
        outputs: 'Technical verification record and baseline operational KPIs prior to pilot.',
        modules: ['NoosID', 'NoosAI', 'NoosGuard API'],
      },
      {
        step: '05',
        title: 'Deployment & Monitoring',
        description:
          'Roll out incrementally with least-privilege controls, audit trails, and continuous baseline monitoring.',
        requirements: 'Maker-checker human policy controls, false-alert tracking, and incident runbooks.',
        outputs: 'Auditable FraudOps workflow with clear accountability.',
        modules: ['NoosAI', 'NoosShield (Roadmap)', 'NoosPulse (Roadmap)'],
      },
    ],
    cta: 'Start Enterprise Deployment',
  },
  aiSection: {
    eyebrow: 'NOOSGUARD AI · EXPLAINABLE INTELLIGENCE',
    title: 'From security signals to explainable decisions.',
    description:
      'AI does not simply generate risk scores. It helps operational teams understand what is happening, why it matters, and what action should be considered.',
    centralMessage:
      'NoosAI separates legitimate traffic spikes, suspicious clusters, and gateway faults with interpretable evidence.',
    accountabilityStatement: 'AI supports decisions. Humans retain control and accountability.',
    illustrativeBadge: 'Illustrative Demonstration Data · Interactive ng-window-v1',
    inspector: {
      presetsLabel: 'Select an illustrative 5-minute window scenario',
      presets: [
        {
          id: 'flash_sale_normal',
          label: 'Legitimate Traffic Spike',
          caption: 'High request volume distributed across many distinct devices with low decline ratio.',
        },
        {
          id: 'decline_cluster_review',
          label: 'Cross-Checkout Decline Cluster',
          caption: 'Reference 32 requests / 12 declines / 1 gateway error across 3 devices & 3 checkouts.',
        },
        {
          id: 'gateway_outage_technical',
          label: 'Gateway Technical Outage',
          caption: 'Elevated gateway errors across distributed normal devices rather than device repetition.',
        },
        {
          id: 'small_sample_guard',
          label: 'Small-Sample Guard (< 5 orders)',
          caption: 'Verifies automatic proposal lock when fewer than 5 signed orders exist in window.',
        },
      ],
      controlsTitle: '5-Minute Sliding Window Inputs',
      fields: {
        requests: 'Total Requests',
        rejected: 'Rejected Attempts',
        gatewayErrors: 'Gateway Errors',
        distinctDevices: 'Distinct Devices',
        checkoutEndpoints: 'Checkout Endpoints',
        signedOrders: 'Signed Orders',
      },
      outputTitle: 'Classification Output & Margin Evidence',
      modelVersionTag: 'Model ng-window-v1 · Calibrated Temperature T = 1.25',
      emptyWarning:
        'Empty window (0 requests): the classifier withholds any conclusion when no activity is observed.',
      smallSampleLock:
        'SMALL SAMPLE (< 5 signed orders): policy proposal actions remain locked to prevent statistically unsupported blocks.',
      probabilitiesLabel: 'Calibrated 3-Class Softmax Distribution',
      topSignalsLabel: 'Top Positive Feature Contributions to Margin (Class 1 vs Class 2)',
      policyActionTitle: '15-Minute Policy Proposal Eligibility',
      policyActionEligible:
        'Eligible for FraudOps proposal: server recomputes metrics and submits snapshot for merchant admin approval.',
      policyActionBlocked:
        'Policy proposal inactive (requires Review classification and >= 5 signed orders).',
      datasetBoundaryNote:
        'Transparency note: This simulator runs the 3-class ng-window-v1 math for demonstration. Synthetic evaluation accuracy does not guarantee live banking catch rates.',
    },
    hitlTitle: 'Human-in-the-Loop Decision Flow (Aligned with Circular 53/2026 Governance)',
    hitlSteps: [
      {
        step: '01',
        title: 'AI analyzes activity',
        actor: 'NoosAI (ng-window-v1)',
        detail: 'Transforms 5 window counts into normalized features and calibrated probabilities.',
      },
      {
        step: '02',
        title: 'AI presents evidence & explanations',
        actor: 'Evidence Graph',
        detail: 'Exposes positive margin contributors while preserving raw source counts.',
      },
      {
        step: '03',
        title: 'FraudOps reviews the situation',
        actor: 'Fintech Operator',
        detail: 'Verifies whether spike is legitimate, suspicious, or technical; submits proposal if warranted.',
      },
      {
        step: '04',
        title: 'Authorized personnel make decisions',
        actor: 'Merchant / Enterprise Admin',
        detail: 'Explicitly approves a 15-minute review policy or declines to keep standard flow.',
      },
      {
        step: '05',
        title: 'Policies are applied and recorded',
        actor: 'Snapshot & Audit Trail',
        detail: 'Attaches immutable policy snapshots only to new orders while preserving audit history.',
      },
    ],
  },
  productsSection: {
    eyebrow: 'NOOSGUARD PRODUCT SUITE',
    title: 'A connected ecosystem for digital trust.',
    description:
      'Every product owns a clear boundary in the trust lifecycle and displays an honest availability badge.',
    audienceLabel: 'Intended Audience',
    learnMore: 'Learn more',
  },
  whoWeServe: {
    eyebrow: 'WHO WE SERVE',
    title: 'Built for organizations where transaction trust is mission-critical.',
    description:
      'Modular security intelligence tailored to banking, payment intermediaries, digital commerce, and enterprise security teams.',
    industries: [
      {
        id: 'financial',
        title: 'Financial Institutions',
        summary: 'Cryptographic device trust, explicit transaction authorization, and human-supervised AI risk governance.',
        focusAreas: [
          'NoosID cryptographic device binding replacing fragile OTP reliance',
          'Human-oversight and audit trail design aligned with Circular 53/2026',
          'Roadmap toward native hardware attestation aligned with Circular 77/2025',
        ],
        relevantModules: ['NoosID', 'NoosAI', 'NoosGuard API'],
      },
      {
        id: 'fintech',
        title: 'Fintech & Payment Platforms',
        summary: 'Operational clarity separating organic bursts, automated testing clusters, and upstream gateway issues.',
        focusAreas: [
          'Explainable 5-minute window triage reducing manual analyst guesswork',
          'Time-bounded 15-minute review policies isolated via order snapshots',
          'Roadmap BIN-velocity pre-authorization shielding via NoosPulse',
        ],
        relevantModules: ['NoosAI', 'NoosGuard API', 'NoosPulse'],
      },
      {
        id: 'ecommerce',
        title: 'E-Commerce',
        summary: 'Protect buyer order confirmation flows and plan client-side payment integrity defense.',
        focusAreas: [
          'Cryptographically signed approve and deny order decisions',
          'Targeted merchant review hold without halting prior orders',
          'Roadmap client-side DOM skimming defense via NoosShield',
        ],
        relevantModules: ['NoosID', 'NoosShield', 'NoosPulse'],
      },
      {
        id: 'digital',
        title: 'Digital Businesses',
        summary: 'Stronger account identity binding, controlled key revocation, and incremental API adoption.',
        focusAreas: [
          'Browser-level non-extractable key enrollment and clean device unlinking',
          'Automatic rejection of mismatched secondary signing keys',
          'Modular onboarding without core system rewrites',
        ],
        relevantModules: ['NoosID', 'NoosGuard API', 'NoosAI'],
      },
    ],
  },
  ecosystem: {
    eyebrow: 'ECOSYSTEM & PARTNERS',
    title: 'Building a connected digital trust ecosystem.',
    description:
      'NoosGuard’s partner architecture connects merchants, payment providers, financial institutions, and technology partners around verifiable trust standards.',
    amazooCard: {
      name: 'Amazoo',
      badge: 'Ecosystem Reference Merchant · Sandbox Environment',
      role: 'Connected Ecosystem Business',
      description:
        'Amazoo serves as the connected merchant reference within the Noosforge sandbox to validate the end-to-end trust loop: buyer signs order -> analyst inspects NoosAI window -> Amazoo admin approves 15-minute review policy.',
      scopeBoundary:
        'Milestone scope notice: Amazoo’s storefront, shopping cart, and checkout are not implemented on this corporate platform, and no live payment processing occurs here.',
    },
    taxonomyTitle: 'Extensible Partner Architecture',
    taxonomy: [
      {
        type: 'Merchants',
        description: 'Adopt signed order confirmation and policy-snapshot review controls.',
        readiness: 'Sandbox Reference (Amazoo)',
      },
      {
        type: 'Payment Providers (PSPs)',
        description: 'Integrate raw-body webhook validation, reconciliation tables, and NoosPulse.',
        readiness: 'In Development / Roadmap',
      },
      {
        type: 'Financial Institutions',
        description: 'Deploy hardware-attested device binding, audit trails, and isolated tenants.',
        readiness: 'Enterprise Roadmap',
      },
      {
        type: 'Technology & Integration Partners',
        description: 'Contribute runtime integrity telemetry, mobile RASP, and SIEM forwarding.',
        readiness: 'Open Architecture Collaboration',
      },
    ],
  },
  securityPrinciples: {
    eyebrow: 'SECURITY & TRUST PRINCIPLES',
    title: 'Security is an architectural decision.',
    description:
      'Nine foundational engineering principles govern every component inside Noosforge and the NoosGuard platform.',
    principles: [
      {
        title: 'Cryptographic Identity',
        detail: 'Prefer local non-extractable asymmetric keys over easily duplicated software identifiers.',
      },
      {
        title: 'Secure Transaction Authorization',
        detail: 'Bind signatures to canonical payloads covering merchant, order ID, amount, nonce, and decision.',
      },
      {
        title: 'Data Minimization',
        detail: 'Private keys and local unlock biometrics never leave the device; URLs carry UUIDs only.',
      },
      {
        title: 'Least-Privilege Access',
        detail: 'Separate platform, enterprise admin, FraudOps, developer, and read-only auditor roles.',
      },
      {
        title: 'Explainable Risk Intelligence',
        detail: 'Surface calibrated probabilities, margin signals, and small-sample locks instead of black boxes.',
      },
      {
        title: 'Human Oversight',
        detail: 'Require authorized human sign-off before policy controls constrain legitimate traffic.',
      },
      {
        title: 'Auditability',
        detail: 'Persist input snapshots, model versions, and approval timestamps with policy proposals.',
      },
      {
        title: 'Enterprise Integration Boundaries',
        detail: 'Keep production secrets off clients and maintain strict separation between sandbox and production.',
      },
      {
        title: 'Privacy-Aware Architecture',
        detail: 'Design zero-knowledge verification paths and PII redaction for future AI copilots.',
      },
    ],
    regulatoryNoteTitle: 'Regulatory Design Alignment & Disclosure',
    regulatoryNote:
      'NoosGuard is designed with consideration for Vietnam SBV Circular 77/2025/TT-NHNN (device runtime & attestation security), Circular 53/2026/TT-NHNN (AI risk management & human oversight), and PCI DSS v4.0.1 (Req. 6.4.3 & 11.6.1). NoosGuard does not claim official regulatory approval or completed PCI DSS certification.',
    architectureLink: 'Inspect Technical Architecture',
    securityLink: 'Read Security Principles',
  },
  finalCta: {
    title: 'Build a more trusted digital transaction environment.',
    description:
      'Connect your infrastructure with a security platform designed around identity, intelligence, and human-centered risk operations.',
    primaryCta: 'Deploy NoosGuard',
    secondaryCta: 'Contact Noosforge',
  },
};
