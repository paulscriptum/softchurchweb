import { wallClock, zonedToUtc } from './schedule';

export const QUIET_HOUR_ID = '002';
export const QUIET_HOUR_META = 'quiet hour · 33 tracks';
export const QUIET_HOUR_CAPTION = 'the light moves with the afternoon in berlin';
export const QUIET_HOUR_NOTE = 'free. no email asked.';
export const QUIET_HOUR_SPOTIFY = 'https://open.spotify.com/playlist/39IpDJytyNcA5rcuzG4cLI';
export const QUIET_HOUR_EMBED =
  'https://open.spotify.com/embed/playlist/39IpDJytyNcA5rcuzG4cLI?utm_source=generator&theme=0&si=1e6904d56ba84d77';
export const QUIET_HOUR_POSTER = '/objects/002/quiet-hour-site.jpg';
export const QUIET_HOUR_LOOP = '/objects/002/quiet-hour-loop.mp4';
export const QUIET_HOUR_OG = '/objects/002/og.jpg';

export const TRACKS = 33;
const NOON = 12 * 60;
const EVENING = 18 * 60;

export interface BerlinClock {
  hour: number;
  minute: number;
  second: number;
}

/** Wall clock in Europe/Berlin, including the second so the frame can step every 30s. */
export function berlinClock(now: number, timeZone = 'Europe/Berlin'): BerlinClock {
  const wall = wallClock(now, timeZone);
  const minuteStart = zonedToUtc(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, timeZone);
  const second = Math.min(59, Math.max(0, Math.floor((now - minuteStart) / 1000)));
  return { hour: wall.hour, minute: wall.minute, second };
}

/** From noon to six, x moves −6% → +6% and y moves 3% → −3%. Outside that, it holds the end. */
export function afternoonDrift(clock: BerlinClock): { x: number; y: number } {
  const minutes = clock.hour * 60 + clock.minute + clock.second / 60;
  const t = Math.min(1, Math.max(0, (minutes - NOON) / (EVENING - NOON)));
  return { x: -6 + t * 12, y: 3 - t * 6 };
}

/** Which of the 33 dots is lit. One step every 60/33 minutes, in Berlin. */
export function trackIndex(minute: number): number {
  return Math.min(TRACKS - 1, Math.floor(minute / (60 / TRACKS)));
}

export function trackLabel(index: number): string {
  return `${String(index + 1).padStart(2, '0')} / ${TRACKS}`;
}
