import type { LocaleMessages } from '../../../types/i18n';
import { adminEn } from './admin';
import { commonEn } from './common';
import { consoleEn } from './console';
import { noosidEn } from './noosid';
import { platformEn } from './platform';
import { siteEn } from './site';
import { enterpriseEn } from './enterprise';
import { homeEn } from './home';
import { pagesEn } from './pages';
import { productsEn } from './products';

export const enMessages: LocaleMessages = {
  common: commonEn,
  home: homeEn,
  enterprise: enterpriseEn,
  products: productsEn,
  pages: pagesEn,
  admin: adminEn,
  console: consoleEn,
  noosid: noosidEn,
  platform: platformEn,
  site: siteEn,
};
