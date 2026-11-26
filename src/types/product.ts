export type ProductId = 'noosid' | 'noosai' | 'api' | 'noosshield' | 'noospulse';

export type ProductStatus = 'AVAILABLE' | 'IN_DEVELOPMENT' | 'ROADMAP';

export interface BilingualText {
  vi: string;
  en: string;
}

export interface ProductCapability {
  id: string;
  title: BilingualText;
  detail: BilingualText;
  status: ProductStatus;
}

export interface ProductSpec {
  id: ProductId;
  slug: ProductId;
  name: string;
  tagline: BilingualText;
  shortDescription: BilingualText;
  fullDescription: BilingualText;
  status: ProductStatus;
  statusNote: BilingualText;
  releaseStage: string;
  intendedAudience: BilingualText[];
  capabilities: ProductCapability[];
  boundaries: BilingualText[];
  route: `/products/${ProductId}`;
}
