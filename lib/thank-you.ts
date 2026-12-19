/**
 * Service 006 · thank you. Three thanks, written into a cloud at first light.
 * Each one breaks into sparks, and the cloud takes it in. Nothing is kept.
 */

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
export const SCATTER_MS = 2800;
/** The longest a single thanks can be. */
export const MAX_LENGTH = 140;

/** Words written into the cloud are plum ink on its white. */
export const INK = '#4a3848';
export const CREAM = '#fff8ef';
const INK_RGB = '74, 56, 72';

/** Thanks that drift through the cover's cloud. They belong to no one. */
export const COVER_LINES = ['the light this morning.', 'a friend who called.', 'warm hands.', 'bread.', 'that i woke up.'];

/** Where the cloud sits in its room, as shares of width and height. */
export const CLOUD_AT = { x: 0.5, y: 0.44 } as const;
/** How far the room's cloud reaches from its centre, for a room of this size. */
export const cloudRadius = (width: number, height: number) => Math.min(width * 0.4, height * 0.3, 360);
/** How far the cloud shows above and below its centre, in radii. */
export const CLOUD_TOP = 0.66;
export const CLOUD_BOTTOM = 0.5;

/** How long the written words take to burn into sparks, left to right. Seconds. */
const SWEEP = 0.6;
const MAX_MOTES = 420;
/** The cloud is drawn small and laid over the room softly. */
const LOW = 0.4;

type Rgb = readonly [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgba = (c: Rgb, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

/** The sky from the blue hour to sunrise: top, upper middle, lower middle, horizon. */
const BLUE_HOUR: readonly Rgb[] = [
  [58, 66, 116],
  [118, 112, 160],
  [204, 158, 178],
  [240, 192, 178],
];
const SUNRISE: readonly Rgb[] = [
  [140, 164, 212],
  [212, 188, 212],
  [249, 213, 190],
  [255, 238, 214],
];
const SKY_STOPS = [0, 0.4, 0.78, 1];
/** The cloud's underside takes the sky's colour; its top is lit. */
const SHADE_EARLY: Rgb = [178, 164, 204];
const SHADE_LATE: Rgb = [242, 200, 186];
const LIT_EARLY: Rgb = [251, 249, 255];
const LIT_LATE: Rgb = [255, 246, 230];

function sprite(size: number, stops: [number, string][]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, color] of stops) g.addColorStop(at, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return c;
}

interface Puff {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  /** pushed aside by a hand, springing back */
  dx: number;
  dy: number;
}

/** A cumulus: a flat soft base, billows above it, a crown. In cloud radii. */
function puffs(): Puff[] {
  const list: Puff[] = [];
  const add = (x: number, y: number, r: number) =>
    list.push({ x, y, r, phase: Math.random() * Math.PI * 2, speed: 0.1 + Math.random() * 0.16, dx: 0, dy: 0 });
  for (let i = 0; i < 9; i++) {
    const x = -1.02 + i * 0.255 + (Math.random() - 0.5) * 0.06;
    add(x * 0.94, 0.17 + Math.random() * 0.05, 0.36 - Math.abs(x) * 0.17 + Math.random() * 0.04);
  }
  for (let i = 0; i < 7; i++) {
    const x = -0.78 + i * 0.26 + (Math.random() - 0.5) * 0.06;
    add(x, -0.06 - Math.random() * 0.08, 0.4 - Math.abs(x) * 0.15 + Math.random() * 0.05);
  }
  for (let i = 0; i < 4; i++) add(-0.48 + i * 0.32 + (Math.random() - 0.5) * 0.08, -0.28 - Math.random() * 0.08, 0.32 + Math.random() * 0.05);
  add(-0.1 + Math.random() * 0.2, -0.42, 0.26);
  // small loose billows, so the edge is never a row of balls
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.05 + Math.random() * 0.9);
    add(Math.cos(a) * (0.78 + Math.random() * 0.25), Math.sin(a) * 0.42 - 0.02, 0.13 + Math.random() * 0.1);
  }
  return list;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  size: number;
  phase: number;
  /** 0 seeks the cloud, 1 lives in it, 2 is part of the words, 3 rises away */
  mode: 0 | 1 | 2 | 3;
  /** its place in the cloud, in cloud radii */
  ox: number;
  oy: number;
  /** a place in the words */
  tx: number;
  ty: number;
  /** when it begins to fade, or -1 */
  fade: number;
}

/** A place inside the cloud's bright body. */
function inside(): [number, number] {
  return [(Math.random() - 0.5) * 1.6, -0.36 + Math.random() * 0.46];
}

/** Where ink falls when `text` is set in the house's type, as points around its centre. */
function inkPoints(text: string, family: string, fontPx: number, maxWidth: number, step: number) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { points: [] as [number, number][], width: 0, px: fontPx };
  const font = (px: number) => `300 ${px}px ${family}`;
  ctx.font = font(fontPx);
  const wide = ctx.measureText(text).width;
  const px = wide > maxWidth ? Math.max(10, (fontPx * maxWidth) / wide) : fontPx;
  ctx.font = font(px);
  const width = ctx.measureText(text).width;
  const height = Math.ceil(px * 1.8);
  canvas.width = Math.max(1, Math.ceil(width + 8));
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
      if (data[(Math.floor(y) * canvas.width + Math.floor(x)) * 4 + 3] > 100) points.push([x - canvas.width / 2, y - height / 2]);
    }
  }
  return { points, width, px };
}

export interface Sky {
  /** Words written at this place burn into sparks, left to right, and the sparks drift into the cloud. */
  scatter(text: string, centerX: number, centerY: number, fontPx: number): void;
  /** How many thanks have been given: the sky turns from the blue hour towards sunrise. */
  setStep(step: number): void;
  /** Everything the cloud was given gathers into words of light. */
  finale(text: string): void;
  /** The words let go and rise. */
  release(): void;
  /** A hand or a finger passing through. `null` when it leaves. */
  touch(x: number | null, y?: number): void;
  stop(): void;
}

/**
 * The room's sky and its cloud, in a canvas that fills its box. `cover` is the page's tile:
 * a little later in the morning, with thanks that belong to no one drifting into it.
 * Nothing written is kept: letters become sparks, and sparks do not remember what they spelled.
 */
export function sky(canvas: HTMLCanvasElement, family: string, cover = false): Sky {
  const ctx = canvas.getContext('2d');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const puff = sprite(64, [
    [0, 'rgba(255,255,255,1)'],
    [0.45, 'rgba(255,255,255,0.92)'],
    [0.72, 'rgba(255,255,255,0.45)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  const spark = sprite(32, [
    [0, 'rgba(255,248,226,1)'],
    [0.16, 'rgba(255,224,156,1)'],
    [0.38, 'rgba(232,158,62,0.55)'],
    [1, 'rgba(232,158,62,0)'],
  ]);
  const shade = document.createElement('canvas');
  const lit = document.createElement('canvas');
  const sctx = shade.getContext('2d');
  const lctx = lit.getContext('2d');
  const cloud = puffs();
  const stars = Array.from({ length: 48 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.42,
    s: 0.6 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2,
    speed: 0.6 + Math.random() * 1.6,
  }));
  const sparks: Spark[] = [];

  let W = 0;
  let H = 0;
  let ratio = 1;
  let R = 100;
  let cx = 0;
  let cy = 0;
  let warm = cover ? 0.5 : 0;
  let target = warm;
  /** the gold the cloud holds inside, from what it took in */
  let glow = 0;
  let motes = 0;
  let hand: [number, number] | null = null;
  let ghost: { text: string; x: number; y: number; px: number; width: number; born: number } | null = null;
  let frame = 0;
  let last = performance.now();
  let demoAt = performance.now() / 1000 + 1.2;
  let demoIndex = 0;

  function fit(): boolean {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return false;
    if (w !== W || h !== H) {
      W = w;
      H = h;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      R = cover ? Math.min(W * 0.36, H * 0.26) : cloudRadius(W, H);
      cx = W * CLOUD_AT.x;
      cy = H * (cover ? 0.42 : CLOUD_AT.y);
      for (const layer of [shade, lit]) {
        layer.width = Math.max(1, Math.round(W * LOW));
        layer.height = Math.max(1, Math.round(H * LOW));
      }
    }
    return true;
  }

  function spawn(x: number, y: number, born: number): Spark {
    const [ox, oy] = inside();
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      born,
      size: 0.5 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      mode: 0,
      ox,
      oy,
      tx: 0,
      ty: 0,
      fade: -1,
    };
  }

  function scatter(text: string, x: number, y: number, fontPx: number) {
    const { points, width, px } = inkPoints(text, family, fontPx, Math.max(40, W - 32), fontPx > 20 ? 1.3 : 1.2);
    const most = 1400;
    const keep = points.length > most ? most / points.length : 1;
    const now = performance.now() / 1000;
    ghost = { text, x, y, px, width, born: now };
    for (const [qx, qy] of points) {
      if (Math.random() > keep) continue;
      const u = width ? clamp((qx + width / 2) / width) : 0;
      const s = spawn(x + qx, y + qy, now + u * SWEEP * 0.9 + Math.random() * 0.05);
      if (!calm) {
        s.vx = (Math.random() - 0.5) * 1.4;
        s.vy = -0.3 - Math.random() * 1.5;
      }
      sparks.push(s);
    }
  }

  function drawSky(e: number, t: number) {
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    SKY_STOPS.forEach((at, i) => g.addColorStop(at, rgba(mix(BLUE_HOUR[i], SUNRISE[i], e))));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // the sun is still below the edge; its light comes first
    const reach = Math.max(W, H) * 0.8;
    const sun = ctx.createRadialGradient(W / 2, H * 1.08, 0, W / 2, H * 1.08, reach);
    sun.addColorStop(0, `rgba(255,232,192,${0.18 + 0.5 * e})`);
    sun.addColorStop(0.5, `rgba(255,220,186,${0.06 + 0.16 * e})`);
    sun.addColorStop(1, 'rgba(255,220,186,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);
    // the last stars, going out
    const night = clamp(1 - e * 1.5);
    if (night > 0) {
      ctx.fillStyle = '#fff';
      for (const s of stars) {
        ctx.globalAlpha = night * 0.75 * (0.45 + 0.55 * Math.sin(t * s.speed + s.phase) ** 2);
        ctx.fillRect(s.x * W, s.y * H, s.s, s.s);
      }
      ctx.globalAlpha = 1;
    }
  }

  function layer(l: CanvasRenderingContext2D, t: number, lift: number, scale: number, color: string, gold: number) {
    const breath = calm ? 1 : 1 + 0.02 * Math.sin(t / 3.4);
    const drift = calm ? 0 : Math.sin(t * 0.045) * W * 0.012;
    const grow = 1 + glow * 0.06;
    l.setTransform(LOW, 0, 0, LOW, 0, 0);
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, W, H);
    for (const p of cloud) {
      const sx = calm ? 0 : Math.sin(t * p.speed + p.phase) * 0.03 * R;
      const sy = calm ? 0 : Math.cos(t * p.speed * 0.8 + p.phase) * 0.018 * R;
      const r = p.r * R * grow * breath * scale * (calm ? 1 : 1 + 0.035 * Math.sin(t * p.speed * 1.3 + p.phase));
      const x = cx + drift + p.x * R * grow + sx + p.dx;
      const y = cy + p.y * R * grow + sy + p.dy + lift * r;
      l.drawImage(puff, x - r, y - r, 2 * r, 2 * r);
    }
    l.globalCompositeOperation = 'source-in';
    l.fillStyle = color;
    l.fillRect(0, 0, W, H);
    if (gold > 0) {
      // what it took in shows through, warm, from inside
      l.globalCompositeOperation = 'source-atop';
      const g = l.createRadialGradient(cx, cy - 0.06 * R, 0, cx, cy - 0.06 * R, R * 1.05);
      g.addColorStop(0, `rgba(255,214,150,${0.5 * gold})`);
      g.addColorStop(0.6, `rgba(255,224,176,${0.18 * gold})`);
      g.addColorStop(1, 'rgba(255,224,176,0)');
      l.fillStyle = g;
      l.fillRect(0, 0, W, H);
    }
  }

  function drawCloud(e: number, t: number, dt: number) {
    if (!ctx || !sctx || !lctx) return;
    for (const p of cloud) {
      if (hand) {
        const dx = cx + p.x * R + p.dx - hand[0];
        const dy = cy + p.y * R + p.dy - hand[1];
        const d = Math.hypot(dx, dy);
        const reach = p.r * R * 1.5;
        if (d < reach && d > 0.01) {
          const push = ((reach - d) / reach) * 1.1 * dt;
          p.dx += (dx / d) * push;
          p.dy += (dy / d) * push;
        }
      }
      p.dx -= p.dx * Math.min(1, 0.03 * dt);
      p.dy -= p.dy * Math.min(1, 0.03 * dt);
    }
    layer(sctx, t, 0.14, 1.02, rgba(mix(SHADE_EARLY, SHADE_LATE, e)), 0);
    layer(lctx, t, -0.08, 0.9, rgba(mix(LIT_EARLY, LIT_LATE, e)), glow);
    ctx.drawImage(shade, 0, 0, W, H);
    ctx.globalAlpha = 0.97;
    ctx.drawImage(lit, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  function drawWords(text: string, x: number, y: number, px: number, fill: string | CanvasGradient) {
    if (!ctx) return;
    ctx.font = `300 ${px}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  function drawGhost(t: number) {
    if (!ghost || !ctx) return;
    const f = (t - ghost.born) / SWEEP;
    if (f > 1.2) {
      ghost = null;
      return;
    }
    // the words burn away from the left, as the sparks leave them
    const half = ghost.width / 2;
    const g = ctx.createLinearGradient(ghost.x - half, 0, ghost.x + half, 0);
    const a = clamp(f - 0.08);
    const b = clamp(f + 0.04);
    g.addColorStop(0, `rgba(${INK_RGB},0)`);
    g.addColorStop(a, `rgba(${INK_RGB},0)`);
    g.addColorStop(b, `rgba(${INK_RGB},1)`);
    g.addColorStop(1, `rgba(${INK_RGB},1)`);
    drawWords(ghost.text, ghost.x, ghost.y, ghost.px, g);
  }

  function drawSparks(t: number, dt: number) {
    if (!ctx) return;
    let living = 0;
    const drag = 1 - Math.min(0.5, 0.028 * dt);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      const age = t - s.born;
      if (age < 0) continue;
      if (s.mode === 0) {
        if (!calm) {
          s.vx += Math.sin(t * 1.4 + s.phase) * 0.018 * dt;
          s.vy -= 0.01 * dt;
        }
        if (age > 0.9) {
          const pull = 0.0042 * Math.min(1, (age - 0.9) / 2.4);
          s.vx += (cx + s.ox * R - s.x) * pull * dt;
          s.vy += (cy + s.oy * R - s.y) * pull * dt;
        }
        s.vx *= drag;
        s.vy *= drag;
        if (s.fade < 0 && (age > 5.5 || (age > 1.6 && Math.hypot(cx + s.ox * R - s.x, cy + s.oy * R - s.y) < 16))) {
          if (motes < MAX_MOTES && Math.random() < 0.16) s.mode = 1;
          else s.fade = t;
          glow = Math.min(cover ? 0.6 : 1, glow + 0.0011);
        }
      } else if (s.mode === 1) {
        living++;
        const hx = cx + s.ox * R + (calm ? 0 : Math.sin(t * 0.3 + s.phase) * 0.08 * R);
        const hy = cy + s.oy * R + (calm ? 0 : Math.cos(t * 0.24 + s.phase) * 0.05 * R);
        s.vx = (s.vx + (hx - s.x) * 0.004 * dt) * 0.95;
        s.vy = (s.vy + (hy - s.y) * 0.004 * dt) * 0.95;
      } else if (s.mode === 2) {
        const jx = calm ? 0 : Math.sin(t * 1.1 + s.phase) * 0.4;
        s.vx = (s.vx + (s.tx + jx - s.x) * 0.028 * dt) * 0.84;
        s.vy = (s.vy + (s.ty - s.y) * 0.028 * dt) * 0.84;
      } else {
        if (!calm) {
          s.vx += Math.sin(t * 1.2 + s.phase) * 0.012 * dt;
          s.vy -= 0.008 * dt;
        }
        s.vx *= drag;
        s.vy *= drag;
      }
      if (hand && s.mode !== 2) {
        const dx = s.x - hand[0];
        const dy = s.y - hand[1];
        const d2 = dx * dx + dy * dy;
        if (d2 < 6400 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const push = ((80 - d) / 80) * 0.45 * dt;
          s.vx += (dx / d) * push;
          s.vy += (dy / d) * push;
        }
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      let a = Math.min(1, age / 0.18);
      if (s.fade >= 0 && t > s.fade) {
        a *= 1 - (t - s.fade) / 0.8;
        if (a <= 0) {
          sparks[i] = sparks[sparks.length - 1];
          sparks.pop();
          continue;
        }
      }
      const twinkle = 0.7 + 0.3 * Math.sin(t * (s.mode === 1 ? 2.1 : 7) + s.phase);
      a *= s.mode === 1 ? 0.45 * twinkle : s.mode === 2 ? 0.92 + 0.08 * twinkle : twinkle;
      const d = s.mode === 2 ? 9 : s.size * 11;
      ctx.globalAlpha = a;
      ctx.drawImage(spark, s.x - d / 2, s.y - d / 2, d, d);
    }
    ctx.globalAlpha = 1;
    motes = living;
  }

  function demo(t: number) {
    if (t < demoAt) return;
    const text = COVER_LINES[demoIndex % COVER_LINES.length];
    const px = Math.max(15, Math.min(22, W * 0.05));
    const local = t - demoAt;
    if (local < 2.8) {
      drawWords(text, cx, cy, px, `rgba(${INK_RGB},${smooth(local / 1.3) * 0.9})`);
    } else {
      scatter(text, cx, cy, px);
      demoIndex++;
      demoAt = t + 4.8;
    }
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (!ctx || !fit()) return;
    const dt = Math.min(2.5, (now - last) / 16.667);
    last = now;
    const t = now / 1000;
    warm += (target - warm) * Math.min(1, 0.012 * dt);
    const e = smooth(warm);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawSky(e, t);
    drawCloud(e, t, dt);
    drawGhost(t);
    if (cover) demo(t);
    drawSparks(t, dt);
  }

  frame = requestAnimationFrame(tick);

  return {
    scatter,
    setStep(step) {
      if (!cover) target = clamp(step / THANKS) * 0.85;
    },
    finale(text) {
      target = 1;
      const size = Math.min(W * 0.15, 96);
      const { points } = inkPoints(text, family, size, W - 24, size > 70 ? 2.2 : 1.8);
      const pool = sparks.filter((s) => s.mode === 0 || s.mode === 1).sort(() => Math.random() - 0.5);
      const now = performance.now() / 1000;
      const ty = cy - 0.04 * R;
      for (let k = 0; k < points.length; k++) {
        let s = pool[k];
        if (!s) {
          const [ox, oy] = inside();
          s = spawn(cx + ox * R, cy + oy * R, now + Math.random() * 0.9);
          sparks.push(s);
        }
        s.mode = 2;
        s.fade = -1;
        s.tx = cx + points[k][0];
        s.ty = ty + points[k][1];
      }
    },
    release() {
      const now = performance.now() / 1000;
      for (const s of sparks) {
        if (s.mode !== 2) continue;
        if (Math.random() < 0.12) {
          s.mode = 1;
          continue;
        }
        s.mode = 3;
        if (!calm) {
          s.vx = (Math.random() - 0.5) * 0.8;
          s.vy = -0.3 - Math.random() * 1.2;
        }
        s.fade = now + 0.8 + Math.random() * 2.6;
      }
    },
    touch(x, y = 0) {
      hand = x === null ? null : [x, y];
    },
    stop() {
      cancelAnimationFrame(frame);
      sparks.length = 0;
    },
  };
}

/* ---------- sound ---------- */

/** D major pentatonic, high: the sparks. */
const BRIGHT = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51, 1479.98, 1760, 1975.53];
/** One bell for each thanks, rising. */
const BELLS = [293.66, 369.99, 440];

export interface Soundscape {
  /** a tiny glint for each letter */
  key(): void;
  /** the words breaking into sparks */
  scatter(): void;
  /** the bell for the `index`-th thanks */
  bell(index: number): void;
  /** the room's air brightens, 0..1 */
  warmth(p: number): void;
  /** everything together */
  finale(): void;
  /** fades and stops */
  end(): void;
}

function impulse(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.4);
  }
  return buffer;
}

function noise(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // softened white noise: closer to air than to hiss
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.029;
    b1 = 0.985 * b1 + w * 0.032;
    b2 = 0.95 * b2 + w * 0.048;
    data[i] = (b0 + b1 + b2 + w * 0.02) * 2.2;
  }
  return buffer;
}

/**
 * The room's sound, made on the spot: the air of early morning, a slow warm chord under it,
 * glints for letters, a shimmer when words break, a bell for each thanks, and all of it at the end.
 */
export function soundscape(ctx: AudioContext): Soundscape {
  const start = ctx.currentTime;
  const sources: AudioScheduledSourceNode[] = [];
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, start);
  // measured offline: this level peaks near -6 dB at the end chord, the air sits around -30 dB
  master.gain.linearRampToValueAtTime(2.3, start + 3);
  master.connect(ctx.destination);

  const verb = ctx.createConvolver();
  verb.buffer = impulse(ctx, 4);
  const wet = ctx.createGain();
  wet.gain.value = 0.6;
  verb.connect(wet).connect(master);
  const dry = ctx.createGain();
  dry.gain.value = 0.75;
  dry.connect(master);
  const bus = ctx.createGain();
  bus.connect(dry);
  bus.connect(verb);

  // the chord under everything: d, a, d, e, a, slightly apart
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass';
  padFilter.frequency.value = 480;
  padFilter.Q.value = 0.5;
  const padGain = ctx.createGain();
  padGain.gain.value = 0.045;
  padFilter.connect(padGain).connect(bus);
  for (const f of [146.83, 220, 293.66, 329.63, 440]) {
    for (const cents of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = cents;
      const g = ctx.createGain();
      g.gain.value = f > 300 ? 0.12 : 0.2;
      o.connect(g).connect(padFilter);
      o.start();
      sources.push(o);
    }
  }
  const breath = ctx.createOscillator();
  breath.frequency.value = 0.07;
  const breathDepth = ctx.createGain();
  breathDepth.gain.value = 0.014;
  breath.connect(breathDepth).connect(padGain.gain);
  breath.start();
  sources.push(breath);

  // morning air
  const airBuffer = noise(ctx, 4);
  const air = ctx.createBufferSource();
  air.buffer = airBuffer;
  air.loop = true;
  const airBand = ctx.createBiquadFilter();
  airBand.type = 'bandpass';
  airBand.frequency.value = 650;
  airBand.Q.value = 0.5;
  const airGain = ctx.createGain();
  airGain.gain.value = 0.05;
  air.connect(airBand).connect(airGain).connect(master);
  const gust = ctx.createOscillator();
  gust.frequency.value = 0.045;
  const gustDepth = ctx.createGain();
  gustDepth.gain.value = 260;
  gust.connect(gustDepth).connect(airBand.frequency);
  air.start();
  gust.start();
  sources.push(air, gust);

  function ping(freq: number, at: number, level: number, decay: number) {
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(level, at + 0.005);
    out.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    out.connect(bus);
    for (const [ratio, amp] of [
      [1, 1],
      [2.01, 0.22],
    ]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * ratio;
      const g = ctx.createGain();
      g.gain.value = amp;
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + decay + 0.05);
    }
  }

  function tone(freq: number, at: number, level: number, attack: number, hold: number, release: number) {
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(level, at + attack);
    out.gain.setValueAtTime(level, at + attack + hold);
    out.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    out.connect(bus);
    for (const [type, cents] of [
      ['sine', 0],
      ['triangle', 7],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = cents;
      o.connect(out);
      o.start(at);
      o.stop(at + attack + hold + release + 0.1);
    }
  }

  let lastKey = 0;
  return {
    key() {
      const now = ctx.currentTime;
      if (now - lastKey < 0.045) return;
      lastKey = now;
      ping(BRIGHT[5 + Math.floor(Math.random() * 5)], now, 0.014, 0.4);
    },
    scatter() {
      const now = ctx.currentTime;
      for (let i = 0; i < 18; i++) {
        const f = BRIGHT[Math.floor(Math.random() * BRIGHT.length)];
        ping(f, now + i * 0.065 + Math.random() * 0.05, 0.022 * (1 - i / 24), 0.6 + Math.random() * 0.9);
      }
      // a breath of wind carries them off
      const whoosh = ctx.createBufferSource();
      whoosh.buffer = airBuffer;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 1.2;
      band.frequency.setValueAtTime(700, now);
      band.frequency.exponentialRampToValueAtTime(3600, now + 1.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
      whoosh.connect(band).connect(g).connect(bus);
      whoosh.start(now);
      whoosh.stop(now + 1.9);
    },
    bell(index) {
      const now = ctx.currentTime;
      const base = BELLS[index % BELLS.length];
      const out = ctx.createGain();
      out.gain.value = 0.11;
      out.connect(bus);
      for (const [ratio, amp, decay] of [
        [1, 1, 6],
        [2, 0.4, 4],
        [3.01, 0.15, 2.6],
        [5.4, 0.05, 1.5],
      ]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = base * ratio;
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
        o.connect(g).connect(out);
        o.start(now);
        o.stop(now + decay + 0.1);
      }
    },
    warmth(p) {
      padFilter.frequency.setTargetAtTime(480 + clamp(p) * 1400, ctx.currentTime, 2.5);
    },
    finale() {
      const now = ctx.currentTime;
      [146.83, 220, 293.66, 369.99, 440, 587.33].forEach((f, i) => tone(f, now + i * 0.18, f > 400 ? 0.022 : 0.03, 1.8, 3.5, 7));
      for (let i = 0; i < 26; i++) {
        ping(BRIGHT[Math.floor(Math.random() * BRIGHT.length)], now + 0.6 + i * 0.16 + Math.random() * 0.1, 0.014, 1.2);
      }
      padFilter.frequency.setTargetAtTime(2200, now, 3);
    },
    end() {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 1.2);
      for (const s of sources) {
        try {
          s.stop(now + 1.4);
        } catch {
          // already stopped
        }
      }
      window.setTimeout(() => master.disconnect(), 1600);
    },
  };
}
