import type { ProductId } from './product';

export type IndustryOption =
  | 'banking'
  | 'fintech'
  | 'ecommerce'
  | 'digital_platform'
  | 'other';

export type DeploymentRequirementOption =
  | 'api_sandbox'
  | 'identity_pilot'
  | 'fraudops_ai'
  | 'architecture_review'
  | 'security_report';

export interface EnterpriseInquiryInput {
  companyName: string;
  businessEmail: string;
  industry: IndustryOption | '';
  role: string;
  transactionVolume: string;
  integrationInterests: ProductId[];
  deploymentRequirements: DeploymentRequirementOption | '';
  message: string;
}

export interface InquirySubmissionReceipt {
  referenceId: string;
  submittedAt: string;
  payload: EnterpriseInquiryInput;
}
