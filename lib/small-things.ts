/** Service 003 · seven small things. A week drawn from 33 small things, different for everyone. */

export const SMALL_THINGS_ID = '003';
export const SMALL_THINGS_META = '33 small things · seven a week';
export const SMALL_THINGS_NOTE = 'free. no email asked.';
export const SMALL_THINGS_OG = '/objects/003/og.jpg';

export const THINGS = [
  'walk a street you have never walked.',
  'eat one meal with no screen in sight.',
  'write a letter by hand. sending it is optional.',
  'sit by a window for ten minutes. do nothing.',
  'call someone you miss. no reason needed.',
  'at 3:33 pm, look at where the light falls.',
  'go to bed an hour earlier than usual.',
  'listen to one album from start to end, lying down.',
  'watch the sun rise once this week.',
  'cook something you have never cooked.',
  'go for a walk and leave your phone at home.',
  "thank someone who doesn't expect it.",
  'learn the name of one tree near your home.',
  'clear one drawer. only one.',
  'read ten pages of a book you left halfway.',
  'draw something in front of you. badly is fine.',
  'sit alone in a library, a park or a quiet room.',
  'give away one thing you no longer use.',
  'drink your morning coffee slowly, in silence.',
  'write down three things that went well today.',
  'stretch for five minutes before you check your phone.',
  'buy flowers for no reason.',
  'ask someone older about the year they were twenty.',
  'spend one evening with the lights off.',
  'step outside when it rains. stay a minute.',
  "learn one word in a language you don't speak.",
  'send an old photo to the person in it.',
  'let go of one small grudge. you know which.',
  'lie on the floor and look at the ceiling for five minutes.',
  'take the long way home.',
  'make something with your hands: bread, a knot, a paper boat.',
  'find the oldest thing you own and hold it for a while.',
  "say no to one thing you don't want to do.",
] as const;

/** The week starts on the day of service. */
export const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

// one character per thing (33 of them), so a whole week fits in seven characters: ?w=a7k0f3p
const ALPHABET = '0123456789abcdefghijklmnopqrstuvw';

function randomIndex(n: number): number {
  const r = new Uint32Array(1);
  crypto.getRandomValues(r);
  return r[0] % n;
}

/** Seven different things, in a random order. */
export function drawWeek(): number[] {
  const order = THINGS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, DAYS.length);
}

/** Another thing for one day, never one that is already in the week. */
export function swapDay(week: number[], day: number): number[] {
  const free = THINGS.map((_, i) => i).filter((i) => !week.includes(i));
  const next = [...week];
  next[day] = free[randomIndex(free.length)];
  return next;
}

export function weekCode(week: number[]): string {
  return week.map((i) => ALPHABET[i]).join('');
}

export function weekFromCode(code: string | null): number[] | null {
  if (!code || code.length !== DAYS.length) return null;
  const week = [...code].map((c) => ALPHABET.indexOf(c));
  if (week.some((i) => i < 0) || new Set(week).size !== week.length) return null;
  return week;
}

export function codeLabel(code: string): string {
  return `n° ${code}`;
}

export function weekText(week: number[], dates: string[]): string {
  const lines = week.map((thing, i) => `${DAYS[i]} ${dates[i] ?? ''} — ${THINGS[thing]}`.replace('  ', ' '));
  return ['seven small things', '', ...lines, '', `soft.church/003?w=${weekCode(week)}`].join('\n');
}

/** This week in Berlin: the date of each day from sunday, and which one is today. */
export function berlinWeek(now: number, timeZone = 'Europe/Berlin'): { start: string; dates: string[]; today: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(new Date(now));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const today = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  const noon = Date.UTC(Number(get('year')), Number(get('month')) - 1, Number(get('day')), 12);
  const first = noon - today * 86_400_000;
  const dates = DAYS.map((_, i) => {
    const d = new Date(first + i * 86_400_000);
    return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
  return { start: new Date(first).toISOString().slice(0, 10), dates, today };
}

/** What a visitor keeps in this browser for one week: the week itself and the things done. */
export const storeKey = (start: string) => `sc-003-${start}`;

/** Wallpaper for a phone lock screen: the top third stays empty for the clock. */
export const WALLPAPER = { width: 1290, height: 2796 } as const;
const INK = '#191817';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function softDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.shadowColor = INK;
  ctx.shadowBlur = r * 0.9;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paintWallpaper(
  canvas: HTMLCanvasElement,
  week: number[],
  done: boolean[],
  dates: string[],
  today: number,
  family: string,
): void {
  const { width: W, height: H } = WALLPAPER;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');

  // paper, and the week's light passing from left to right
  const day = ctx.createLinearGradient(0, 0, W, H);
  day.addColorStop(0, '#E8E8E7');
  day.addColorStop(0.45, '#F3EEE4');
  day.addColorStop(1, '#E4DBCF');
  ctx.fillStyle = day;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.85, H * 0.08, 0, W * 0.85, H * 0.08, H * 0.7);
  glow.addColorStop(0, 'rgba(255, 249, 236, 0.85)');
  glow.addColorStop(1, 'rgba(255, 249, 236, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const left = 110;
  const maxWidth = W - left * 2;
  ctx.fillStyle = INK;

  let y = Math.round(H * 0.385);
  ctx.font = `400 64px ${family}`;
  ctx.fillText('seven small things.', left, y);
  y += 54;
  ctx.globalAlpha = 0.5;
  ctx.font = `400 30px ${family}`;
  ctx.fillText('a week, drawn for you.', left, y);
  y += 104;

  week.forEach((thing, i) => {
    const isToday = i === today;
    ctx.globalAlpha = isToday ? 0.95 : 0.5;
    ctx.font = `400 30px ${family}`;
    const label = `${DAYS[i]} · ${dates[i] ?? ''}${isToday ? ' · today' : ''}`;
    ctx.fillText(label, left, y);
    if (done[i]) {
      ctx.globalAlpha = 1;
      softDot(ctx, left + ctx.measureText(label).width + 30, y - 10, 9);
    }
    y += 56;
    ctx.globalAlpha = done[i] ? 0.45 : 1;
    ctx.font = `300 44px ${family}`;
    for (const line of wrap(ctx, THINGS[thing], maxWidth)) {
      ctx.fillText(line, left, y);
      y += 56;
    }
    y += 34;
  });

  ctx.globalAlpha = 0.5;
  ctx.font = `400 28px ${family}`;
  const foot = `soft.church · ${codeLabel(weekCode(week))}`;
  ctx.fillText(foot, (W - ctx.measureText(foot).width) / 2, H - 170);
  ctx.globalAlpha = 1;
}
