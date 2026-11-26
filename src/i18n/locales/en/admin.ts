import type { AdminMessages } from '../../../types/i18n';

export const adminEn: AdminMessages = {
  meta: {
    title: 'Admin Console (Demo) — NoosGuard | Noosforge',
    description:
      'Initial NoosGuard administrative shell covering organizations, products, integrations, security monitoring, ng-window-v1 evaluation, and RBAC structure.',
  },
  shell: {
    consoleLabel: 'ADMIN CONSOLE',
    orgContextLabel: 'Organization Context',
    orgContextValue: 'Noosforge Lab (Preview)',
    operatorLabel: 'Read-Only Demo Session',
    operatorRole: 'Architecture Preview · No Backend Auth',
    quickSearchPlaceholder: 'Quick filter admin views or records (⌘K)...',
    quickSearchHint: 'Quick Jump',
    noQuickResults: 'No matching admin views found.',
    notificationsTitle: 'System Notices (Demo)',
    notificationsEmpty: 'No unread notices.',
    notifications: [
      {
        id: 'n1',
        title: '[DEMO] ng-window-v1 flagged 1 illustrative Review window in reference scenario.',
        time: '5m ago',
        tag: 'AI',
      },
      {
        id: 'n2',
        title: '[DEMO] Amazoo (Sandbox) 15-minute review policy expired automatically.',
        time: '22m ago',
        tag: 'Policy',
      },
      {
        id: 'n3',
        title: '[INFO] RBAC matrix is structural only; live authorization requires backend enforcement.',
        time: 'System',
        tag: 'Security',
      },
    ],
    backToSite: 'Corporate Website',
    demoBannerTitle: 'ADMINISTRATIVE CONSOLE PROTOTYPE (CLIENT-ONLY DEMO DATA)',
    demoBannerBody:
      'This shell establishes the operational structure for NoosGuard. Records marked DEMO are simulated for layout and model inspection; real multi-tenant auth requires backend enforcement.',
    navItems: {
      overview: 'Operational Overview',
      organizations: 'Organizations',
      products: 'Product Catalog',
      integrations: 'Integrations & API',
      security: 'Security Overview',
      ai: 'AI Governance',
      access: 'Users & RBAC',
      settings: 'Settings',
    },
  },
  dashboard: {
    title: 'NoosGuard Operational Overview',
    subtitle:
      'Monitor ecosystem organization entries, module readiness, and illustrative 5-minute window telemetry from ng-window-v1.',
    kpis: {
      orgs: 'Ecosystem Organizations',
      integrations: 'Integration Channels (Sample)',
      products: 'Catalog Modules',
      events: 'Security Events [Demo]',
      pendingReviews: 'Pending Review Windows [Demo]',
      deployment: 'Milestone 1 Status',
    },
    chartTitle: '5-Minute Window Classification Trend (Illustrative Data)',
    chartSubtitle: 'Simulated Normal / Review / Technical distribution across consecutive 5-minute windows.',
    chartModeGraphic: 'Chart View',
    chartModeTable: 'Data Table (A11y)',
    chartFreezeToggle: 'Static Snapshot',
    recentEventsTitle: 'Recent Demonstration Security Events',
    moduleReadinessTitle: 'Product Readiness Matrix',
  },
  organizations: {
    title: 'Organization Management',
    subtitle:
      'Multi-tenant ecosystem structure featuring Noosforge Core, Amazoo (Sandbox Reference), and honestly labeled DEMO records.',
    searchPlaceholder: 'Search by organization name or identifier...',
    allTypesFilter: 'All Relationship Types',
    columns: {
      name: 'Organization',
      identifier: 'Identifier',
      type: 'Relationship Type',
      status: 'Integration Status',
      modules: 'Enabled Modules',
      created: 'Created Date',
    },
    emptyState: 'No organizations match the current search or filter criteria.',
    detailTitle: 'Organization Scope & Boundary',
  },
  products: {
    title: 'Product Catalog Management',
    subtitle: 'Track release stages, availability status, and implementation boundaries across NoosGuard modules.',
    filterAll: 'All Statuses',
    versionLabel: 'Release Stage',
    assignedOrgsLabel: 'Assigned Demo Orgs',
    configStatusLabel: 'Current Boundary',
  },
  integrations: {
    title: 'Integration Management',
    subtitle: 'Inspect REST contracts, Web SDK references, planned webhooks, and mobile attestation channels.',
    securityBoundaryNotice:
      'Mandatory Security Boundary: Production API secrets are never rendered in browser code, and fake client-side key generation is intentionally disabled. Secret provisioning belongs strictly to server-side KMS/HSM.',
    environmentAll: 'All Environments',
    endpointLabel: 'Protocol / Endpoint Pattern',
    authLabel: 'Authentication Mechanism',
    healthLabel: 'Connection State',
  },
  security: {
    title: 'Security & Trust Telemetry (Simulated)',
    subtitle: 'Conceptual operational structure for NoosID keys, signed decisions, policy snapshots, and audit trails.',
    demoRecordNote:
      'All rows below are explicitly labeled DEMO records illustrating the production telemetry schema.',
    tabs: {
      all: 'All Events',
      identity: 'Device Identity',
      decisions: 'Signed Decisions',
      policies: 'Policy Snapshots',
      audit: 'Audit Schema',
    },
  },
  ai: {
    title: 'AI Governance & ng-window-v1 Workbench',
    subtitle: 'Inspect ng-window-v1 synthetic evaluation metrics, HITL safeguards, and run live window experiments.',
    registryTitle: 'Available Model Version',
    evaluationTitle: 'Held-Out Synthetic Evaluation (600 Windows / 180 Groups)',
    evaluationDisclaimer:
      'Transparency warning: The 180-group (600-window) test split is synthetic. Reported 87.17% accuracy and 79.43% review recall do not represent live banking fraud performance.',
    hitlConfigTitle: 'Human-in-the-Loop Safeguards',
    hitlRules: [
      {
        rule: 'Small-Sample Gate',
        value: '< 5 signed orders',
        reason: 'Locks policy proposal submission when statistical evidence is insufficient.',
      },
      {
        rule: 'Review Policy Duration',
        value: '15-minute TTL',
        reason: 'Automatically expires or permits manual revocation to avoid prolonged user friction.',
      },
      {
        rule: 'Order Policy Snapshot',
        value: 'Bound at creation',
        reason: 'Orders created prior to policy activation retain their original checkout flow.',
      },
      {
        rule: 'Server Recomputation',
        value: 'Mandatory on save',
        reason: 'Client-calculated model predictions are never trusted blindly when persisting proposals.',
      },
    ],
    workbenchTitle: 'Interactive ng-window-v1 Window Simulator',
  },
  access: {
    title: 'User & Access Management (RBAC Structure)',
    subtitle: 'Six least-privilege operational roles prepared for multi-tenant enterprise deployment.',
    authBoundaryWarningTitle: 'Frontend Authentication Boundary Disclosure',
    authBoundaryWarningBody:
      'This frontend does not simulate fake sign-in or allow client-side role switching to impersonate authorization. Production RBAC must be enforced server-side via hardware-MFA OIDC sessions.',
    backendContractsTitle: 'Required Backend Authorization Contracts Prior to Production',
    backendContracts: [
      {
        contract: 'Server-Side OIDC & Hardware MFA Sessions',
        detail: 'HttpOnly SameSite=Strict sessions backed by FIDO2/WebAuthn hardware authenticators for admins.',
      },
      {
        contract: 'Strict Tenant Isolation',
        detail: 'All queries filter by server-verified tenant_id extracted from signed session claims—never URL params.',
      },
      {
        contract: 'Maker-Checker Separation of Duties',
        detail: 'FraudOps analysts proposing policies cannot self-approve policy activation on behalf of merchants.',
      },
      {
        contract: 'Separated Immutable audit_event Log',
        detail: 'Persists actor identity, timestamp, evidence snapshot, and approval outcome isolated from app logs.',
      },
    ],
    matrixColumns: {
      role: 'Role',
      organizations: 'Organizations',
      policies: '15m Policies',
      integrations: 'Integrations',
      aiConsole: 'AI Console',
      auditLogs: 'Audit Logs',
      accessControl: 'RBAC Admin',
    },
  },
  settings: {
    title: 'Workspace & Platform Settings',
    subtitle: 'Configure bilingual UI locale, Admin Dark/Light appearance, and reduced-motion preferences.',
    languageLabel: 'Interface Language (i18n)',
    languageHelp: 'Switches the corporate website and Admin Console immediately between Vietnamese and English.',
    themeLabel: 'Admin Console Appearance',
    themeDark: 'Enterprise Dark',
    themeLight: 'High-Contrast Light',
    motionLabel: 'Reduced Motion Accessibility',
    motionReduce: 'Disable decorative pulses & render immediate static transitions',
    motionHelp: 'Overrides animations for motion-sensitive operators.',
    orgProfileTitle: 'Active Workspace Profile',
    orgProfileFields: [
      { label: 'Parent Organization', value: 'Noosforge Security Lab' },
      { label: 'Platform', value: 'NoosGuard (Milestone 1 Foundation)' },
      { label: 'Attached Reference Model', value: 'ng-window-v1 (Synthetic Sandbox Reference)' },
      { label: 'Operating Mode', value: 'Read-only Corporate & Demo Console' },
    ],
    notificationsTitle: 'Alert Channel Preferences (Stored Locally)',
    notificationPrefs: [
      { id: 'pref-review', label: 'Notify when a 5-minute window enters Review state', defaultEnabled: true },
      { id: 'pref-tech', label: 'Alert on gateway error surge (Technical regime)', defaultEnabled: true },
      { id: 'pref-policy', label: 'Remind prior to 15-minute review policy expiration', defaultEnabled: false },
    ],
  },
};
