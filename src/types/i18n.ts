export type Locale = 'vi' | 'en';

export interface NavDropdownItem {
  label: string;
  description: string;
  to: string;
}

export interface NavGroup {
  id: 'platform' | 'products' | 'solutions' | 'resources' | 'company';
  label: string;
  to: string;
  items: NavDropdownItem[];
}

export interface CommonMessages {
  brand: {
    parentOrg: string;
    platformName: string;
    tagline: string;
    positioning: string;
    parentAttribution: string;
  };
  skipToContent: string;
  languageLabel: string;
  statuses: {
    AVAILABLE: string;
    IN_DEVELOPMENT: string;
    ROADMAP: string;
    DEMO: string;
    normal: string;
    review: string;
    technical: string;
  };
  nav: {
    groups: NavGroup[];
    talkToTeam: string;
    deployCta: string;
    explorePlatform: string;
    adminConsole: string;
    openMenu: string;
    closeMenu: string;
  };
  footer: {
    description: string;
    columns: {
      platform: string;
      products: string;
      solutions: string;
      company: string;
    };
    links: {
      platformOverview: string;
      enterpriseDeployment: string;
      architecture: string;
      securityPrinciples: string;
      solutionsHub: string;
      ecosystem: string;
      aboutNoosforge: string;
      contactTeam: string;
      adminConsole: string;
      privacy: string;
      terms: string;
      status: string;
    };
    copyright: string;
    boundaryDisclaimer: string;
  };
  errors: {
    boundaryTitle: string;
    boundaryDescription: string;
    reloadPage: string;
    notFoundCode: string;
    notFoundTitle: string;
    notFoundDescription: string;
    backHome: string;
  };
}

export interface HomeMessages {
  deployment: {
    stagesTitle: string;
    stages: {
      step: string;
      title: string;
      description: string;
      requirements: string;
      outputs: string;
      modules: string[];
    }[];
  };
  ecosystem: {
    amazooCard: {
      name: string;
      badge: string;
      role: string;
      description: string;
      scopeBoundary: string;
    };
    taxonomyTitle: string;
    taxonomy: {
      type: string;
      description: string;
      readiness: string;
    }[];
  };
  securityPrinciples: {
    principles: {
      title: string;
      detail: string;
    }[];
  };
}

export interface EnterpriseMessages {
  meta: {
    title: string;
    description: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    description: string;
    primaryCta: string;
    secondaryCta: string;
    nonReplacementBadge: string;
  };
  architecture: {
    eyebrow: string;
    title: string;
    description: string;
    targetBoundaryNotice: string;
    allLayersTab: string;
    legendTitle: string;
    inspectorPlaceholder: string;
    layers: {
      id: string;
      code: string;
      name: string;
      description: string;
      nodes: {
        id: string;
        name: string;
        role: string;
        status: 'AVAILABLE' | 'IN_DEVELOPMENT' | 'ROADMAP';
        description: string;
        boundary: string;
      }[];
    }[];
  };
  models: {
    eyebrow: string;
    title: string;
    description: string;
    items: {
      title: string;
      status: 'AVAILABLE' | 'IN_DEVELOPMENT' | 'ROADMAP';
      description: string;
      fitFor: string;
    }[];
  };
  workflow: {
    eyebrow: string;
    title: string;
    description: string;
    requirementsLabel: string;
    outputsLabel: string;
    modulesLabel: string;
  };
  inquiry: {
    eyebrow: string;
    title: string;
    description: string;
    privacyNote: string;
    sending: string;
    tooMany: string;
    sendFailed: string;
    errorSummaryTitle: string;
    submitLabel: string;
    resetLabel: string;
    fields: {
      companyName: { label: string; placeholder: string; requiredError: string };
      businessEmail: { label: string; placeholder: string; invalidError: string };
      industry: {
        label: string;
        placeholder: string;
        requiredError: string;
        options: { value: string; label: string }[];
      };
      role: { label: string; placeholder: string; requiredError: string };
      transactionVolume: {
        label: string;
        optionalTag: string;
        placeholder: string;
        options: { value: string; label: string }[];
      };
      integrationInterests: {
        label: string;
        requiredError: string;
      };
      deploymentRequirements: {
        label: string;
        placeholder: string;
        requiredError: string;
        options: { value: string; label: string }[];
      };
      message: { label: string; placeholder: string; minError: string };
    };
    receipt: {
      badge: string;
      title: string;
      notice: string;
      referenceLabel: string;
      timestampLabel: string;
      summaryLabel: string;
    };
  };
}

export interface ProductsMessages {
  hubMeta: { title: string; description: string };
  hub: {
    eyebrow: string;
    title: string;
    description: string;
    filterAll: string;
    statusLegendTitle: string;
    architectureMapTitle: string;
    architectureMapDesc: string;
    viewDetails: string;
    capabilitiesHeading: string;
    boundariesHeading: string;
    audienceHeading: string;
    backToEcosystem: string;
    requestImplementation: string;
    inspectInAdmin: string;
  };
  detailWidgets: {
    noosid: {
      modeToggleLabel: string;
      individualTab: string;
      enterpriseTab: string;
      individualTitle: string;
      individualSteps: string[];
      enterpriseTitle: string;
      enterpriseSteps: string[];
      canonicalTitle: string;
      canonicalNote: string;
      canonicalFields: string[];
    };
    noosai: {
      pipelineNote: string;
    };
    api: {
      contractTitle: string;
      contractNote: string;
      colEndpoint: string;
      colPurpose: string;
      colKey: string;
    };
    shieldPulse: {
      roadmapTitle: string;
      roadmapNotice: string;
      layersTitle: string;
    };
  };
}

export interface PagesMessages {
  platform: {
    meta: { title: string; description: string };
    eyebrow: string;
    title: string;
    description: string;
    pillars: { id: string; title: string; status: 'AVAILABLE' | 'IN_DEVELOPMENT' | 'ROADMAP'; summary: string; points: string[] }[];
  };
  solutions: {
    meta: { title: string; description: string };
    eyebrow: string;
    title: string;
    description: string;
    honestyNote: string;
    sectors: {
      id: string;
      title: string;
      challenges: string[];
      noosguardFit: string[];
      modules: string[];
      regulatoryAlignment: string;
    }[];
  };
  ecosystem: {
    meta: { title: string; description: string };
    eyebrow: string;
    title: string;
    description: string;
    partnerInquiryCta: string;
  };
  about: {
    meta: { title: string; description: string };
    eyebrow: string;
    title: string;
    description: string;
    hierarchyTitle: string;
    hierarchy: { name: string; role: string; description: string }[];
    philosophyTitle: string;
    philosophyBody: string;
  };
  contact: {
    meta: { title: string; description: string };
    eyebrow: string;
    title: string;
    description: string;
    channels: { title: string; detail: string; note: string }[];
  };
  architecture: {
    meta: { title: string; description: string };
    eyebrow: string;
    title: string;
    description: string;
    boundariesTitle: string;
    todayLabel: string;
    limitLabel: string;
    boundaries: { title: string; current: string; target: string }[];
  };
  security: {
    meta: { title: string; description: string };
    eyebrow: string;
    title: string;
    description: string;
    alignmentTitle: string;
    alignments: { framework: string; scope: string; phrasingNote: string }[];
  };
  legal: {
    privacyTitle: string;
    privacyUpdated: string;
    privacySections: { heading: string; body: string }[];
    termsTitle: string;
    termsUpdated: string;
    termsSections: { heading: string; body: string }[];
  };
}

export interface AdminMessages {
  meta: { title: string; description: string };
  shell: {
    consoleLabel: string;
    orgContextLabel: string;
    orgContextValue: string;
    operatorLabel: string;
    operatorRole: string;
    quickSearchPlaceholder: string;
    quickSearchHint: string;
    noQuickResults: string;
    notificationsTitle: string;
    notificationsEmpty: string;
    notifications: { id: string; title: string; time: string; tag: string }[];
    backToSite: string;
    demoBannerTitle: string;
    demoBannerBody: string;
    navItems: {
      overview: string;
      organizations: string;
      products: string;
      integrations: string;
      security: string;
      ai: string;
      access: string;
      settings: string;
    };
  };
  dashboard: {
    title: string;
    subtitle: string;
    kpis: {
      orgs: string;
      integrations: string;
      products: string;
      events: string;
      pendingReviews: string;
      deployment: string;
    };
    chartTitle: string;
    chartSubtitle: string;
    chartModeGraphic: string;
    chartModeTable: string;
    chartFreezeToggle: string;
    recentEventsTitle: string;
    moduleReadinessTitle: string;
  };
  organizations: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allTypesFilter: string;
    columns: {
      name: string;
      identifier: string;
      type: string;
      status: string;
      modules: string;
      created: string;
    };
    emptyState: string;
    detailTitle: string;
  };
  products: {
    title: string;
    subtitle: string;
    filterAll: string;
    versionLabel: string;
    assignedOrgsLabel: string;
    configStatusLabel: string;
  };
  integrations: {
    title: string;
    subtitle: string;
    securityBoundaryNotice: string;
    environmentAll: string;
    endpointLabel: string;
    authLabel: string;
    healthLabel: string;
  };
  security: {
    title: string;
    subtitle: string;
    demoRecordNote: string;
    tabs: {
      all: string;
      identity: string;
      decisions: string;
      policies: string;
      audit: string;
    };
  };
  ai: {
    title: string;
    subtitle: string;
    registryTitle: string;
    evaluationTitle: string;
    evaluationDisclaimer: string;
    hitlConfigTitle: string;
    hitlRules: { rule: string; value: string; reason: string }[];
    workbenchTitle: string;
  };
  access: {
    title: string;
    subtitle: string;
    authBoundaryWarningTitle: string;
    authBoundaryWarningBody: string;
    backendContractsTitle: string;
    backendContracts: { contract: string; detail: string }[];
    matrixColumns: {
      role: string;
      organizations: string;
      policies: string;
      integrations: string;
      aiConsole: string;
      auditLogs: string;
      accessControl: string;
    };
  };
  settings: {
    title: string;
    subtitle: string;
    languageLabel: string;
    languageHelp: string;
    themeLabel: string;
    themeDark: string;
    themeLight: string;
    motionLabel: string;
    motionReduce: string;
    motionHelp: string;
    orgProfileTitle: string;
    orgProfileFields: { label: string; value: string }[];
    notificationsTitle: string;
    notificationPrefs: { id: string; label: string; defaultEnabled: boolean }[];
  };
}

import type { ConsoleMessages } from '../i18n/locales/en/console';
import type { NoosidMessages } from '../i18n/locales/en/noosid';
import type { PlatformMessages } from '../i18n/locales/en/platform';
import type { SiteMessages } from '../i18n/locales/en/site';

export interface LocaleMessages {
  common: CommonMessages;
  home: HomeMessages;
  enterprise: EnterpriseMessages;
  products: ProductsMessages;
  pages: PagesMessages;
  admin: AdminMessages;
  console: ConsoleMessages;
  noosid: NoosidMessages;
  platform: PlatformMessages;
  site: SiteMessages;
}
