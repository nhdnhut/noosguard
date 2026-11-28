import type { LocaleMessages } from '../../../types/i18n';
import { adminVi } from './admin';
import { commonVi } from './common';
import { consoleVi } from './console';
import { noosidVi } from './noosid';
import { platformVi } from './platform';
import { siteVi } from './site';
import { enterpriseVi } from './enterprise';
import { homeVi } from './home';
import { pagesVi } from './pages';
import { productsVi } from './products';

export const viMessages: LocaleMessages = {
  common: commonVi,
  home: homeVi,
  enterprise: enterpriseVi,
  products: productsVi,
  pages: pagesVi,
  admin: adminVi,
  console: consoleVi,
  noosid: noosidVi,
  platform: platformVi,
  site: siteVi,
};
