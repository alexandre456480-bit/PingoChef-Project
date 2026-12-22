import { SITE_ORIGIN } from './constants/site';

const pages: Readonly<Record<string, { title: string; description: string }>> = {
  '/inicio': {
    title: 'PingoChef | Cardápio digital para restaurantes',
    description: 'Crie, personalize e publique o cardápio digital do seu estabelecimento.',
  },
  '/formulario': {
    title: 'Experimente o PingoChef por 15 dias',
    description: 'Solicite acesso para experimentar o cardápio digital do PingoChef.',
  },
  '/plans': {
    title: 'Planos do PingoChef',
    description: 'Conheça os planos do PingoChef e compare os recursos de cada um.',
  },
  '/ajuda': {
    title: 'Guias de ajuda | PingoChef',
    description: 'Aprenda a configurar, publicar e compartilhar seu cardápio digital.',
  },
  '/terms': { title: 'Termos de Uso | PingoChef', description: 'Consulte os Termos de Uso do PingoChef.' },
  '/privacy': { title: 'Política de Privacidade | PingoChef', description: 'Consulte a Política de Privacidade do PingoChef.' },
};

export function updateInstitutionalMetadata(document: Document, url: string): void {
  const path = url.split(/[?#]/, 1)[0].replace(/\/$/, '');
  const page = pages[path];
  document.head.querySelectorAll('[data-institutional-seo]').forEach(tag => tag.remove());
  if (!page) return;

  const canonicalUrl = SITE_ORIGIN + path;
  const canonical = document.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = canonicalUrl;
  canonical.setAttribute('data-institutional-seo', '');
  document.head.append(canonical);

  for (const [property, content] of Object.entries({
    'og:type': 'website',
    'og:site_name': 'PingoChef',
    'og:title': page.title,
    'og:description': page.description,
    'og:url': canonicalUrl,
    'og:image': `${SITE_ORIGIN}/logo_img.webp`,
  })) {
    const meta = document.createElement('meta');
    meta.setAttribute('property', property);
    meta.setAttribute('content', content);
    meta.setAttribute('data-institutional-seo', '');
    document.head.append(meta);
  }
}
