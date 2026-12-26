import type { ArtifactRecord, Settings } from '@/content/types';
import { resolveArtifact } from './artifact';
import { BE_STILL_ID, BE_STILL_OG } from './be-still';
import { FIRST_SNOW_ID, FIRST_SNOW_OG } from './first-snow';
import { QUIET_HOUR_ID, QUIET_HOUR_OG } from './quiet-hour';
import { SMALL_THINGS_ID, SMALL_THINGS_OG } from './small-things';
import { SEND_IT_ON_ID, SEND_IT_ON_OG } from './send-it-on';
import { THANK_YOU_ID, THANK_YOU_OG } from './thank-you';

/**
 * Objects whose service has opened, for search engines and agents. Drafts never reach here
 * (the public catalog drops them), and an object waiting for its sunday stays out until it opens.
 * `now` is the cached render minute, never ahead of the real clock, so nothing shows early.
 */
export function openedObjects(artifacts: ArtifactRecord[], now: number, settings: Settings): ArtifactRecord[] {
  return artifacts.filter((artifact) => !artifact.draft && resolveArtifact(artifact, now, settings).status !== 'upcoming');
}

/** The first paragraph of an object's words: its one line. */
export function objectLine(record: Pick<ArtifactRecord, 'description'>): string | undefined {
  return record.description?.split(/\n\s*\n/)[0].trim() || undefined;
}

/** The wide picture an object is shared with, when it has one of its own. */
export function objectShareImage(record: ArtifactRecord): { url: string; width: number; height: number } | undefined {
  const wide: Record<string, string> = {
    [QUIET_HOUR_ID]: QUIET_HOUR_OG,
    [SMALL_THINGS_ID]: SMALL_THINGS_OG,
    [BE_STILL_ID]: BE_STILL_OG,
    [FIRST_SNOW_ID]: FIRST_SNOW_OG,
    [THANK_YOU_ID]: THANK_YOU_OG,
    [SEND_IT_ON_ID]: SEND_IT_ON_OG,
  };
  if (wide[record.id]) return { url: wide[record.id], width: 1200, height: 630 };
  if (record.image) return { url: record.image, width: 600, height: 1300 };
  return undefined;
}
