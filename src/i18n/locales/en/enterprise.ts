import type { EnterpriseMessages } from '../../../types/i18n';

export const enterpriseEn: EnterpriseMessages = {
  meta: {
    title: 'Enterprise Deployment — NoosGuard | Noosforge',
    description:
      '5-layer C4 target architecture, deployment models, and structured enterprise onboarding workflow for NoosGuard.',
  },
  hero: {
    eyebrow: 'ENTERPRISE IMPLEMENTATION',
    title: 'Security infrastructure that works with your business.',
    description:
      'NoosGuard provides modular identity, explainable risk intelligence, and API capabilities that integrate cleanly alongside your existing banking, PSP, or commerce systems.',
    primaryCta: 'Request an Architecture Consultation',
    secondaryCta: 'Explore Deployment Workflow',
    nonReplacementBadge: 'Complementary Architecture · Clear Available vs. Roadmap Boundaries',
  },
  architecture: {
    eyebrow: '5-LAYER ENTERPRISE ARCHITECTURE (C4 TARGET MODEL)',
    title: 'How NoosGuard fits into enterprise infrastructure',
    description:
      'Filter by architectural layer or click any component block to inspect responsibilities and implementation status.',
    targetBoundaryNotice:
      'Transparency note: This diagram illustrates the target enterprise architecture; individual module availability reflects current implementation status.',
    allLayersTab: 'All 5 Layers',
    legendTitle: 'Component Readiness Legend',
    inspectorPlaceholder: 'Select any node on the C4 canvas to inspect technical boundaries and integration contracts.',
    layers: [
      {
        id: 'layer-1',
        code: 'LAYER 1',
        name: 'Enterprise Applications',
        description: 'Customer-facing channels initiating authentication, checkout, and order authorization.',
        nodes: [
          {
            id: 'c4-web',
            name: 'Web & Checkout Apps',
            role: 'Enterprise Frontend',
            status: 'AVAILABLE',
            description: 'Connects customer order review to NoosID signing and future client-side page monitoring.',
            boundary: 'Integrated in sandbox: Amazoo’s card page runs NoosID signing and NoosShield telemetry.',
          },
          {
            id: 'c4-mobile',
            name: 'Mobile & Banking Apps',
            role: 'iOS / Android Native',
            status: 'ROADMAP',
            description: 'Enables hardware-backed StrongBox / Secure Enclave keys and RASP runtime checks.',
            boundary: 'Native mobile SDKs sit on the Roadmap aligned with Circular 77/2025 requirements.',
          },
          {
            id: 'c4-internal',
            name: 'Internal Commerce Services',
            role: 'Order & Session Backend',
            status: 'IN_DEVELOPMENT',
            description: 'Computes authoritative SKU pricing server-side and generates signed-order contexts.',
            boundary: 'Requires trusted server-side user session verification.',
          },
        ],
      },
      {
        id: 'layer-2',
        code: 'LAYER 2',
        name: 'Integration Layer',
        description: 'Standardized REST APIs, event ingestion, and server-to-server authorization boundaries.',
        nodes: [
          {
            id: 'c4-rest',
            name: 'REST API & Idempotency',
            role: 'NoosGuard API Core',
            status: 'AVAILABLE',
            description: '6-operation contract enforcing requestId idempotency (HTTP 409) and policy snapshots.',
            boundary: 'Live in sandbox with tenant-scoped keys; multi-region production endpoints are on the Roadmap.',
          },
          {
            id: 'c4-webhooks',
            name: 'Webhooks & Event Ingestion',
            role: 'Async Event Bus',
            status: 'AVAILABLE',
            description: 'Ingests payment events for NoosAI windows and delivers HMAC-signed merchant webhooks with retries.',
            boundary: 'Merchant webhooks are live in sandbox; raw-body PSP callbacks and reconciliation remain on the Roadmap.',
          },
          {
            id: 'c4-auth',
            name: 'Service Authentication',
            role: 'System-to-System Trust',
            status: 'AVAILABLE',
            description: 'Separates customer signing sessions from privileged server integration credentials.',
            boundary: 'Secret API keys are shown once and stored hashed; browsers only hold a publishable key.',
          },
        ],
      },
      {
        id: 'layer-3',
        code: 'LAYER 3',
        name: 'NoosGuard Trust Infrastructure',
        description: 'Core cryptographic verification, explainable window AI, and planned checkout defenses.',
        nodes: [
          {
            id: 'c4-noosid',
            name: 'NoosID Engine',
            role: 'Cryptographic Verification',
            status: 'AVAILABLE',
            description: 'Stores active public keys and verifies ECDSA P-256 signatures over 10-field payloads.',
            boundary: 'Available for sandbox browser keys; hardware attestation sits on the Roadmap.',
          },
          {
            id: 'c4-noosai',
            name: 'NoosAI (ng-window-v1)',
            role: 'Window Risk Intelligence',
            status: 'AVAILABLE',
            description: '3-class calibrated Softmax window scoring with margin signals and < 5 order guard.',
            boundary: 'Evaluated on 600 synthetic windows; GNN & NoosCopilot sit on the Roadmap.',
          },
          {
            id: 'c4-shield-pulse',
            name: 'NoosShield & NoosPulse',
            role: 'Skimmer & BIN Shield',
            status: 'AVAILABLE',
            description: 'Payment-page script inventory and tamper alerts plus device / BIN velocity protection.',
            boundary: 'Sandbox on the Amazoo card page; not a PCI DSS certification; Redis scale-out on the Roadmap.',
          },
        ],
      },
      {
        id: 'layer-4',
        code: 'LAYER 4',
        name: 'Enterprise Operations',
        description: 'Human-centered workspaces for FraudOps, SecOps, Merchant Admins, and Auditors.',
        nodes: [
          {
            id: 'c4-fraudops',
            name: 'FraudOps & SecOps Desk',
            role: 'Evidence & Triage',
            status: 'AVAILABLE',
            description: 'Reviews window attributions, verifies small-sample bounds, and proposes policies.',
            boundary: 'Console UI demonstrates workflow and interactive ng-window-v1 workbench.',
          },
          {
            id: 'c4-merchant-admin',
            name: 'Merchant / Enterprise Admin',
            role: 'Policy Approval (15m TTL)',
            status: 'AVAILABLE',
            description: 'Approves or declines 15-minute review policies and releases held orders.',
            boundary: 'Affects newly created orders via snapshot without mutating historical orders.',
          },
          {
            id: 'c4-audit',
            name: 'Audit & Access Governance',
            role: 'RBAC & Audit Logs',
            status: 'AVAILABLE',
            description: '4 console roles with server-enforced maker-checker and a separate audit_event store.',
            boundary: 'Password sessions in sandbox; OIDC + hardware-MFA admin sign-in remains on the Roadmap.',
          },
        ],
      },
      {
        id: 'layer-5',
        code: 'LAYER 5',
        name: 'External Infrastructure',
        description: 'Existing payment processors, banking rails, identity providers, and SIEM tools.',
        nodes: [
          {
            id: 'c4-psp',
            name: 'PSP & Banking Systems',
            role: 'Payment Service Providers',
            status: 'ROADMAP',
            description: 'Handles card acquiring, transfers, and live monetary settlement.',
            boundary: 'NoosGuard complements PSPs; live adapter reconciliation sits on the Roadmap.',
          },
          {
            id: 'c4-idp',
            name: 'Enterprise Identity & SIEM',
            role: 'External Identity / SOC',
            status: 'ROADMAP',
            description: 'Connects corporate OIDC SSO and exports security audit streams to SIEM.',
            boundary: 'Targeted for dedicated enterprise onboarding phase.',
          },
        ],
      },
    ],
  },
  models: {
    eyebrow: 'CONCEPTUAL DEPLOYMENT MODELS',
    title: 'Adopt capabilities incrementally at your pace',
    description:
      'Choose an integration footprint matching your current architecture without forcing premature infrastructure overhauls.',
    items: [
      {
        title: 'API-Based Integration',
        status: 'AVAILABLE',
        description:
          'Connect backend services directly to NoosGuard REST endpoints for order context, signature verification, and window triage.',
        fitFor: 'Ideal for engineering teams maintaining custom checkout backends.',
      },
      {
        title: 'Web & Mobile SDK Integration',
        status: 'AVAILABLE',
        description:
          'Start with browser-based NoosID cryptographic enrollment; expand along the roadmap to Android StrongBox and iOS App Attest SDKs.',
        fitFor: 'Built for teams phasing out SMS OTP dependency on enrolled devices.',
      },
      {
        title: 'Modular Deployment',
        status: 'AVAILABLE',
        description:
          'Enable NoosAI FraudOps triage or NoosID signing independently before adopting broader platform modules.',
        fitFor: 'Best for baseline evaluation pilots with minimal integration risk.',
      },
      {
        title: 'Future Isolated / Dedicated Tenant',
        status: 'ROADMAP',
        description:
          'Planned tenant-isolated storage, signing boundaries, and dedicated compute topology for regulated banks.',
        fitFor: 'Target roadmap architecture — dedicated infrastructure is not automatically provisioned today.',
      },
    ],
  },
  workflow: {
    eyebrow: 'INTERACTIVE DEPLOYMENT WORKFLOW',
    title: 'Five stages from architectural assessment to monitored operations',
    description: 'Select any stage below to inspect technical prerequisites, deliverables, and module alignment.',
    requirementsLabel: 'Technical Requirements',
    outputsLabel: 'Expected Outputs',
    modulesLabel: 'Relevant Modules',
  },
  inquiry: {
    eyebrow: 'ARCHITECTURE CONSULTATION',
    title: 'Request an Enterprise Onboarding Discussion',
    description:
      'Share your system context so the Noosforge engineering team can review boundaries and outline a realistic pilot path.',
    demoBanner:
      'Transparent Demo Notice: This static milestone build has no live email or CRM backend connected. Submitting validates inputs strictly and produces a local demonstration receipt rather than claiming a message was sent.',
    errorSummaryTitle: 'Please fix the following validation issues before continuing:',
    submitLabel: 'Generate Consultation Summary (Demo)',
    resetLabel: 'Start Another Inquiry',
    fields: {
      companyName: {
        label: 'Company Name *',
        placeholder: 'e.g., Horizon Digital Finance JSC',
        requiredError: 'Enter a company or organization name (minimum 2 characters).',
      },
      businessEmail: {
        label: 'Business Email *',
        placeholder: 'name@company.com',
        invalidError: 'Enter a valid business email address.',
      },
      industry: {
        label: 'Industry *',
        placeholder: 'Select industry...',
        requiredError: 'Select your primary industry.',
        options: [
          { value: 'banking', label: 'Banking & Financial Institution' },
          { value: 'fintech', label: 'Fintech & Payment Platform' },
          { value: 'ecommerce', label: 'E-Commerce & Digital Retail' },
          { value: 'digital_platform', label: 'Digital Platform / SaaS' },
          { value: 'other', label: 'Other' },
        ],
      },
      role: {
        label: 'Company Role / Title *',
        placeholder: 'e.g., CTO, CISO, Head of Fraud Operations',
        requiredError: 'Enter your role or job title.',
      },
      transactionVolume: {
        label: 'Approximate Monthly Transaction Volume',
        optionalTag: 'Optional',
        placeholder: 'Select volume band...',
        options: [
          { value: 'under_50k', label: 'Under 50,000 transactions / month' },
          { value: '50k_500k', label: '50,000 – 500,000 transactions / month' },
          { value: '500k_5m', label: '500,000 – 5M transactions / month' },
          { value: 'above_5m', label: 'Over 5M transactions / month' },
        ],
      },
      integrationInterests: {
        label: 'Integration Interests *',
        requiredError: 'Select at least one NoosGuard module of interest.',
      },
      deploymentRequirements: {
        label: 'Primary Deployment Requirement *',
        placeholder: 'Select priority...',
        requiredError: 'Select a primary deployment focus.',
        options: [
          { value: 'api_sandbox', label: 'API & Sandbox Contract Review' },
          { value: 'identity_pilot', label: 'Device Identity Pilot (NoosID)' },
          { value: 'fraudops_ai', label: 'Risk Window & FraudOps Triage (NoosAI)' },
          { value: 'architecture_review', label: 'Full Enterprise Architecture Workshop' },
        ],
      },
      message: {
        label: 'System Context & Integration Questions *',
        placeholder:
          'Briefly describe your current payment/authentication stack, operational pain points, or target pilot timeline...',
        minError: 'Provide at least 20 characters describing your context.',
      },
    },
    receipt: {
      badge: 'LOCAL DEMO RECEIPT · NOT TRANSMITTED TO SERVER',
      title: 'Consultation Payload Validated (Demonstration Mode)',
      notice:
        'Your inquiry passed client-side Zod schema validation. No email or external ticket was sent by this static site; please reach architecture@noosforge.dev directly for live coordination.',
      referenceLabel: 'Local Reference ID',
      timestampLabel: 'Recorded At',
      summaryLabel: 'Validated Submission Summary',
    },
  },
};
