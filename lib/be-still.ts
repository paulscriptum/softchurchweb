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
  /** 0..1 how much light has gathered */
  grow: number;
}

/** What the room looks like after `t` seconds of stillness. */
export function field(t: number): Field {
  const presence = smooth(t / 3);
  // a quick first answer, so stillness is felt within seconds; then the long slow growth
  const grow = 0.3 * (1 - Math.exp(-t / 10)) + 0.7 * (1 - Math.exp(-t / 150));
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
    grow,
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

const SILENCE =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
let silentTrack: HTMLAudioElement | null = null;

/**
 * Lets the room be heard on a phone. Called inside the tap that begins:
 * the iPhone's silent switch mutes web sound unless the page plays as media,
 * and some browsers only open the sound after something has actually played.
 */
export function unlockSound(ctx: AudioContext) {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
  } catch {
    // older browsers have no audio session
  }
  try {
    silentTrack ??= Object.assign(new Audio(SILENCE), { loop: true });
    silentTrack.setAttribute('playsinline', '');
    void silentTrack.play().catch(() => undefined);
  } catch {
    // nothing to do
  }
  try {
    const blip = ctx.createBufferSource();
    blip.buffer = ctx.createBuffer(1, 1, 22050);
    blip.connect(ctx.destination);
    blip.start(0);
  } catch {
    // nothing to do
  }
}

/** The page plays as media only while the room is open. */
export function releaseSound() {
  silentTrack?.pause();
}

export interface Ambience {
  /** follow the light: `t` seconds of stillness, `breath` -1..1 */
  tune(t: number, breath: number): void;
  end(): void;
}

/**
 * The sound of the room, made on the spot: a low chord that breathes with the dot,
 * opens as the light grows, and stops the moment you move.
 */
export function ambience(ctx: AudioContext): Ambience {
  const sources: AudioScheduledSourceNode[] = [];
  const master = ctx.createGain();
  master.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.4;
  // a little room around the sound
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.37;
  const back = ctx.createGain();
  back.gain.value = 0.35;
  filter.connect(master);
  master.connect(ctx.destination);
  master.connect(echo);
  echo.connect(back);
  back.connect(echo);
  back.connect(ctx.destination);

  // an open fifth on a, slightly out of tune with itself so it never stands still
  [
    [55, 0.3],
    [110, 0.4],
    [110.7, 0.3],
    [164.8, 0.3],
    [220.4, 0.3],
    [329.6, 0.3],
    // a phone's small speaker cannot play the low notes; these carry the chord there
    [440.3, 0.32],
    [441.1, 0.18],
    [659.2, 0.2],
    [880.6, 0.1],
  ].forEach(([frequency, amp], i) => {
    const voice = ctx.createOscillator();
    voice.type = 'sine';
    voice.frequency.value = frequency;
    const level = ctx.createGain();
    level.gain.value = amp;
    const sway = ctx.createOscillator();
    sway.frequency.value = 0.031 + 0.017 * i;
    const depth = ctx.createGain();
    depth.gain.value = amp * 0.45;
    sway.connect(depth).connect(level.gain);
    voice.connect(level).connect(filter);
    voice.start();
    sway.start();
    sources.push(voice, sway);
  });

  // air
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const air = ctx.createBufferSource();
  air.buffer = buffer;
  air.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 900;
  band.Q.value = 0.6;
  const airLevel = ctx.createGain();
  airLevel.gain.value = 0.05;
  air.connect(band).connect(airLevel).connect(master);
  air.start();
  sources.push(air);

  let ended = false;
  // a phone speaker is small and usually far from the ear
  const reach = window.matchMedia('(pointer: coarse)').matches ? 1.6 : 1;
  return {
    tune(t, breath) {
      if (ended) return;
      const f = field(t);
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(reach * (0.08 + 0.2 * f.grow) * f.presence * (1 + 0.18 * breath), now, 0.25);
      filter.frequency.setTargetAtTime(900 + 1400 * f.grow + 1400 * f.dawn, now, 0.5);
    },
    end() {
      if (ended) return;
      ended = true;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, 0.06);
      back.gain.setTargetAtTime(0, now, 0.06);
      sources.forEach((source) => source.stop(now + 0.6));
      window.setTimeout(() => {
        master.disconnect();
        back.disconnect();
      }, 800);
    },
  };
}

/** One breath of the light, in seconds. */
export const BREATH = 9;
const TAU = Math.PI * 2;

/** The same small number for the same mote, every frame. */
function grain(i: number, k: number): number {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export interface Scene {
  /** seconds of stillness */
  t: number;
  /** seconds on the wall; moves the breath, the rings and the dust */
  clock: number;
  /** 0..1 the light flinching after a movement */
  startle?: number;
  /** where the dot sits, as a share of the height */
  cy?: number;
  /** for those who asked for less motion: the light grows, nothing drifts */
  calm?: boolean;
}

/** The room: a breathing dot, rays, rings that leave it, and dust that gathers while you are still. */
export function drawRoom(ctx: CanvasRenderingContext2D, W: number, H: number, scene: Scene) {
  const f = field(scene.t);
  const startle = scene.startle ?? 0;
  const clock = scene.calm ? 0 : scene.clock;
  const short = Math.min(W, H);
  const cx = W / 2;
  const cy = H * (scene.cy ?? 0.46);
  const breath = scene.calm ? 0 : Math.sin((clock / BREATH) * TAU);
  const warmth = f.presence * (1 - f.dawn * 0.85);
  const calmDown = 1 - startle;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = rgb(f.background);
  ctx.fillRect(0, 0, W, H);

  const r = ((f.dot * short) / 2) * (1 + 0.04 * breath) * (1 - 0.55 * startle);
  const gr = f.glow * short * (1 + 0.07 * breath) * (1 - 0.3 * startle);
  const ga = Math.min(0.9, f.glowAlpha * 1.5 * (1 + 0.2 * breath) * (1 - 0.8 * startle));

  ctx.globalCompositeOperation = 'lighter';

  // the wide glow
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, gr);
  glow.addColorStop(0, rgb(WARM, ga));
  glow.addColorStop(0.22, rgb(WARM, ga * 0.5));
  glow.addColorStop(0.55, rgb(WARM, ga * 0.14));
  glow.addColorStop(1, rgb(WARM, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // rays, turning very slowly; each one shimmers on its own
  const RAYS = 28;
  const rayAlpha = 0.07 * f.grow * warmth * calmDown;
  if (rayAlpha > 0.002) {
    const turn = clock * 0.012;
    for (let i = 0; i < RAYS; i++) {
      const a = turn + (i / RAYS) * TAU + grain(i, 11) * 0.2;
      const shimmer = 0.6 + 0.4 * Math.sin(clock * (0.12 + 0.2 * grain(i, 12)) + grain(i, 13) * TAU);
      const len = gr * (0.55 + 0.75 * grain(i, 14)) * (0.8 + 0.2 * shimmer);
      const half = 0.012 + 0.03 * grain(i, 15);
      const ray = ctx.createRadialGradient(cx, cy, r, cx, cy, len);
      ray.addColorStop(0, rgb(WARM, rayAlpha * shimmer));
      ray.addColorStop(1, rgb(WARM, 0));
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, len, a - half, a + half);
      ctx.closePath();
      ctx.fill();
    }
  }

  // rings leave the dot, one with every breath
  if (!scene.calm) {
    const RINGS = 3;
    ctx.lineWidth = Math.max(1, short * 0.0013);
    for (let k = 0; k < RINGS; k++) {
      const p = (clock / (BREATH * RINGS) + k / RINGS) % 1;
      const alpha = 0.22 * Math.sin(Math.PI * p) ** 1.5 * (1 - p) * warmth * calmDown * (0.4 + 0.6 * f.grow);
      if (alpha < 0.003) continue;
      ctx.strokeStyle = rgb(WARM, alpha);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.3 + (gr * 1.1 - r) * (1 - (1 - p) ** 2), 0, TAU);
      ctx.stroke();
    }
  }

  // dust in the light: more of it the longer you stay, drifting in toward the dot
  const motes = 16 + 130 * f.grow;
  const reach = Math.hypot(W, H) / 2;
  for (let i = 0; i < motes; i++) {
    const life = 38 + 70 * grain(i, 1);
    const p = (clock / life + grain(i, 2)) % 1;
    const from = short * 0.16 + (reach - short * 0.16) * grain(i, 3);
    const rad = (from + (r * 1.4 - from) * p ** 1.6) * (1 + 1.3 * startle);
    const dir = grain(i, 4) < 0.5 ? -1 : 1;
    const a = grain(i, 5) * TAU + dir * (0.012 + 0.03 * grain(i, 6)) * clock + p * 1.4;
    const twinkle = 0.7 + 0.3 * Math.sin(clock * (0.6 + 1.4 * grain(i, 7)) + grain(i, 8) * TAU);
    const alpha =
      Math.sin(Math.PI * p) * (0.2 + 0.55 * grain(i, 9)) * twinkle * warmth * calmDown * clamp(motes - i);
    if (alpha < 0.004) continue;
    const size = Math.max(0.7, short * 0.0017 * (0.5 + 1.5 * grain(i, 10)));
    ctx.fillStyle = rgb(WARM, alpha);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.94, size, 0, TAU);
    ctx.fill();
  }

  // a close halo, then the dot itself
  const halo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 3.4);
  halo.addColorStop(0, rgb(WARM, 0.34 * warmth * (0.5 + 0.5 * f.grow) * (1 + 0.25 * breath) * (1 - 0.7 * startle)));
  halo.addColorStop(1, rgb(WARM, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 3.4, 0, TAU);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  const body = f.presence * (0.95 - 0.4 * startle);
  const dot = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.35);
  dot.addColorStop(0, rgb(f.dotColor, body));
  dot.addColorStop(0.62, rgb(f.dotColor, body * 0.95));
  dot.addColorStop(1, rgb(f.dotColor, 0));
  ctx.fillStyle = dot;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.35, 0, TAU);
  ctx.fill();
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
  drawRoom(ctx, W, H, { t: seconds, clock: 4, cy: 0.42 });
  const cx = W / 2;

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
