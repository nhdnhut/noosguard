import type { BilingualText, ProductId, ProductStatus } from './product';

export type RelationshipType =
  | 'Enterprise Customer'
  | 'Merchant'
  | 'Technology Partner'
  | 'Integration Partner'
  | 'Internal Organization';

export interface OrganizationRecord {
  id: string;
  name: string;
  identifier: string;
  type: RelationshipType;
  relationshipStatus: BilingualText;
  integrationStatus: 'Sandbox Connected' | 'Demo Template' | 'Internal Lab' | 'Planned';
  enabledModules: ProductId[];
  createdAt: string;
  isDemo: boolean;
  scopeNote: BilingualText;
}

export interface IntegrationRecord {
  id: string;
  name: string;
  organizationId: string;
  organizationName: string;
  channel: 'REST API' | 'Web SDK' | 'Webhook' | 'Mobile SDK';
  environment: 'Development' | 'Sandbox' | 'Production';
  health: 'Healthy' | 'Simulated' | 'Planned';
  endpointPattern: string;
  authMechanism: string;
  lastHeartbeat: string;
  isDemo: boolean;
  notes: BilingualText;
}

export interface SecurityEventRecord {
  id: string;
  timestamp: string;
  category: 'Device Identity' | 'Signed Decision' | 'Policy Snapshot' | 'Risk Window' | 'Audit Schema';
  organizationName: string;
  summary: BilingualText;
  outcome: 'normal' | 'review' | 'technical' | 'verified';
  referenceCode: string;
  isDemo: boolean;
}

export interface RbacRoleSpec {
  id: string;
  name: string;
  title: BilingualText;
  scope: BilingualText;
  permissions: {
    organizations: 'Full' | 'Read' | 'None';
    policies: 'Approve / Revoke' | 'Propose' | 'Read' | 'None';
    integrations: 'Configure' | 'Read' | 'None';
    aiConsole: 'Evaluate & Tune' | 'Inspect' | 'None';
    auditLogs: 'Export & Verify' | 'Read' | 'None';
    accessControl: 'Manage RBAC' | 'Read' | 'None';
  };
}

export interface ModelSpec {
  id: string;
  version: string;
  status: ProductStatus;
  architecture: BilingualText;
  datasetSummary: BilingualText;
  evaluationNote: BilingualText;
  metrics: {
    testWindows: number;
    incidentGroups: number;
    accuracy: string;
    majorityBaseline: string;
    macroF1: string;
    reviewPrecision: string;
    reviewRecall: string;
    reviewTruePositives: number;
    reviewTotalActual: number;
    reviewMissedTotal: number;
    reviewMissedAsNormal: number;
    reviewMissedAsTechnical: number;
    temperature: string;
  };
}
