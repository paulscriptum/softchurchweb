import { CURATOR_NAME, CURATOR_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/config/site';
import type { ArtifactRecord, Settings } from '@/content/types';
import { objectPath, serviceLine } from './artifact';
import { pad3 } from './format';
import { objectLine, objectShareImage } from './public-objects';
import { serviceOpensAt } from './schedule';

const ORG_ID = `${SITE_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;
const CURATOR_ID = `${SITE_URL}/#curator`;
const VOLUME_ID = `${SITE_URL}/#volume-i`;

const absolute = (src: string) => (src.startsWith('/') ? `${SITE_URL}${src}` : src);

const curator = { '@type': 'Person', '@id': CURATOR_ID, name: CURATOR_NAME, url: CURATOR_URL };

function volume(settings: Settings) {
  return {
    '@type': 'CreativeWorkSeries',
    '@id': VOLUME_ID,
    name: `${SITE_NAME} · volume i`,
    description: `${settings.totalServices} objects, one every seventh day, sunday 3:33 pm berlin. then the doors close.`,
    url: `${SITE_URL}/#objects`,
    creator: { '@id': ORG_ID },
    startDate: new Date(serviceOpensAt(1, settings)).toISOString().slice(0, 10),
    inLanguage: 'en',
  };
}

function objectUrl(a: Pick<ArtifactRecord, 'service'>) {
  return `${SITE_URL}${objectPath(a)}`;
}

/** The house itself, on the home page: who keeps it, the site, the volume and what has opened in it. */
export function siteLd(settings: Settings, opened: ArtifactRecord[] = []) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': ORG_ID,
        name: SITE_NAME,
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/apple-icon`, width: 180, height: 180 },
        image: `${SITE_URL}/opengraph-image`,
        description: SITE_DESCRIPTION,
        founder: curator,
        sameAs: [settings.instagram, settings.archive].filter(Boolean),
      },
      {
        '@type': 'WebSite',
        '@id': SITE_ID,
        name: SITE_NAME,
        alternateName: 'soft church',
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        inLanguage: 'en',
        publisher: { '@id': ORG_ID },
      },
      {
        '@type': 'WebPage',
        '@id': `${SITE_URL}/#home`,
        url: SITE_URL,
        name: `${SITE_NAME} · a quiet house for given things`,
        description: SITE_DESCRIPTION,
        isPartOf: { '@id': SITE_ID },
        about: { '@id': ORG_ID },
        inLanguage: 'en',
        mainEntity: { '@id': `${SITE_URL}/#objects-list` },
      },
      volume(settings),
      {
        '@type': 'ItemList',
        '@id': `${SITE_URL}/#objects-list`,
        name: 'objects',
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        numberOfItems: opened.length,
        itemListElement: opened.map((a, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: objectUrl(a),
          name: a.title,
        })),
      },
    ],
  };
}

/** One opened object: the work, the page it lives on, and the way back to the house. */
export function creativeWorkLd(a: ArtifactRecord, settings: Settings) {
  const url = objectUrl(a);
  const image = objectShareImage(a);
  const free = a.kind === 'offering';
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': a.type === 'sign' ? 'VisualArtwork' : 'CreativeWork',
        '@id': `${url}#work`,
        name: a.title,
        alternateName: `service ${pad3(a.service)}`,
        url,
        description: objectLine(a) || `${serviceLine(a)} · ${a.alt}`,
        abstract: a.description?.replace(/\s*\n\s*\n\s*/g, ' ') || undefined,
        image: image
          ? { '@type': 'ImageObject', url: absolute(image.url), width: image.width, height: image.height, caption: a.alt }
          : undefined,
        thumbnailUrl: a.image ? absolute(a.image) : undefined,
        datePublished: new Date(serviceOpensAt(a.service, settings)).toISOString(),
        position: a.service,
        genre: a.type,
        creator: a.guest ? { '@type': 'Person', name: a.guest } : { '@id': ORG_ID },
        publisher: { '@id': ORG_ID },
        isPartOf: [{ '@id': VOLUME_ID }, { '@id': SITE_ID }],
        isAccessibleForFree: free,
        ...(a.type === 'sign' && a.edition ? { artEdition: a.edition } : {}),
        mainEntityOfPage: url,
        inLanguage: 'en',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'objects', item: `${SITE_URL}/#objects` },
          { '@type': 'ListItem', position: 3, name: a.title, item: url },
        ],
      },
    ],
  };
}
