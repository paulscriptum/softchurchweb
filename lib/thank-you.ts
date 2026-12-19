/** Service 006 · thank you. Three thanks, written into a cloud of dust. Each falls apart into it and is gone. */

export const THANK_YOU_ID = '006';
export const THANK_YOU_META = 'a small practice · three thanks, nothing kept';
export const THANK_YOU_NOTE = 'free. no email asked. nothing is kept, here or anywhere.';
export const THANK_YOU_OG = '/objects/006/og.jpg';

/** What the room asks, one at a time. */
export const ASKS = ['one thing you are thankful for today.', 'another.', 'one more. something small.'] as const;
export const THANKS = ASKS.length;

/** Where the practice comes from, for the one who asks. */
export const SOURCE = { reference: '1 thessalonians 5:18', verse: 'in every thing give thanks.' } as const;

/** How long the room waits after a thanks before it asks again. Milliseconds. */
export const SCATTER_MS = 2600;
/** The longest a single thanks can be. */
export const MAX_LENGTH = 140;

/** The room is morning paper; the cloud is ink dust, and every thanks adds gold to it. */
export const PAPER = '#f1ece3';
export const INK = '#191817';
const DUST = '42 38 36';
const GOLD = '196 132 40';

/** Where the cloud sits in its room, as shares of width and height. */
export const CLOUD_AT = { x: 0.5, y: 0.42 } as const;

/** How far the room's cloud reaches from its centre, for a room of this size. */
export const cloudRadius = (width: number, height: number) => Math.min(width * 0.29, height * 0.36, 310);

/** Soft lobes the cloud is made of: offset x, y and spread x, y, in cloud radii. */
const LOBES = [
  [0, 0, 1, 0.5],
  [-0.72, 0.1, 0.6, 0.38],
  [0.72, 0.06, 0.64, 0.4],
  [-0.3, -0.3, 0.5, 0.32],
  [0.36, -0.28, 0.5, 0.3],
] as const;

function gauss(): number {
  let u = 0;
  while (u === 0) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** its place in the cloud, in cloud radii from the centre */
  ux: number;
  uy: number;
  size: number;
  alpha: number;
  gold: boolean;
  phase: number;
  speed: number;
  sway: number;
  /** when it began as a letter; before that it is simply part of the cloud. seconds */
  born: number;
  /** a place in the words the cloud writes at the end */
  tx: number;
  ty: number;
  word: boolean;
}

export interface Cloud {
  /** Turns written words, standing where they were written, into motes that scatter and join the cloud. */
  scatter(text: string, centerX: number, centerY: number, fontPx: number): void;
  /** The whole cloud gathers into words for a while. */
  write(text: string): void;
  /** The words let go and are a cloud again. */
  release(): void;
  /** The cloud parts in the middle, to leave room for writing, or closes again. */
  part(open: boolean): void;
  /** A hand or a finger passing through. `null` when it leaves. */
  touch(x: number | null, y?: number): void;
  stop(): void;
}

function place(m: Mote) {
  const lobe = LOBES[Math.floor(Math.random() * LOBES.length)];
  m.ux = lobe[0] + gauss() * lobe[2] * 0.5;
  m.uy = lobe[1] + gauss() * lobe[3] * 0.5;
}

function mote(gold: boolean): Mote {
  const m: Mote = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    ux: 0,
    uy: 0,
    size: 0.8 + Math.random() * Math.random() * 2,
    alpha: gold ? 0.6 + Math.random() * 0.4 : 0.22 + Math.random() * 0.55,
    gold,
    phase: Math.random() * Math.PI * 2,
    speed: 0.15 + Math.random() * 0.35,
    sway: 5 + Math.random() * 12,
    born: -100,
    tx: 0,
    ty: 0,
    word: false,
  };
  place(m);
  return m;
}

/** Where ink falls when `text` is set in the house's type, as points. */
function inkPoints(text: string, family: string, fontPx: number, width: number, step: number): { points: [number, number][]; height: number } {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { points: [], height: 0 };
  const font = (px: number) => `300 ${px}px ${family}`;
  ctx.font = font(fontPx);
  const wide = ctx.measureText(text).width;
  const px = wide > width ? Math.max(10, (fontPx * width) / wide) : fontPx;
  const height = Math.ceil(px * 1.8);
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = height;
  ctx.font = font(px);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText(text, canvas.width / 2, height / 2);
  const data = ctx.getImageData(0, 0, canvas.width, height).data;
  const points: [number, number][] = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < canvas.width; x += step) {
      // steps may be fractions of a pixel; the picture is read at whole ones
      if (data[(Math.floor(y) * canvas.width + Math.floor(x)) * 4 + 3] > 110) points.push([x - canvas.width / 2, y - height / 2]);
    }
  }
  return { points, height };
}

/**
 * A cloud of dust that lives in a canvas filling its box. `cover` is the quieter cloud on the object's page.
 * Nothing written into it is kept: letters become motes, and motes do not remember what they spelled.
 */
export function cloud(canvas: HTMLCanvasElement, family: string, cover = false): Cloud {
  const ctx = canvas.getContext('2d');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0;
  let H = 0;
  let ratio = 1;
  let R = 100;
  let frame = 0;
  let last = performance.now();
  let hand: [number, number] | null = null;
  /** the cloud grows a little with every thanks */
  let grown = 1;
  /** 0..1 how far the cloud has parted for the one who writes */
  let parted = 0;
  let parting = false;
  const motes: Mote[] = [];

  function fit() {
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return false;
    if (w !== W || h !== H) {
      W = w;
      H = h;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      R = cover ? Math.min(W * 0.3, H * 0.28) : cloudRadius(W, H);
    }
    return true;
  }

  function seed() {
    const count = Math.round(Math.min(6000, Math.max(1800, (W * H) / (cover ? 75 : 170))));
    for (let i = 0; i < count; i++) {
      const m = mote(cover && Math.random() < 0.22);
      m.x = W * CLOUD_AT.x + m.ux * R;
      m.y = H * CLOUD_AT.y + m.uy * R;
      motes.push(m);
    }
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (!ctx || !fit()) return;
    if (!motes.length) seed();
    const dt = Math.min(2.5, (now - last) / 16.667);
    last = now;
    const t = now / 1000;
    const cx = W * CLOUD_AT.x;
    const cy = H * CLOUD_AT.y;
    const breath = (calm ? 1 : 1 + 0.035 * Math.sin(t / 3.2)) * grown;
    parted += ((parting ? 1 : 0) - parted) * Math.min(1, 0.04 * dt);
    const gapX = Math.min(W * 0.46, 350);
    const gapY = 44;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, W, H);

    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = `rgb(${pass ? GOLD : DUST})`;
      for (const m of motes) {
        if (m.gold !== Boolean(pass)) continue;
        {
          // physics once per mote: on the pass that draws it
          const age = t - m.born;
          if (m.word) {
            const jx = calm ? 0 : Math.sin(t * 1.3 + m.phase) * 0.5;
            m.vx = (m.vx + (m.tx + jx - m.x) * 0.02 * dt) * 0.86;
            m.vy = (m.vy + (m.ty - m.y) * 0.02 * dt) * 0.86;
          } else if (age > 0.35) {
            // a fresh letter drifts free first; the cloud takes it in slowly
            const pull = 0.0045 * Math.min(1, Math.max(0, (age - 0.9) / 2.6));
            const sway = calm ? 0 : m.sway;
            const hx = cx + m.ux * R * breath + Math.sin(t * m.speed + m.phase) * sway;
            const hy = cy + m.uy * R * breath + Math.cos(t * m.speed * 0.8 + m.phase) * sway * 0.7;
            m.vx = (m.vx + (hx - m.x) * pull * dt) * (age < 3 ? 0.972 : 0.94);
            m.vy = (m.vy + (hy - m.y) * pull * dt) * (age < 3 ? 0.972 : 0.94);
            if (parted > 0.01 && age > 3) {
              // the middle is kept clear: motes there are eased up or down, out of the way of the words
              const ex = (m.x - cx) / gapX;
              const ey = (m.y - cy) / gapY;
              const inside = 1 - (ex * ex + ey * ey);
              if (inside > 0) m.vy += (ey < 0 ? -1 : 1) * inside * 0.3 * parted * dt;
            }
          }
          if (hand) {
            const dx = m.x - hand[0];
            const dy = m.y - hand[1];
            const d2 = dx * dx + dy * dy;
            if (d2 < 8100 && d2 > 0.01) {
              const d = Math.sqrt(d2);
              const push = ((90 - d) / 90) * 0.5 * dt;
              m.vx += (dx / d) * push;
              m.vy += (dy / d) * push;
            }
          }
          if (age > 0.35) {
            m.x += m.vx * dt;
            m.y += m.vy * dt;
          }
        }
        ctx.globalAlpha = m.alpha;
        ctx.fillRect(m.x, m.y, m.size, m.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  frame = requestAnimationFrame(tick);

  return {
    scatter(text, centerX, centerY, fontPx) {
      const { points } = inkPoints(text, family, fontPx, Math.max(40, W - 32), 1.5);
      const most = 1100;
      const keep = points.length > most ? most / points.length : 1;
      const now = performance.now() / 1000;
      for (const [px, py] of points) {
        if (Math.random() > keep) continue;
        const m = mote(true);
        m.x = centerX + px;
        m.y = centerY + py;
        m.size = 1.1 + Math.random() * 1.2;
        m.alpha = 0.75 + Math.random() * 0.25;
        m.born = now + Math.random() * 0.25;
        if (!calm) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 0.4 + Math.random() * Math.random() * 3.4;
          m.vx = Math.cos(angle) * speed;
          m.vy = Math.sin(angle) * speed - 0.5;
        }
        motes.push(m);
      }
      grown = Math.min(1.3, grown + 0.07);
    },
    write(text) {
      const size = Math.min(W * 0.15, 112);
      const { points } = inkPoints(text, family, size, W - 24, size > 70 ? 2.5 : 2);
      // gold first: the words are written with what was given
      const order = motes.map((m, i) => ({ i, key: (m.gold ? 0 : 1) + Math.random() })).sort((a, b) => a.key - b.key);
      const cx = W * CLOUD_AT.x;
      const cy = H * CLOUD_AT.y;
      const n = Math.min(points.length, order.length);
      const stride = points.length / n;
      for (let k = 0; k < n; k++) {
        const m = motes[order[k].i];
        const [px, py] = points[Math.floor(k * stride)];
        m.tx = cx + px;
        m.ty = cy + py;
        m.word = true;
        m.born = -100;
      }
    },
    release() {
      for (const m of motes) {
        if (!m.word) continue;
        m.word = false;
        if (!calm) {
          m.vx += (Math.random() - 0.5) * 1.6;
          m.vy += (Math.random() - 0.5) * 1.6 - 0.3;
        }
      }
    },
    part(open) {
      parting = open;
    },
    touch(x, y = 0) {
      hand = x === null ? null : [x, y];
    },
    stop() {
      cancelAnimationFrame(frame);
      motes.length = 0;
    },
  };
}

/** One note for each thanks, rising; together they are a chord. */
const NOTES = [261.63, 329.63, 392.0];

function note(ctx: AudioContext, out: AudioNode, base: number, at: number, level = 1) {
  [
    [1, 1, 5.5],
    [2, 0.42, 3.8],
    [3.01, 0.16, 2.4],
    [5.4, 0.06, 1.4],
  ].forEach(([ratio, amp, decay]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = base * ratio;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(amp * level, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + decay + 0.1);
  });
}

/** A soft note as the `index`-th thanks turns into light. */
export function chime(ctx: AudioContext, index: number) {
  const out = ctx.createGain();
  out.gain.value = 0.13;
  out.connect(ctx.destination);
  note(ctx, out, NOTES[index % NOTES.length], ctx.currentTime);
}

/** All three together, slowly, when the room turns to morning. */
export function chord(ctx: AudioContext) {
  const out = ctx.createGain();
  out.gain.value = 0.1;
  out.connect(ctx.destination);
  NOTES.forEach((base, i) => note(ctx, out, base, ctx.currentTime + i * 0.28, 0.8));
  note(ctx, out, NOTES[0] / 2, ctx.currentTime, 0.7);
}
