/**
 * Service 006 · thank you. A steel plate covered in scattered sand.
 * A thanks is written on the plate itself: the sand gathers into the words. Then the plate sounds,
 * the words come apart, and the sand leaves the places that shake and gathers where the plate is
 * still. Or it is said out loud, and the voice moves the sand. Three thanks, three notes, three shapes.
 * Nothing is kept: no words, no voice.
 */

export const THANK_YOU_ID = '006';
export const THANK_YOU_META = 'a small practice · three thanks, a plate of sand, nothing kept';
export const THANK_YOU_NOTE = 'free. no email asked. nothing is kept or recorded, here or anywhere.';
export const THANK_YOU_OG = '/objects/006/og-plate.jpg';

/** What the room asks, one at a time. */
export const ASKS = ['one thing you are thankful for today.', 'another.', 'one more. something small.'] as const;
export const THANKS = ASKS.length;

/** Where the practice comes from, for the one who asks. */
export const SOURCE = { reference: '1 thessalonians 5:18', verse: 'in every thing give thanks.' } as const;

/** How the sand behaves, for the one who asks. */
export const HOW =
  'a plate that sounds shakes the sand off the parts that move. it comes to rest on the lines that stay still. every note has its own shape.';

/** Every thanks begins the same way: these words lie on the plate in sand, and the rest is written after them. */
export const LEAD = 'i\u2019m grateful for ';
/** What the cover writes, to show how it goes. */
export const EXAMPLES = ['the light this morning', 'a friend who called', 'bread'] as const;

/** The longest a single thanks can be. */
export const MAX_LENGTH = 140;

/** The house's ink on the room's pale ground, and the sand's colour. */
export const INK = '#1c1b1a';
export const PAPER = '#efeae0';
export const GROUND = '#e7e3dc';

/**
 * The plate's shapes, one for each thanks: cos(nπx)·cos(mπy) ± cos(mπx)·cos(nπy) = 0.
 * A loose figure, then an x, then a circle crossed by two lines.
 */
export const MODES: readonly (readonly [number, number, number])[] = [
  [2, 5, 1],
  [2, 4, -1],
  [3, 5, 1],
];
/** The plate's notes, rising: d, a, d. */
export const NOTES = [293.66, 440, 587.33] as const;

/** How long a written thanks rings. Seconds. */
export const RING_S = 3.4;
/** How long the room waits after a written thanks before it asks again. Milliseconds. */
export const SETTLE_MS = 5600;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** The room's overall level. Checked offline against the loudest moment, the three notes at the end. */
const MASTER = 2;

/** Words set on a plate of `side` css pixels: where their ink falls, and where the next letter would go. */
interface Script {
  side: number;
  /** 1 where a letter's ink is, one cell per css pixel */
  mask: Uint8Array;
  /** the ink again, gathered into coarse cells of `cell` pixels, `across` to a row */
  cells: Map<number, number[]>;
  cell: number;
  across: number;
  /** where the next letter would go, and how tall it is: in shares of the side */
  caretU: number;
  caretV: number;
  caretH: number;
}

/** The sizes the words can take, largest first, as shares of the plate's side. */
const TIERS = [0.132, 0.108, 0.088, 0.071, 0.058, 0.047];
const LEADING = 1.24;
const MARGIN = 0.11;

function wrap(ctx: CanvasRenderingContext2D, text: string, most: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tried = line ? `${line} ${word}` : word;
    if (ctx.measureText(tried).width <= most || !line) {
      line = tried;
    } else {
      lines.push(line);
      line = word;
    }
    // a word longer than the plate is wide breaks where it must
    while (ctx.measureText(line).width > most && line.length > 1) {
      let n = line.length - 1;
      while (n > 1 && ctx.measureText(line.slice(0, n)).width > most) n--;
      lines.push(line.slice(0, n));
      line = line.slice(n);
    }
  }
  lines.push(line);
  return lines;
}

let scratch: HTMLCanvasElement | null = null;

/** Sets `text` on the plate in the house's type, as large as it fits, centred. */
function script(text: string, family: string, side: number): Script {
  const S = Math.max(40, Math.round(side));
  scratch ??= document.createElement('canvas');
  const canvas = scratch;
  if (canvas.width !== S || canvas.height !== S) canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const mask = new Uint8Array(S * S);
  const cells = new Map<number, number[]>();
  const empty = { side: S, mask, cells, cell: 8, across: Math.ceil(S / 8), caretU: 0.5, caretV: 0.5 - (TIERS[0] * 0.5), caretH: TIERS[0] };
  if (!ctx) return empty;
  const most = S * (1 - MARGIN * 2);
  let px = S * TIERS[0];
  let lines: string[] = [''];
  for (let i = 0; i < TIERS.length; i++) {
    px = Math.max(9, S * TIERS[i]);
    ctx.font = `500 ${px}px ${family}`;
    lines = wrap(ctx, text, most);
    if (lines.length * px * LEADING <= S * 0.8) break;
  }
  ctx.clearRect(0, 0, S, S);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  const lead = px * LEADING;
  const top = (S - lines.length * lead) / 2;
  let caretX = S / 2;
  let caretY = S / 2;
  lines.forEach((line, i) => {
    const wide = ctx.measureText(line).width;
    const x = (S - wide) / 2;
    const y = top + lead * (i + 0.5);
    ctx.fillText(line, x, y);
    caretX = x + wide + px * 0.08;
    caretY = y;
  });
  const cell = Math.max(4, Math.round(px * 0.4));
  const across = Math.ceil(S / cell);
  if (text.trim()) {
    const data = ctx.getImageData(0, 0, S, S).data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (data[(y * S + x) * 4 + 3] < 110) continue;
        mask[y * S + x] = 1;
        const key = Math.floor(y / cell) * across + Math.floor(x / cell);
        const list = cells.get(key);
        if (list) list.push(y * S + x);
        else cells.set(key, [y * S + x]);
      }
    }
  }
  return { side: S, mask, cells, cell, across, caretU: caretX / S, caretV: (caretY - px * 0.5) / S, caretH: px / S };
}

/* ---------- the plate ---------- */

export interface Plate {
  /**
   * The words being written, set on the plate itself: the sand nearby gathers into the letters.
   * Fewer words, and their sand goes back where it lay. `caret` shows where the next letter goes.
   */
  write(text: string, family: string, caret: boolean): void;
  /** The plate sounds the `step`-th note for `seconds`: the words come apart and the sand finds that note's shape. */
  ring(step: number, seconds: number): void;
  /** A voice is making the plate sound right now, `level` 0..1, towards the `step`-th shape. */
  drive(step: number, level: number): void;
  /** Everything is shaken loose again. */
  scatter(): void;
  /** How strongly the plate is sounding now, 0..1: for the sand's own sound. */
  level(): number;
  stop(): void;
}

const LUT = 2048;
/** cos(kπx) and its slope over 0..1, for the plate's numbers. */
function table(k: number) {
  const c = new Float32Array(LUT + 1);
  const s = new Float32Array(LUT + 1);
  for (let i = 0; i <= LUT; i++) {
    const x = (i / LUT) * k * Math.PI;
    c[i] = Math.cos(x);
    s[i] = -k * Math.PI * Math.sin(x);
  }
  return { c, s };
}
const tables = new Map<number, ReturnType<typeof table>>();
const cosk = (k: number) => {
  let t = tables.get(k);
  if (!t) tables.set(k, (t = table(k)));
  return t;
};

/** The plate itself, drawn once: dark turned steel with a soft sheen and a bevel. */
function steel(w: number, h: number, dpr: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  const lo = [15, 14, 14];
  const hi = [72, 70, 66];
  const cx = w / 2;
  const cy = h / 2;
  const bevel = Math.max(2, Math.round(2.2 * dpr));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const r = Math.hypot(x - cx, y - cy) / dpr;
      const ring = Math.sin(r * 1.7 + Math.sin(r * 0.031) * 4) * 0.5 + Math.sin(r * 0.37) * 0.5;
      const sheen = Math.exp(-(((u - 0.22) / 0.7) ** 2) - ((v - 0.12) / 0.7) ** 2);
      let k = 0.4 + ring * 0.028 + sheen * 0.3;
      const e = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (e < bevel) k *= x < bevel || y < bevel ? 1.9 : 0.55;
      const i = (y * w + x) * 4;
      const grain = (Math.random() - 0.5) * 5;
      for (let j = 0; j < 3; j++) data[i + j] = lo[j] + (hi[j] - lo[j]) * k + grain;
      data[i + 3] = 255;
    }
  }
  return data;
}

/**
 * The plate in `canvas`, with the sand on it. `cover` writes three thanks in `family` and plays their shapes, over and over, in silence.
 */
export function plate(canvas: HTMLCanvasElement, cover = false, family = 'system-ui, sans-serif'): Plate {
  const ctx = canvas.getContext('2d');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seed = (Math.random() * 2 ** 31) | 0 || 1;
  const rnd = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) % 1_000_000) / 1_000_000;
  };

  let dpr = 1;
  let w = 0;
  let h = 0;
  let base: Uint8ClampedArray = new Uint8ClampedArray(0);
  let image: ImageData | null = null;
  let size = 1; // css px of the plate's side

  // the sand, in shares of the plate's side
  const CAP = 70_000;
  const gu = new Float32Array(CAP);
  const gv = new Float32Array(CAP);
  const ga = new Uint8Array(CAP); // how bright each grain is
  const gs = new Uint8Array(CAP); // a few grains are bigger
  // a grain that is part of a letter: where it is going, and where it lay before
  const held = new Uint8Array(CAP); // 0 free, 1 in a letter, 2 on its way back
  const tu = new Float32Array(CAP);
  const tv = new Float32Array(CAP);
  const hu = new Float32Array(CAP);
  const hv = new Float32Array(CAP);
  let anyHeld = false;
  let flow = 0; // how much sand is on its way to or from the letters, 0..1
  let caretOn = false;
  let caretU = 0.5;
  let caretV = 0.5;
  let caretH = 0.1;
  let blink = false;
  let words = '';
  let wordsFamily = '';
  let count = 0;

  function sow(n: number) {
    for (let i = 0; i < n && count < CAP; i++, count++) {
      gu[count] = 0.004 + rnd() * 0.992;
      gv[count] = 0.004 + rnd() * 0.992;
      ga[count] = 140 + Math.floor(rnd() * 115);
      gs[count] = rnd() < 0.22 ? 1 : 0;
    }
  }

  function measure() {
    const box = canvas.getBoundingClientRect();
    const side = Math.max(40, Math.round(Math.min(box.width, box.height) || 300));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const nw = Math.round(side * dpr);
    if (nw === w && side === size) return;
    size = side;
    w = h = nw;
    canvas.width = w;
    canvas.height = h;
    base = steel(w, h, dpr);
    image = ctx ? ctx.createImageData(w, h) : null;
    dirty = true;
    // the words keep their place on a plate that changed its size
    if (words || caretOn) write(words, wordsFamily, caretOn);
  }

  function write(text: string, family: string, caret: boolean) {
    words = text;
    wordsFamily = family;
    caretOn = caret;
    const set = script(text, family, size);
    caretU = set.caretU;
    caretV = set.caretV;
    caretH = set.caretH;
    dirty = true;
    const { side: S, mask, cells, cell, across } = set;
    const none = cells.size === 0;
    const near: number[][] = [];
    for (let i = 0; i < count; i++) {
      const state = held[i];
      if (none) {
        if (state === 1) {
          held[i] = 2;
          tu[i] = hu[i];
          tv[i] = hv[i];
          anyHeld = true;
        }
        continue;
      }
      // a grain already in a letter that is still there stays in it
      if (state === 1 && mask[Math.min(S - 1, (tv[i] * S) | 0) * S + Math.min(S - 1, (tu[i] * S) | 0)]) continue;
      const cx = Math.floor((gu[i] * S) / cell);
      const cy = Math.floor((gv[i] * S) / cell);
      let total = 0;
      near.length = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = cx + dx;
          if (x < 0 || x >= across) continue;
          const list = cells.get((cy + dy) * across + x);
          if (list) {
            near.push(list);
            total += list.length;
          }
        }
      }
      if (!total) {
        if (state === 1) {
          held[i] = 2;
          tu[i] = hu[i];
          tv[i] = hv[i];
          anyHeld = true;
        }
        continue;
      }
      let pick = Math.floor(rnd() * total);
      let at = 0;
      for (const list of near) {
        if (pick < list.length) {
          at = list[pick];
          break;
        }
        pick -= list.length;
      }
      // sand close to a letter is drawn into it; further off, only some of it: the edge stays ragged
      if (state !== 1) {
        const far = Math.hypot((at % S) - gu[i] * S, Math.floor(at / S) - gv[i] * S) / cell;
        if (far > 0.7 + ((ga[i] - 140) / 115) * 1.3) continue;
      }
      if (state === 0) {
        hu[i] = gu[i];
        hv[i] = gv[i];
      }
      held[i] = 1;
      tu[i] = ((at % S) + rnd()) / S;
      tv[i] = (Math.floor(at / S) + rnd()) / S;
      anyHeld = true;
    }
    if (none) return;

    // every letter gets its share: where the sand nearby was not enough, more comes from further off
    const rows = Math.ceil(S / cell);
    const lack = new Int32Array(across * rows);
    let missing = 0;
    // never more than four grains in ten: the rest of the plate keeps its sand
    let ink = 0;
    for (const list of cells.values()) ink += list.length;
    const share = Math.min(0.8, (count * 0.4) / Math.max(1, ink));
    for (const [key, list] of cells) lack[key] = Math.ceil(list.length * share);
    for (let i = 0; i < count; i++) {
      if (held[i] !== 1) continue;
      const key = Math.min(rows - 1, Math.floor((tv[i] * S) / cell)) * across + Math.min(across - 1, Math.floor((tu[i] * S) / cell));
      lack[key]--;
    }
    for (const key of cells.keys()) if (lack[key] > 0) missing += lack[key];
    const take = (i: number, key: number) => {
      const list = cells.get(key);
      if (!list) return;
      const at = list[Math.floor(rnd() * list.length)];
      if (held[i] === 0) {
        hu[i] = gu[i];
        hv[i] = gv[i];
      }
      held[i] = 1;
      tu[i] = ((at % S) + rnd()) / S;
      tv[i] = (Math.floor(at / S) + rnd()) / S;
      lack[key]--;
      missing--;
    };
    for (let reach = 2; reach <= 6 && missing > 0; reach += 2) {
      for (let i = 0; i < count && missing > 0; i++) {
        if (held[i] === 1) continue;
        const cx = Math.floor((gu[i] * S) / cell);
        const cy = Math.floor((gv[i] * S) / cell);
        // a few tries around the grain, not every cell: enough to find a hungry letter
        for (let n = 0; n < 6; n++) {
          const x = cx + Math.round((rnd() - 0.5) * 2 * reach);
          const y = cy + Math.round((rnd() - 0.5) * 2 * reach);
          if (x < 0 || y < 0 || x >= across || y >= rows) continue;
          const key = y * across + x;
          if (lack[key] > 0) {
            take(i, key);
            break;
          }
        }
      }
    }
    if (missing > 0) {
      const hungry: number[] = [];
      for (const key of cells.keys()) if (lack[key] > 0) hungry.push(key);
      let h = 0;
      const from = Math.floor(rnd() * count);
      for (let n = 0; n < count && hungry.length; n++) {
        const i = (from + n * 7) % count;
        if (held[i] === 1) continue;
        const key = hungry[h % hungry.length];
        take(i, key);
        if (lack[key] <= 0) hungry.splice(h % hungry.length, 1);
        else h++;
      }
    }
  }

  /** The words let go of their sand: it is free to find the note's shape. */
  function release() {
    held.fill(0);
    anyHeld = false;
    words = '';
    caretOn = false;
    dirty = true;
  }

  /** Sand on its way into the letters, or back to where it lay. */
  function seek(dt: number) {
    if (!anyHeld) {
      // down to nothing, not to ever smaller numbers: those are slow to make sound from
      flow = flow < 0.002 ? 0 : flow * 0.9;
      return false;
    }
    const rate = 1 - Math.exp(-dt * 7.5);
    let moving = 0;
    let some = false;
    for (let i = 0; i < count; i++) {
      if (!held[i]) continue;
      some = true;
      const du = tu[i] - gu[i];
      const dv = tv[i] - gv[i];
      const d2 = du * du + dv * dv;
      if (d2 < 1.5e-6) {
        if (held[i] === 2) held[i] = 0;
        continue;
      }
      // it rolls there like sand, not in a straight line
      const loose = Math.min(0.006, Math.sqrt(d2) * 0.35);
      gu[i] += du * rate + (rnd() - 0.5) * loose;
      gv[i] += dv * rate + (rnd() - 0.5) * loose;
      moving++;
    }
    anyHeld = some;
    flow += (Math.min(1, moving / 2500) - flow) * 0.3;
    return moving > 0;
  }

  // the plate's state
  let mode = MODES[0];
  let amp = 0; // how strongly it sounds now
  let target = 0; // what a voice asks for
  let ringFrom = 0;
  let ringUntil = 0;
  let ringAttack = 0.45;
  let shakeUntil = 0;
  let dirty = true;

  function physics(dt: number) {
    const now = performance.now() / 1000;
    // the ring's envelope: a bowed swell, a hold, a long fall
    let ringAmp = 0;
    if (now < ringUntil + 1.4 && ringUntil > 0) {
      const t = now - ringFrom;
      ringAmp = t < ringAttack ? t / ringAttack : now < ringUntil ? 1 : Math.max(0, 1 - (now - ringUntil) / 1.4);
    }
    const want = Math.max(ringAmp, target);
    amp += (want - amp) * Math.min(1, dt * (want > amp ? 10 : 4));
    const shaking = now < shakeUntil;
    if (amp < 0.004 && !shaking) {
      amp = 0;
      return false;
    }
    const [n, m, s] = mode;
    const A = cosk(n);
    const B = cosk(m);
    const k = dt * 60;
    const hop = (shaking ? 0.022 : 0.011 * amp) * k;
    const drift = 0.035 * amp * k;
    for (let i = 0; i < count; i++) {
      if (held[i]) continue;
      let u = gu[i];
      let v = gv[i];
      if (shaking) {
        u += (rnd() - 0.5) * hop;
        v += (rnd() - 0.5) * hop;
      } else {
        const iu = Math.round(u * LUT);
        const iv = Math.round(v * LUT);
        const val = A.c[iu] * B.c[iv] + s * B.c[iu] * A.c[iv];
        const du = A.s[iu] * B.c[iv] + s * B.s[iu] * A.c[iv];
        const dv = A.c[iu] * B.s[iv] + s * B.c[iu] * A.s[iv];
        const gg = du * du + dv * dv + 1e-3;
        // where the plate moves, the grain is thrown; on the still lines it rests
        const jump = hop * (Math.min(1.1, Math.abs(val)) + 0.3);
        u += (rnd() - 0.5) * jump;
        v += (rnd() - 0.5) * jump;
        let step = (drift * val) / gg;
        const most = 0.01 * k;
        const len = Math.abs(step) * Math.sqrt(gg);
        if (len > most) step *= most / len;
        u -= step * du;
        v -= step * dv;
      }
      if (u < 0.003) u = 0.006 - u;
      else if (u > 0.997) u = 1.994 - u;
      if (v < 0.003) v = 0.006 - v;
      else if (v > 0.997) v = 1.994 - v;
      gu[i] = u;
      gv[i] = v;
    }
    return true;
  }

  function draw() {
    if (!ctx || !image) return;
    const d = image.data;
    d.set(base);
    // on a big plate the grains are a little bigger, so the sand stays as dense to the eye
    const g = Math.max(1, Math.round(dpr * Math.max(0.95, size / 400)));
    const span = w - g - 3;
    for (let i = 0; i < count; i++) {
      const x = (gu[i] * span) | 0;
      const y = (gv[i] * span) | 0;
      const a = ga[i] / 255;
      const gz = g + gs[i];
      // its small shadow, then the grain
      const sh = ((y + gz) * w + x + gz) * 4;
      d[sh] *= 0.8;
      d[sh + 1] *= 0.8;
      d[sh + 2] *= 0.8;
      for (let yy = 0; yy < gz; yy++) {
        let p = ((y + yy) * w + x) * 4;
        for (let xx = 0; xx < gz; xx++, p += 4) {
          d[p] += (236 - d[p]) * a;
          d[p + 1] += (230 - d[p + 1]) * a;
          d[p + 2] += (216 - d[p + 2]) * a;
        }
      }
    }
    // where the next letter goes: a short line of sand, coming and going
    if (caretOn && blink) {
      const cw = Math.max(1, Math.round(dpr * 1.6));
      const x0 = Math.min(w - cw - 2, Math.max(2, Math.round(caretU * span)));
      const y0 = Math.max(2, Math.round(caretV * span));
      const y1 = Math.min(h - 2, Math.round((caretV + caretH) * span));
      for (let y = y0; y < y1; y++) {
        let p = (y * w + x0) * 4;
        for (let xx = 0; xx < cw; xx++, p += 4) {
          d[p] += (236 - d[p]) * 0.85;
          d[p + 1] += (230 - d[p + 1]) * 0.85;
          d[p + 2] += (216 - d[p + 2]) * 0.85;
        }
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  // the cover plays the three shapes over and over
  let demoAt = 0;
  let demoStep = -1;
  let demoRing = false;
  function demo(now: number) {
    if (now < demoAt) return;
    if (demoRing) {
      // the words come apart into the note's shape
      demoRing = false;
      release();
      mode = MODES[demoStep];
      ringFrom = performance.now() / 1000;
      ringAttack = 0.8;
      ringUntil = ringFrom + 3.6;
      demoAt = now + (demoStep === THANKS - 1 ? 8.5 : 5.6);
      return;
    }
    demoStep = (demoStep + 1) % (THANKS + 1);
    if (demoStep === THANKS) {
      shakeUntil = performance.now() / 1000 + 1.2;
      demoAt = now + 2.6;
    } else {
      write(LEAD + EXAMPLES[demoStep], family, false);
      demoRing = true;
      demoAt = now + 3.4;
    }
  }

  measure();
  // dense enough to look like sand, never more than a phone can move sixty times a second
  // a small plate has bigger grains for its size, so it gets fewer of them
  const density = (cover ? 0.24 : 0.3) * Math.min(1, Math.max(0.55, size / 480));
  sow(Math.min(cover ? 26_000 : 42_000, Math.round(size * size * density)));

  // a still picture for those who asked for less motion, and for the first frame of the cover
  function settle(step: number) {
    mode = MODES[step];
    for (let i = 0; i < 160; i++) {
      amp = 1;
      ringFrom = 0;
      ringUntil = 0;
      target = 1;
      physics(1 / 60);
    }
    target = 0;
    amp = 0;
  }
  if (cover && calm) settle(THANKS - 1);

  const observer = new ResizeObserver(() => measure());
  observer.observe(canvas);

  let frame = 0;
  let last = performance.now();
  function tick(t: number) {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (cover && !calm) demo(t / 1000);
    const sought = seek(dt);
    const moved = physics(dt);
    const lit = caretOn && !calm ? Math.floor(t / 530) % 2 === 0 : caretOn;
    if (lit !== blink) {
      blink = lit;
      dirty = true;
    }
    if (moved || sought || dirty) {
      draw();
      dirty = false;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);

  return {
    write,
    ring(step, seconds) {
      release();
      mode = MODES[step % MODES.length];
      ringFrom = performance.now() / 1000;
      ringAttack = 0.45;
      ringUntil = ringFrom + Math.max(0.6, seconds);
    },
    drive(step, level) {
      if (level > 0 && anyHeld) release();
      mode = MODES[step % MODES.length];
      target = clamp(level);
    },
    scatter() {
      release();
      target = 0;
      ringUntil = 0;
      shakeUntil = performance.now() / 1000 + 1.1;
    },
    level() {
      return shakeUntil > performance.now() / 1000 ? 0.7 : Math.max(amp, flow * 0.3);
    },
    stop() {
      cancelAnimationFrame(frame);
      observer.disconnect();
    },
  };
}

/* ---------- listening ---------- */

export interface Ear {
  stop(): void;
}

/**
 * Listens for one thanks said out loud. `onLevel` follows the voice, 0..1, while it speaks;
 * `onDone` comes once it has spoken and fallen quiet. Nothing is recorded: the sound is only
 * measured, a moment at a time, and the microphone is let go at once.
 */
export async function listen(
  ctx: AudioContext,
  onLevel: (level: number) => void,
  onDone: () => void,
): Promise<Ear> {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  try {
    if (session) session.type = 'play-and-record';
  } catch {
    // older browsers have no audio session
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const source = ctx.createMediaStreamSource(stream);
  const ear = ctx.createAnalyser();
  ear.fftSize = 1024;
  source.connect(ear);
  const buf = new Float32Array(ear.fftSize);
  const began = performance.now();
  let floor = 0.004;
  let spoke = 0;
  let quiet = 0;
  let last = began;
  let level = 0;
  let done = false;
  let frame = 0;

  function stop() {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    source.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    try {
      if (session) session.type = 'playback';
    } catch {
      // nothing to do
    }
  }

  function tick(t: number) {
    if (done) return;
    const dt = (t - last) / 1000;
    last = t;
    ear.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length);
    const age = (t - began) / 1000;
    // the first moment tells how quiet the room is
    if (age < 0.35) floor = Math.max(floor, rms * 1.2);
    else if (rms < floor) floor = floor * 0.98 + rms * 0.02;
    const speaking = age > 0.35 && rms > Math.max(0.012, floor * 2.6);
    const now = clamp((rms - floor * 1.5) / 0.09);
    level += (now - level) * Math.min(1, dt * (now > level ? 14 : 5));
    onLevel(speaking || level > 0.05 ? level : 0);
    if (speaking) {
      spoke += dt;
      quiet = 0;
    } else if (spoke > 0) quiet += dt;
    if ((spoke > 0.6 && quiet > 1.1) || age > 14) {
      stop();
      onLevel(0);
      onDone();
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return { stop };
}

/* ---------- sound ---------- */

export interface Soundscape {
  /** a grain of sand for each letter */
  key(): void;
  /** the plate's note for the `index`-th thanks, for `seconds` */
  ring(index: number, seconds: number): void;
  /** the plate sounding under a voice, `level` 0..1, on the `index`-th note */
  hum(index: number, level: number): void;
  /** the sand moving, 0..1 */
  sand(level: number): void;
  /** all three notes together */
  finale(): void;
  /** the sand thrown loose */
  shake(): void;
  /** fades and stops */
  end(): void;
}

function impulse(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
  }
  return buffer;
}

function noise(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Sand: white noise broken into tiny clicks, like grains hopping on steel. */
function grains(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let env = 0;
  for (let i = 0; i < length; i++) {
    if (Math.random() < 0.004) env = 0.25 + Math.random() * 0.35;
    env *= 0.985;
    data[i] = (Math.random() * 2 - 1) * (env + 0.04);
  }
  return buffer;
}

/** A bowed steel plate: a clear tone, a slow beat, and the plate's own high, unharmonic partials. */
const PARTIALS: readonly (readonly [number, number])[] = [
  [1, 1],
  [1.0035, 0.55],
  [2.76, 0.16],
  [5.4, 0.05],
  [8.93, 0.018],
];

/**
 * The room's sound, made on the spot: a quiet room, a grain of sand for each letter, the plate's
 * note for each thanks, the hiss of sand moving on steel, and all three notes at the end.
 */
export function soundscape(ctx: AudioContext): Soundscape {
  const start = ctx.currentTime;
  const sources: AudioScheduledSourceNode[] = [];
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, start);
  master.gain.linearRampToValueAtTime(MASTER, start + 1.5);
  master.connect(ctx.destination);

  const verb = ctx.createConvolver();
  verb.buffer = impulse(ctx, 3.6);
  const wet = ctx.createGain();
  wet.gain.value = 0.5;
  verb.connect(wet).connect(master);
  const dry = ctx.createGain();
  dry.gain.value = 0.8;
  dry.connect(master);
  const bus = ctx.createGain();
  bus.connect(dry);
  bus.connect(verb);

  // the room: barely there
  const white = noise(ctx, 3);
  const room = ctx.createBufferSource();
  room.buffer = white;
  room.loop = true;
  const roomBand = ctx.createBiquadFilter();
  roomBand.type = 'lowpass';
  roomBand.frequency.value = 420;
  const roomGain = ctx.createGain();
  roomGain.gain.value = 0.012;
  room.connect(roomBand).connect(roomGain).connect(master);
  room.start();
  sources.push(room);

  // the room's own air: a low d and its fifth, slowly breathing, far under the plate's notes
  const air = ctx.createGain();
  air.gain.setValueAtTime(0, start);
  air.gain.linearRampToValueAtTime(1, start + 6);
  const airLow = ctx.createBiquadFilter();
  airLow.type = 'lowpass';
  airLow.frequency.value = 700;
  air.connect(airLow).connect(bus);
  for (const [freq, level, beat] of [
    [73.42, 0.034, 0.07],
    [110, 0.02, 0.05],
    [146.83, 0.016, 0.11],
    [220, 0.007, 0.09],
    [293.66, 0.004, 0.13],
  ] as const) {
    for (const side of [-1, 1]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      // two voices a hair apart: the tone swells and thins by itself
      o.frequency.value = freq + side * beat;
      const g = ctx.createGain();
      g.gain.value = level;
      o.connect(g).connect(air);
      o.start();
      sources.push(o);
    }
  }

  // the sand on the steel, always running, opened by how much it moves
  const sandBuffer = grains(ctx, 2.5);
  const sandSource = ctx.createBufferSource();
  sandSource.buffer = sandBuffer;
  sandSource.loop = true;
  const sandHigh = ctx.createBiquadFilter();
  sandHigh.type = 'highpass';
  sandHigh.frequency.value = 2400;
  const sandGain = ctx.createGain();
  sandGain.gain.value = 0;
  // soft, like sand heard from across a table, not a crackle in the ear
  const sandSoft = ctx.createBiquadFilter();
  sandSoft.type = 'lowpass';
  sandSoft.frequency.value = 5200;
  sandSource.connect(sandHigh).connect(sandSoft).connect(sandGain).connect(bus);
  sandSource.start();
  sources.push(sandSource);

  /** one note of the plate, held by a voice: oscillators that stay, opened and closed by `gain` */
  const humGain = ctx.createGain();
  humGain.gain.value = 0;
  humGain.connect(bus);
  const humOscs: OscillatorNode[] = [];
  for (const [ratio, a] of PARTIALS) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = NOTES[0] * ratio;
    const g = ctx.createGain();
    g.gain.value = a;
    o.connect(g).connect(humGain);
    o.start();
    humOscs.push(o);
    sources.push(o);
  }

  function note(freq: number, at: number, level: number, attack: number, hold: number, release: number) {
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(level, at + attack);
    out.gain.setValueAtTime(level, at + attack + hold);
    out.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    out.connect(bus);
    const end = at + attack + hold + release + 0.1;
    for (const [ratio, a] of PARTIALS) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * ratio;
      const g = ctx.createGain();
      // the high partials fade first, like real metal
      g.gain.setValueAtTime(a, at);
      if (ratio > 2) g.gain.exponentialRampToValueAtTime(a * 0.05 + 0.0001, at + attack + hold + release * 0.4);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(end);
    }
  }

  let lastKey = 0;
  let sandAt = 0;
  return {
    key() {
      const now = ctx.currentTime;
      if (now - lastKey < 0.04) return;
      lastKey = now;
      const tick = ctx.createBufferSource();
      tick.buffer = white;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 3200 + Math.random() * 2400;
      band.Q.value = 3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.028, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
      tick.connect(band).connect(g).connect(bus);
      tick.start(now, Math.random() * 2);
      tick.stop(now + 0.05);
    },
    ring(index, seconds) {
      const now = ctx.currentTime;
      note(NOTES[index % NOTES.length], now, 0.06, 0.45, Math.max(0.2, seconds - 0.45), 3.2);
    },
    hum(index, level) {
      const now = ctx.currentTime;
      humOscs.forEach((o, i) => o.frequency.setTargetAtTime(NOTES[index % NOTES.length] * PARTIALS[i][0], now, 0.05));
      humGain.gain.setTargetAtTime(clamp(level) * 0.05, now, 0.08);
    },
    sand(level) {
      const now = ctx.currentTime;
      const want = level < 0.004 ? 0 : clamp(level) * 0.06;
      // nothing new to say: no new event, so they do not pile up over the minutes
      if (want === sandAt) return;
      sandAt = want;
      sandGain.gain.cancelScheduledValues(now);
      sandGain.gain.setTargetAtTime(want, now, 0.12);
    },
    finale() {
      const now = ctx.currentTime;
      NOTES.forEach((f, i) => note(f, now + i * 0.35, 0.035, 1.6, 3, 7));
    },
    shake() {
      const now = ctx.currentTime;
      const s = ctx.createBufferSource();
      s.buffer = sandBuffer;
      const high = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
      s.connect(high).connect(g).connect(bus);
      s.start(now);
      s.stop(now + 1.4);
    },
    end() {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 1);
      for (const s of sources) {
        try {
          s.stop(now + 1.2);
        } catch {
          // already stopped
        }
      }
      window.setTimeout(() => master.disconnect(), 1400);
    },
  };
}
