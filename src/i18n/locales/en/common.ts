import { ROUTES } from '../../../config/brand';
import type { CommonMessages } from '../../../types/i18n';

export const commonEn: CommonMessages = {
  brand: {
    parentOrg: 'Noosforge',
    platformName: 'NoosGuard',
    tagline: 'Human Centered. AI Powered.',
    positioning:
      'NoosGuard — The Trust Infrastructure for Digital Transactions. Connecting digital identity, transaction security, and intelligent risk operations into one unified platform.',
    parentAttribution: 'Developed within the Noosforge technology ecosystem',
  },
  skipToContent: 'Skip to main content',
  languageLabel: 'Language',
  statuses: {
    AVAILABLE: 'Available',
    IN_DEVELOPMENT: 'In Development',
    ROADMAP: 'Roadmap',
    DEMO: 'DEMO',
    normal: 'Normal',
    review: 'Review',
    technical: 'Technical',
  },
  nav: {
    groups: [
      {
        id: 'platform',
        label: 'Platform',
        to: ROUTES.platform,
        items: [
          {
            label: 'Platform Overview',
            description: 'Unified 4-layer trust architecture built by Noosforge.',
            to: ROUTES.platform,
          },
          {
            label: 'Enterprise Deployment',
            description: 'Integrates into existing systems without replacing payment cores.',
            to: ROUTES.enterprise,
          },
          {
            label: 'Identity & Device Trust',
            description: 'NoosID cryptographic device keys and transaction signing.',
            to: `${ROUTES.platform}#identity`,
          },
          {
            label: 'AI Risk Intelligence',
            description: 'Explainable window classification and Human-in-the-Loop controls.',
            to: `${ROUTES.platform}#ai`,
          },
          {
            label: 'Transaction Protection',
            description: 'NoosShield and NoosPulse roadmap for checkout and BIN defense.',
            to: `${ROUTES.platform}#protection`,
          },
        ],
      },
      {
        id: 'products',
        label: 'Products',
        to: ROUTES.products,
        items: [
          {
            label: 'NoosID',
            description: 'Cryptographic identity & device binding (Sandbox Available).',
            to: ROUTES.productNoosId,
          },
          {
            label: 'NoosAI',
            description: 'ng-window-v1 window classifier & FraudOps (Sandbox Available).',
            to: ROUTES.productNoosAi,
          },
          {
            label: 'NoosGuard API',
            description: 'REST integration contract & policy snapshots (In Development).',
            to: ROUTES.productApi,
          },
          {
            label: 'NoosShield',
            description: 'Client-side DOM/JS payment page integrity (Roadmap).',
            to: ROUTES.productNoosShield,
          },
          {
            label: 'NoosPulse',
            description: 'Pre-auth BIN velocity & card-testing shield (Roadmap).',
            to: ROUTES.productNoosPulse,
          },
        ],
      },
      {
        id: 'solutions',
        label: 'Solutions',
        to: ROUTES.solutions,
        items: [
          {
            label: 'Financial Institutions',
            description: 'Device identity, transaction trust, and AI risk governance.',
            to: `${ROUTES.solutions}#financial`,
          },
          {
            label: 'Fintech & Payment Platforms',
            description: 'Separate demand spikes, abuse clusters, and technical faults.',
            to: `${ROUTES.solutions}#fintech`,
          },
          {
            label: 'E-Commerce & Digital Commerce',
            description: 'Order authorization, review policies, and checkout shield roadmap.',
            to: `${ROUTES.solutions}#ecommerce`,
          },
          {
            label: 'Enterprise Security Operations',
            description: 'Auditable FraudOps/SecOps workspace with full decision snapshots.',
            to: `${ROUTES.solutions}#secops`,
          },
        ],
      },
      {
        id: 'resources',
        label: 'Resources',
        to: ROUTES.architecture,
        items: [
          {
            label: 'Architecture',
            description: '5-layer C4 model, data boundaries, and canonical signing spec.',
            to: ROUTES.architecture,
          },
          {
            label: 'Security & Trust Principles',
            description: 'Nine architectural security principles and 2026 regulatory design.',
            to: ROUTES.security,
          },
          {
            label: 'Admin Console (Demo)',
            description: 'Internal management shell and interactive ng-window-v1 workbench.',
            to: ROUTES.admin,
          },
        ],
      },
      {
        id: 'company',
        label: 'Company',
        to: ROUTES.about,
        items: [
          {
            label: 'About Noosforge & NoosGuard',
            description: 'Parent laboratory structure and Human Centered. AI Powered philosophy.',
            to: ROUTES.about,
          },
          {
            label: 'NoosGuard Ecosystem',
            description: 'Partner architecture and Amazoo Sandbox Reference merchant.',
            to: ROUTES.ecosystem,
          },
          {
            label: 'Contact',
            description: 'Architecture consultation and enterprise pilot discussions.',
            to: ROUTES.contact,
          },
        ],
      },
    ],
    talkToTeam: 'Talk to Our Team',
    deployCta: 'Create account',
    explorePlatform: 'Explore the Platform',
    adminConsole: 'Sign in',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
  },
  footer: {
    description:
      'Trust infrastructure platform developed under Noosforge — connecting cryptographic device identity, transaction security, and explainable risk operations.',
    columns: {
      platform: 'Platform',
      products: 'Products',
      solutions: 'Solutions & Resources',
      company: 'Noosforge',
    },
    links: {
      platformOverview: 'Platform Overview',
      enterpriseDeployment: 'Enterprise Deployment',
      architecture: 'Technical Architecture',
      securityPrinciples: 'Security & Trust Principles',
      solutionsHub: 'Industry Solutions',
      ecosystem: 'Ecosystem & Amazoo (Sandbox)',
      aboutNoosforge: 'About Noosforge',
      contactTeam: 'Contact Our Team',
      adminConsole: 'Admin Console (Demo)',
      privacy: 'Privacy Policy',
      terms: 'Terms of Service',
      status: 'System status',
    },
    copyright: '© 2026 Noosforge. NoosGuard — Human Centered. AI Powered.',
    boundaryDisclaimer:
      'NoosGuard is a complementary security and risk-intelligence layer — not a bank, payment gateway, or card network. Synthetic model metrics are explicitly scoped.',
  },
  errors: {
    boundaryTitle: 'Unexpected rendering error',
    boundaryDescription:
      'A local rendering error occurred in this view. No sensitive data was transmitted.',
    reloadPage: 'Reload page',
    notFoundCode: '404 · ROUTE NOT FOUND',
    notFoundTitle: 'The requested page does not exist in NoosGuard',
    notFoundDescription:
      'The URL may have moved or is not part of this milestone. Return to the homepage or browse the product ecosystem.',
    backHome: 'Back to Home',
  },
};
