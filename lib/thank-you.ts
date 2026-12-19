/**
 * Service 006 · thank you. A steel plate covered in scattered sand.
 * A thanks, written or said out loud, makes the plate sound, and the sand leaves the places
 * that shake and gathers where the plate is still. Three thanks, three notes, three shapes.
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

/** Where ink falls when `text` is set in the house's type, as points around its centre. */
function inkPoints(text: string, family: string, fontPx: number, maxWidth: number, step: number) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [] as [number, number][];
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
  return points;
}

/* ---------- the plate ---------- */

export interface Plate {
  /** The words written here crumble into sand, left to right, and the sand falls onto the plate. In the air canvas's pixels. */
  pour(text: string, family: string, fontPx: number, centerX: number, centerY: number): void;
  /** The plate sounds the `step`-th note for `seconds`: the sand finds that note's shape. */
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
 * The plate in `canvas`, with the sand on it. `air` is a canvas over the whole room, where words
 * crumble and fall; the cover has none. `cover` plays the three shapes over and over, in silence.
 */
export function plate(canvas: HTMLCanvasElement, air: HTMLCanvasElement | null, cover = false): Plate {
  const ctx = canvas.getContext('2d');
  const actx = air?.getContext('2d') ?? null;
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
    if (air) {
      const a = air.getBoundingClientRect();
      air.width = Math.round(a.width * dpr);
      air.height = Math.round(a.height * dpr);
    }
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

  /** grains thrown through the air: from where the words were to a place on the plate */
  interface Flier {
    x: number;
    y: number;
    tx: number;
    ty: number;
    born: number;
    dur: number;
    lift: number;
  }
  const fliers: Flier[] = [];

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
    ctx.putImageData(image, 0, 0);
  }

  function flyAir(now: number) {
    if (!actx || !air) return;
    actx.clearRect(0, 0, air.width, air.height);
    if (!fliers.length) return;
    const box = canvas.getBoundingClientRect();
    const room = air.getBoundingClientRect();
    const px = box.left - room.left;
    const py = box.top - room.top;
    const s = Math.max(1, dpr * 1.1);
    for (let i = fliers.length - 1; i >= 0; i--) {
      const f = fliers[i];
      const t = (now - f.born) / f.dur;
      if (t < 0) {
        // still a letter, waiting for its turn
        actx.fillStyle = 'rgba(28,27,26,0.9)';
        actx.fillRect(f.x * dpr, f.y * dpr, s, s);
        continue;
      }
      if (t >= 1) {
        // it lands on the plate and becomes part of the sand
        if (count < CAP) {
          gu[count] = clamp((f.tx - px) / size, 0.004, 0.996);
          gv[count] = clamp((f.ty - py) / size, 0.004, 0.996);
          ga[count] = 170 + Math.floor(rnd() * 85);
          gs[count] = rnd() < 0.3 ? 1 : 0;
          count++;
          dirty = true;
        }
        fliers.splice(i, 1);
        continue;
      }
      const e = t * t * (3 - 2 * t);
      const x = f.x + (f.tx - f.x) * e;
      const y = f.y + (f.ty - f.y) * e - Math.sin(Math.PI * t) * f.lift;
      // dark as ink while it is still words, pale as sand once over the plate
      const over = x > px && x < px + size && y > py && y < py + size;
      actx.fillStyle = over ? `rgba(236,230,216,${0.6 + 0.4 * t})` : `rgba(28,27,26,${0.85 - 0.3 * t})`;
      actx.fillRect(x * dpr, y * dpr, s, s);
    }
  }

  // the cover plays the three shapes over and over
  let demoAt = 0;
  let demoStep = -1;
  function demo(now: number) {
    if (now < demoAt) return;
    demoStep = (demoStep + 1) % (THANKS + 1);
    if (demoStep === THANKS) {
      shakeUntil = performance.now() / 1000 + 1.2;
      demoAt = now + 3.2;
    } else {
      mode = MODES[demoStep];
      ringFrom = performance.now() / 1000;
      ringAttack = 0.8;
      ringUntil = ringFrom + 3.6;
      demoAt = now + (demoStep === THANKS - 1 ? 9 : 6.5);
    }
  }

  measure();
  // dense enough to look like sand, never more than a phone can move sixty times a second
  sow(Math.min(cover ? 26_000 : 42_000, Math.round(size * size * (cover ? 0.24 : 0.3))));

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
    const moved = physics(dt);
    if (moved || dirty) {
      draw();
      dirty = false;
    }
    flyAir(t / 1000);
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);

  return {
    pour(text, family, fontPx, centerX, centerY) {
      if (!air) return;
      const room = air.getBoundingClientRect();
      const box = canvas.getBoundingClientRect();
      const px = box.left - room.left;
      const py = box.top - room.top;
      const points = inkPoints(text, family, fontPx, room.width - 48, 1.6);
      const keep = Math.min(1, 2600 / Math.max(1, points.length));
      const width = points.reduce((most, [x]) => Math.max(most, Math.abs(x)), 1) * 2;
      const now = performance.now() / 1000;
      for (const [x, y] of points) {
        if (rnd() > keep) continue;
        fliers.push({
          x: centerX + x,
          y: centerY + y,
          tx: px + (0.03 + rnd() * 0.94) * size,
          ty: py + (0.03 + rnd() * 0.94) * size,
          // the words come apart from the left
          born: now + 0.15 + ((x + width / 2) / width) * 0.55 + rnd() * 0.12,
          dur: 0.8 + rnd() * 0.7,
          lift: 20 + rnd() * 60,
        });
      }
    },
    ring(step, seconds) {
      mode = MODES[step % MODES.length];
      ringFrom = performance.now() / 1000;
      ringAttack = 0.45;
      ringUntil = ringFrom + Math.max(0.6, seconds);
    },
    drive(step, level) {
      mode = MODES[step % MODES.length];
      target = clamp(level);
    },
    scatter() {
      target = 0;
      ringUntil = 0;
      shakeUntil = performance.now() / 1000 + 1.1;
    },
    level() {
      return shakeUntil > performance.now() / 1000 ? 0.7 : amp;
    },
    stop() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      fliers.length = 0;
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
  /** the words crumbling and falling */
  pour(): void;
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
    if (Math.random() < 0.0016) env = 0.4 + Math.random() * 0.6;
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
  sandSource.connect(sandHigh).connect(sandGain).connect(bus);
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
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
      tick.connect(band).connect(g).connect(bus);
      tick.start(now, Math.random() * 2);
      tick.stop(now + 0.05);
    },
    pour() {
      const now = ctx.currentTime;
      const s = ctx.createBufferSource();
      s.buffer = sandBuffer;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 4200;
      band.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.35);
      g.gain.linearRampToValueAtTime(0.18, now + 1.0);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
      s.connect(band).connect(g).connect(bus);
      s.start(now);
      s.stop(now + 1.9);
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
      sandGain.gain.setTargetAtTime(clamp(level) * 0.22, ctx.currentTime, 0.12);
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
      g.gain.linearRampToValueAtTime(0.4, now + 0.08);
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
