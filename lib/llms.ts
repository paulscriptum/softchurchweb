import 'server-only';
import { CURATOR_NAME, CURATOR_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/config/site';
import type { ArtifactRecord, SiteData } from '@/content/types';
import { metaLine, objectPath, resolveArtifact } from './artifact';
import { pad3 } from './format';
import { getManifesto, getStatements } from './data';
import { openedObjects, objectLine } from './public-objects';
import { formatDayMonth, serviceOpensAt } from './schedule';

type Site = SiteData & { renderedAt: number };

function dateOf(service: number, site: Site): string {
  const at = serviceOpensAt(service, site.settings);
  return `${formatDayMonth(at, site.settings)} ${new Date(at).getUTCFullYear()}`;
}

const HOW = [
  'every sunday at 3:33 pm berlin, one object opens: a sign, a sound or a small tool.',
  'given objects (offerings) are free to receive for seven days.',
  'kept ones come in editions of 333, 33, 12 or 3. a relic is one of one and leaves by auction.',
  'volume i holds 33 objects. then the doors close. volume ii may open later.',
  'one letter every seventh day for those who leave an address ("become a witness"). nothing else.',
];

function objectEntry(a: ArtifactRecord, site: Site): string {
  const r = resolveArtifact(a, site.renderedAt, site.settings);
  const when = dateOf(a.service, site);
  const line = objectLine(a) ?? a.alt;
  return `- [${pad3(a.service)} · ${a.title}](${SITE_URL}${objectPath(a)}): ${line} (${metaLine(r)}; opened ${when})`;
}

function header(site: Site, opened: ArtifactRecord[]): string[] {
  const next = Math.max(0, ...opened.map((a) => a.service)) + 1;
  const nextLine =
    next <= site.settings.totalServices
      ? `the next service, ${pad3(next)}, opens ${dateOf(next, site)}, 3:33 pm berlin. what it holds stays unsaid until then.`
      : 'volume i is complete.';
  return [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    'soft.church is an independent art project, kept by ' +
      `${CURATOR_NAME} (${CURATOR_URL}). it is not a church and not a religious institution; some references are rooted in personal christian faith. ` +
      'it is a space for creativity, attention and the beauty of creation. the site is written in lowercase on purpose.',
    '',
    '## how it works',
    '',
    ...HOW.map((line) => `- ${line}`),
    `- ${nextLine}`,
  ];
}

/** The short map for language models: what the house is, and every object that has opened. */
export async function llmsText(site: Site): Promise<string> {
  const opened = openedObjects(site.artifacts, site.renderedAt, site.settings);
  return [
    ...header(site, opened),
    '',
    '## objects',
    '',
    ...(opened.length ? opened.map((a) => objectEntry(a, site)) : ['- nothing has opened yet.']),
    '',
    '## the house',
    '',
    `- [home](${SITE_URL}/): the current service, all objects, statement 000`,
    `- [statement 000](${SITE_URL}/#manifesto): the eleven rules of the house`,
    `- [become a witness](${SITE_URL}/#witness): the sunday letter`,
    `- [imprint](${SITE_URL}/imprint)`,
    `- [privacy](${SITE_URL}/privacy)`,
    '',
    '## optional',
    '',
    `- [full text](${SITE_URL}/llms-full.txt): statement 000 and every opened object's own words`,
    `- [instagram](${site.settings.instagram})`,
    `- [archive](${site.settings.archive})`,
    '',
  ].join('\n');
}

/** Everything a reader would find on the site, as plain text. */
export async function llmsFullText(site: Site): Promise<string> {
  const opened = openedObjects(site.artifacts, site.renderedAt, site.settings);
  const [statements, manifesto] = await Promise.all([getStatements(), getManifesto()]);
  const objects = opened.map((a) => {
    const r = resolveArtifact(a, site.renderedAt, site.settings);
    const when = dateOf(a.service, site);
    return [
      `### ${pad3(a.service)} · ${a.title}`,
      '',
      `${SITE_URL}${objectPath(a)}`,
      `${metaLine(r)} · opened ${when}${a.guest ? ` · with ${a.guest}` : ''}`,
      `picture: ${a.alt}`,
      '',
      a.description?.trim() ?? '',
      '',
    ].join('\n');
  });
  const theses = manifesto.theses.map((t) =>
    [`${pad3(t.number)}. ${t.title}`, t.body, t.reference ? `(${t.reference}${t.verse ? `: "${t.verse}"` : ''})` : '']
      .filter(Boolean)
      .join('\n'),
  );
  return [
    ...header(site, opened),
    '',
    '## in a few lines',
    '',
    ...statements.map((s) => `- ${s}`),
    '',
    `## ${manifesto.label}`,
    '',
    manifesto.lead,
    '',
    manifesto.identity,
    '',
    theses.join('\n\n'),
    '',
    manifesto.referencesNote,
    '',
    '## objects',
    '',
    ...(objects.length ? objects : ['nothing has opened yet.', '']),
  ].join('\n');
}
