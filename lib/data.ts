import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { DEFAULT_SETTINGS } from '@/config/site';
import { seedArtifacts } from '@/content/artifacts';
import { manifesto } from '@/content/manifesto';
import { statements } from '@/content/statements';
import { KINDS, type ArtifactRecord, type SiteData } from '@/content/types';
import { MINUTE } from './schedule';
import { readJson, writeJson } from './store';

export const SITE_TAG = 'site';
const SITE_KEY = 'site.json';

/**
 * A saved catalog keeps the keeper's edits. Seed objects that are not in it yet are added:
 * published ones unless their service is already taken, drafts always, so a new object made
 * in code waits in the admin's drafts until the keeper publishes it.
 */
/** Objects released from code after waiting in the drafts. */
const RELEASED = new Set(['004', '005', '006', '007']);

function catalog(stored: ArtifactRecord[] | undefined): ArtifactRecord[] {
  if (!stored?.length) return seedArtifacts;
  // 004, 005, 006 and 007 were kept as drafts first and then released from code: a saved draft must not hold them back.
  stored = stored.filter((artifact) => !(artifact.draft && RELEASED.has(artifact.id)));
  const ids = new Set(stored.map((artifact) => artifact.id));
  const publishedServices = new Set(stored.filter((artifact) => !artifact.draft).map((artifact) => artifact.service));
  const missing = seedArtifacts.filter(
    (artifact) => !ids.has(artifact.id) && (artifact.draft || !publishedServices.has(artifact.service)),
  );
  return [...stored, ...missing];
}

function normalize(data: SiteData | null): SiteData {
  return {
    settings: { ...DEFAULT_SETTINGS, ...data?.settings },
    artifacts: catalog(data?.artifacts).sort(
      (a, b) => a.service - b.service || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind),
    ),
  };
}

/** Uncached read, for the admin. */
export async function readSiteData(): Promise<SiteData> {
  return normalize(await readJson<SiteData>(SITE_KEY));
}

export async function writeSiteData(data: SiteData): Promise<void> {
  await writeJson(SITE_KEY, normalize(data));
}

/** Cached read for the public page. `renderedAt` seeds the clocks before hydration. */
export async function getSiteData(): Promise<SiteData & { renderedAt: number }> {
  'use cache';
  cacheTag(SITE_TAG);
  cacheLife({ stale: 300, revalidate: 300, expire: 86_400 });

  const data = await readSiteData();
  return {
    ...data,
    artifacts: data.artifacts.filter((a) => !a.draft),
    renderedAt: Math.floor(Date.now() / MINUTE) * MINUTE,
  };
}

export async function getStatements(): Promise<string[]> {
  return statements;
}

export async function getManifesto() {
  return manifesto;
}
