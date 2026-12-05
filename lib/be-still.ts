/** Service 004 · be still. A game you win by doing nothing: the light grows while you are still. */

export const BE_STILL_ID = '004';
export const BE_STILL_META = 'a game · you win by doing nothing';
export const BE_STILL_NOTE = 'free. no email asked. nothing leaves your device.';
export const BE_STILL_OG = '/objects/004/og.jpg';

/** Moments that answer the one who stays. Seconds. */
export const BELL_AT = 213; // 3:33
export const MORNING_AT = 2013; // 33:33
export const WHISPERS: { at: number; text: string }[] = [
  { at: 33, text: 'stay.' },
  { at: BELL_AT, text: 'be still.' },
  { at: 1111, text: 'the house is quiet.' },
  { at: MORNING_AT, text: 'morning.' },
];

/** How long after "begin" any movement is forgiven: the hand is still leaving the mouse. */
export const GRACE_MS = 1500;
export const BEST_KEY = 'sc-004-best';

type Rgb = readonly [number, number, number];
const NIGHT: Rgb = [14, 12, 12];
const DUSK: Rgb = [112, 96, 86]; // the warm grey just before morning
const DAWN: Rgb = [237, 230, 218];
const LIGHT: Rgb = [244, 242, 238];
const INK: Rgb = [25, 24, 23];
export const WARM: Rgb = [255, 243, 224];

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as unknown as Rgb;
export const rgb = (c: Rgb, alpha = 1) => (alpha >= 1 ? `rgb(${c.join(' ')})` : `rgb(${c.join(' ')} / ${alpha})`);

export interface Field {
  /** dot diameter, as a share of the shorter side */
  dot: number;
  /** 0..1 how present the dot is */
  presence: number;
  /** glow radius, share of the shorter side, and its strength */
  glow: number;
  glowAlpha: number;
  background: Rgb;
  dotColor: Rgb;
  /** 0..1 how far night has turned to morning */
  dawn: number;
}

/** What the room looks like after `t` seconds of stillness. */
export function field(t: number): Field {
  const presence = smooth(t / 3);
  const grow = 1 - Math.exp(-t / 150);
  const dawn = smooth((t - BELL_AT) / (MORNING_AT - BELL_AT));
  const turn = smooth((dawn - 0.55) / 0.35);
  return {
    dot: 0.05 + 0.11 * grow,
    presence,
    glow: 0.16 + 0.62 * grow,
    glowAlpha: (0.04 + 0.34 * grow) * presence * (1 - dawn * 0.85),
    background: dawn < 0.5 ? mix(NIGHT, DUSK, smooth(dawn / 0.5)) : mix(DUSK, DAWN, smooth((dawn - 0.5) / 0.5)),
    dotColor: mix(LIGHT, INK, turn),
    dawn,
  };
}

/** 4:12, or 1:02:09 for the very still. */
export function duration(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

export function readBest(): number {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function writeBest(seconds: number) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(seconds)));
  } catch {
    // private windows forget
  }
}

/** A soft bell, made on the spot: a few partials that fade. */
export function ring(ctx: AudioContext, gain = 0.18) {
  const now = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.value = gain;
  out.connect(ctx.destination);
  const base = 220;
  [
    [1, 1, 6.5],
    [2.0, 0.5, 4.5],
    [2.76, 0.32, 3.2],
    [5.4, 0.16, 2.2],
    [8.93, 0.08, 1.4],
  ].forEach(([ratio, amp, decay]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = base * ratio;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
    o.connect(g).connect(out);
    o.start(now);
    o.stop(now + decay + 0.1);
  });
}

/** A card to keep or send: the room at the moment you moved, and how long you held. */
export const CARD = { width: 1080, height: 1920 } as const;

export function paintCard(canvas: HTMLCanvasElement, seconds: number, family: string) {
  const { width: W, height: H } = CARD;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const f = field(seconds);
  const short = W;
  ctx.fillStyle = rgb(f.background);
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const cy = H * 0.42;
  const gr = f.glow * short;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, gr);
  glow.addColorStop(0, rgb(WARM, Math.min(0.9, f.glowAlpha * 2.2)));
  glow.addColorStop(1, rgb(WARM, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const r = (f.dot * short) / 2;
  const dot = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.35);
  dot.addColorStop(0, rgb(f.dotColor, 0.95));
  dot.addColorStop(0.62, rgb(f.dotColor, 0.9));
  dot.addColorStop(1, rgb(f.dotColor, 0));
  ctx.fillStyle = dot;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.35, 0, Math.PI * 2);
  ctx.fill();

  const text = f.dawn > 0.5 ? INK : LIGHT;
  ctx.fillStyle = rgb(text);
  ctx.textAlign = 'center';
  ctx.font = `400 30px ${family}`;
  ctx.globalAlpha = 0.6;
  ctx.fillText('i was still for', cx, H * 0.68);
  ctx.globalAlpha = 1;
  ctx.font = `400 120px ${family}`;
  ctx.fillText(duration(seconds), cx, H * 0.68 + 140);
  ctx.globalAlpha = 0.5;
  ctx.font = `400 28px ${family}`;
  ctx.fillText('be still · soft.church/004', cx, H - 150);
  ctx.globalAlpha = 1;
}
