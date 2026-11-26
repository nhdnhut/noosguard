import { useEffect } from 'react';
import { BRAND } from '../config/brand';

interface DocumentMetaOptions {
  title: string;
  description: string;
  canonicalPath?: string;
}

export function useDocumentMeta({ title, description, canonicalPath }: DocumentMetaOptions) {
  useEffect(() => {
    document.title = title;

    const ensureMeta = (selector: string, attrs: Record<string, string>, content: string) => {
      let element = document.head.querySelector(selector) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        Object.entries(attrs).forEach(([k, v]) => element?.setAttribute(k, v));
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };

    ensureMeta('meta[name="description"]', { name: 'description' }, description);
    ensureMeta('meta[property="og:title"]', { property: 'og:title' }, title);
    ensureMeta('meta[property="og:description"]', { property: 'og:description' }, description);

    if (canonicalPath) {
      let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      canonical.setAttribute('href', `${BRAND.canonicalBaseUrl}${canonicalPath}`);
    }
  }, [title, description, canonicalPath]);
}
