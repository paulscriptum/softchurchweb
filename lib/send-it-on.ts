/**
 * Service 007 · send it on. A card with one wish on it, written for one person.
 * The wish is stamped in gold on thick paper; the light on the gold moves as the card is tilted.
 * The words travel inside the link itself: the house keeps nothing.
 */

export const SEND_IT_ON_ID = '007';
export const SEND_IT_ON_META = 'a card · one wish, written for one person, and sent on';
export const SEND_IT_ON_NOTE = 'free. no email asked. the words live only in the link you send: nothing is kept here.';
export const SEND_IT_ON_OG = '/objects/007/og-card.jpg';

/** How the wish begins. It is only a beginning: it can be written over, in any language. */
export const STEM = 'i wish you ';
/** The longest each line can be. */
export const LIMITS = { to: 22, wish: 84, from: 22 } as const;

/** Where the practice comes from, for the one who asks. */
export const SOURCE = { reference: 'numbers 6:24', verse: 'the lord bless thee, and keep thee.' } as const;

/** The card shown before anyone has written one. */
export const SAMPLE: Wish = { to: 'you', wish: 'i wish you slow mornings and people who stay.', from: '' };

export const TABLE = '#2b2723';
export const PAPER = '#f4efe5';
export const INK = '#3c3832';
export const GOLD = '#b88f45';

export interface Wish {
  to: string;
  wish: string;
  from: string;
}

/** One line, no control characters, no more than `most` letters. */
export function tidy(value: string, most: number): string {
  return Array.from(value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' '))
    .slice(0, most)
    .join('');
}

/** The card's words as the tail of a link. */
export function pack(wish: Wish): string {
  const bytes = new TextEncoder().encode(JSON.stringify([wish.to.trim(), wish.wish.trim(), wish.from.trim()]));
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The words back out of a link. Anything that is not a card is nothing. */
export function unpack(tail: string): Wish | null {
  try {
    const clean = tail.replace(/^#/, '').trim();
    if (!clean || clean.length > 1200 || !/^[A-Za-z0-9_-]+$/.test(clean)) return null;
    const binary = atob(clean.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!Array.isArray(parsed) || parsed.length !== 3 || parsed.some((p) => typeof p !== 'string')) return null;
    const [to, wish, from] = parsed as string[];
    const card = { to: tidy(to, LIMITS.to).trim(), wish: tidy(wish, LIMITS.wish).trim(), from: tidy(from, LIMITS.from).trim() };
    return card.wish ? card : null;
  } catch {
    return null;
  }
}

/* ---------- the card ---------- */

export type Field = 'to' | 'wish' | 'from';

export interface Card {
  /** The words on the card. `writing` shows where the next letter goes. */
  set(wish: Wish, writing?: Field | null): void;
  /** Where the light comes from, -1..1 on each side: a tilted phone, a moving hand. */
  light(x: number, y: number): void;
  /** The card as a picture, lying on its table. */
  picture(): Promise<Blob>;
  stop(): void;
}

/** The card is drawn on a sheet of 1000 by 1400: every size below is in those units. */
const W = 1000;
const H = 1400;
const EDGE = 96;
const SMALL = 40;
/** The wish's sizes, largest first. */
const SIZES = [128, 114, 100, 88, 77, 67, 58, 50];
const LEADING = 1.2;
/** The wish may fill this much of the card's height. */
const ROOM = 800;
const MIDDLE = 690;

function wrap(ctx: CanvasRenderingContext2D, text: string, most: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tried = line ? `${line} ${word}` : word;
    if (ctx.measureText(tried).width <= most || !line) line = tried;
    else {
      lines.push(line);
      line = word;
    }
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

/**
 * The card's words as a picture the light can read: red where the gold lies, green where the ink is.
 * `k` is how many pixels one unit of the sheet takes.
 */
function words(ctx: CanvasRenderingContext2D, k: number, family: string, wish: Wish, writing: Field | null, lit: boolean) {
  const font = (px: number) => `400 ${px * k}px ${family}`;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W * k, H * k);
  // red and green are laid over each other without mixing
  ctx.globalCompositeOperation = 'lighter';
  ctx.textBaseline = 'alphabetic';
  const caret = (x: number, baseline: number, size: number) => {
    if (!lit) return;
    ctx.fillRect(x + size * 0.06 * k, (baseline - size * 0.78) * k, Math.max(1, size * 0.045 * k), size * 0.98 * k);
  };

  // ink: who it is for, who it is from, the house
  ctx.fillStyle = '#0f0';
  ctx.font = font(SMALL);
  ctx.textAlign = 'left';
  const to = `for ${wish.to}`;
  ctx.fillText(to, EDGE * k, 120 * k);
  if (writing === 'to') caret(EDGE * k + ctx.measureText(to).width, 120, SMALL);
  ctx.fillText(wish.from, EDGE * k, (H - 104) * k);
  if (writing === 'from') caret(EDGE * k + ctx.measureText(wish.from).width, H - 104, SMALL);
  ctx.textAlign = 'right';
  ctx.fillText('soft\u00b7church', (W - EDGE) * k, (H - 104) * k);

  // gold: the wish, as large as it fits
  ctx.fillStyle = '#f00';
  ctx.textAlign = 'left';
  const most = (W - EDGE * 2) * k;
  let size = SIZES[0];
  let lines: string[] = [''];
  for (const tried of SIZES) {
    size = tried;
    ctx.font = font(size);
    lines = wrap(ctx, wish.wish, most);
    // no more than four lines while a smaller size can still be tried: a wish cut into many short lines reads badly
    if (lines.length <= 4 && lines.length * size * LEADING <= ROOM) break;
  }
  const top = MIDDLE - (lines.length * size * LEADING) / 2 + size * 0.86;
  lines.forEach((line, i) => {
    const baseline = top + i * size * LEADING;
    ctx.fillText(line, EDGE * k, baseline * k);
    if (writing === 'wish' && i === lines.length - 1) caret(EDGE * k + ctx.measureText(line).width, baseline, size);
  });
  ctx.globalCompositeOperation = 'source-over';
}

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uWords;
uniform vec2 uSize;
uniform vec2 uLight;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y) - 0.5;
}

// how deep the foil is pressed into the paper here: the gold, a little softened
float pressed(vec2 uv) {
  vec2 d = 1.4 / uSize;
  float m = texture2D(uWords, uv).r * 0.4;
  m += texture2D(uWords, uv + vec2(d.x, 0.0)).r * 0.15;
  m += texture2D(uWords, uv - vec2(d.x, 0.0)).r * 0.15;
  m += texture2D(uWords, uv + vec2(0.0, d.y)).r * 0.15;
  m += texture2D(uWords, uv - vec2(0.0, d.y)).r * 0.15;
  return m;
}

// the sheet's surface at a point given in the card's own units: fibres, tooth, a slow warp, the stamp
float surface(vec2 q) {
  float tooth = noise(q * 0.8) * 1.1;
  float fibre = noise(q * vec2(0.22, 1.5)) * 1.3 + noise(q * vec2(1.5, 0.22) + 40.0) * 1.3;
  float warp = noise(q * 0.012 + 7.0) * 9.0;
  return (tooth + fibre) * 0.2 + warp * 0.16 - pressed(q / vec2(1000.0, 1400.0)) * 3.2;
}

void main() {
  // the picture of the words has its first row at the top
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 q = uv * vec2(1000.0, 1400.0);
  float e = max(1.0, 1000.0 / uSize.x);
  float h = surface(q);
  float hx = surface(q + vec2(e, 0.0)) - h;
  float hy = surface(q + vec2(0.0, e)) - h;
  vec3 n = normalize(vec3(-hx / e, -hy / e, 1.0));
  vec3 l = normalize(vec3(-0.62 + uLight.x * 0.55, -0.68 + uLight.y * 0.55, 0.42));
  float shade = dot(n, l) / l.z;

  // paper, brighter towards where the light comes from
  float fall = 1.04 - 0.10 * (uv.x * (0.6 + uLight.x * 0.5) + uv.y * (0.4 + uLight.y * 0.5));
  vec3 paper = vec3(0.957, 0.937, 0.898) * (0.82 + 0.18 * shade) * fall;

  // ink
  vec4 t = texture2D(uWords, uv);
  vec3 col = mix(paper, vec3(0.235, 0.22, 0.196), t.g * 0.92);

  // gold foil: dull where no light lies on it, and two bands of light that the tilt moves across the words
  float crink = noise(q * 0.016 + 3.0) * 150.0 + noise(q * 0.07) * 26.0;
  float u = q.x * 0.55 + q.y * 0.83;
  float at = 900.0 + uLight.x * 620.0 + uLight.y * 520.0;
  float band = exp(-pow((u - at + crink) / 150.0, 2.0)) + 0.55 * exp(-pow((u - at - 600.0 + crink * 1.3) / 90.0, 2.0)) + 0.5 * exp(-pow((u - at + 780.0 - crink) / 110.0, 2.0));
  band = min(band, 1.3);
  float grain = 1.0 + (hash(q * 1.7) - 0.5) * 0.14;
  vec3 dull = vec3(0.588, 0.439, 0.188);
  vec3 mid = vec3(0.796, 0.627, 0.306);
  vec3 hot = vec3(1.0, 0.941, 0.769);
  vec3 gold = dull + (mid - dull) * clamp(band * 1.4, 0.0, 1.0) + (hot - mid) * clamp(band - 0.55, 0.0, 1.0) * 1.5;
  col = mix(col, gold * grain, clamp(t.r * 1.15, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
}`;

interface Press {
  canvas: HTMLCanvasElement;
  draw(wish: Wish, writing: Field | null, lit: boolean, lx: number, ly: number): void;
  resize(width: number, height: number): void;
  /** The words must be set again, e.g. in a type that has only now arrived. */
  forget(): void;
  lose(): void;
}

/** The press that prints a card into `canvas`, or nothing where the browser cannot do it. */
function press(canvas: HTMLCanvasElement, family: string): Press | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sheet = document.createElement('canvas');
  const ctx = sheet.getContext('2d');
  if (!ctx) return null;

  const shader = (type: number, source: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERTEX);
  const fs = shader(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, 'aPos');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const uSize = gl.getUniformLocation(program, 'uSize');
  const uLight = gl.getUniformLocation(program, 'uLight');
  gl.uniform1i(gl.getUniformLocation(program, 'uWords'), 0);

  let printed = '';

  return {
    canvas,
    resize(width, height) {
      if (canvas.width === width && canvas.height === height && sheet.width === width && sheet.height === height) return;
      canvas.width = width;
      canvas.height = height;
      sheet.width = width;
      sheet.height = height;
      printed = '';
    },
    draw(wish, writing, lit, lx, ly) {
      const key = `${canvas.width}|${wish.to}|${wish.wish}|${wish.from}|${writing}|${lit}`;
      if (key !== printed) {
        printed = key;
        words(ctx, canvas.width / W, family, wish, writing, lit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uSize, canvas.width, canvas.height);
      gl.uniform2f(uLight, lx, ly);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    forget() {
      printed = '';
    },
    lose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/** A card for a browser that cannot press one: the same words, flat. */
function flat(canvas: HTMLCanvasElement, family: string, wish: Wish, writing: Field | null, lit: boolean) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const mask = document.createElement('canvas');
  mask.width = canvas.width;
  mask.height = canvas.height;
  const m = mask.getContext('2d');
  if (!m) return;
  words(m, canvas.width / W, family, wish, writing, lit);
  const data = m.getImageData(0, 0, mask.width, mask.height);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const gold = d[i] / 255;
    const ink = d[i + 1] / 255;
    d[i] = 244 + (184 - 244) * gold + (60 - 244) * ink;
    d[i + 1] = 239 + (143 - 239) * gold + (56 - 239) * ink;
    d[i + 2] = 229 + (69 - 229) * gold + (50 - 229) * ink;
    d[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
}

/**
 * The card in `canvas`, in the type `family`. The light drifts by itself and leans to wherever
 * `light` points; for those who asked for less motion it only follows the hand.
 */
export function card(canvas: HTMLCanvasElement, family: string): Card {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const printer = press(canvas, family);
  let wish: Wish = SAMPLE;
  let writing: Field | null = null;
  // where the light is asked to be, and where it is
  let wantX = 0;
  let wantY = 0;
  let lx = 0;
  let ly = 0;
  let lit = true;
  let dirty = true;
  let frame = 0;
  let stopped = false;

  function measure() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const width = Math.max(120, Math.round(box.width * dpr));
    const height = Math.round((width * H) / W);
    if (printer) printer.resize(width, height);
    else if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = height;
    }
    dirty = true;
  }

  function tick(t: number) {
    if (stopped) return;
    // a slow drift of its own, so the gold is never dead; the hand or the tilt is laid over it
    const driftX = calm ? 0 : Math.sin(t / 3700) * 0.22;
    const driftY = calm ? 0 : Math.cos(t / 5300) * 0.16;
    const tx = Math.max(-1, Math.min(1, wantX + driftX));
    const ty = Math.max(-1, Math.min(1, wantY + driftY));
    const moved = Math.abs(tx - lx) + Math.abs(ty - ly) > 0.0015;
    lx += (tx - lx) * 0.08;
    ly += (ty - ly) * 0.08;
    const blink = writing ? Math.floor(t / 530) % 2 === 0 || calm : false;
    if (blink !== lit) {
      lit = blink;
      dirty = true;
    }
    if (moved || dirty) {
      if (printer) printer.draw(wish, writing, lit, lx, ly);
      else flat(canvas, family, wish, writing, lit);
      dirty = false;
    }
    frame = requestAnimationFrame(tick);
  }

  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(canvas);
  frame = requestAnimationFrame(tick);
  // the house's type may arrive after the first card is printed
  void document.fonts?.ready.then(() => {
    printer?.forget();
    dirty = true;
  });

  return {
    set(next, field = null) {
      wish = next;
      writing = field;
      dirty = true;
      // letters the house's type does not have come from another face, fetched on first need
      const all = `${next.to}${next.wish}${next.from}`;
      if (/[^\u0000-\u024f\u2000-\u206f]/.test(all)) {
        document.fonts
          ?.load(`400 64px ${family}`, all)
          .then(() => {
            printer?.forget();
            dirty = true;
          })
          .catch(() => undefined);
      }
    },
    light(x, y) {
      wantX = Math.max(-1, Math.min(1, x));
      wantY = Math.max(-1, Math.min(1, y));
    },
    async picture() {
      // the card, pressed once more at full size, laid on its table with its shadow
      const sheet = document.createElement('canvas');
      sheet.width = W;
      sheet.height = H;
      const again = press(sheet, family);
      again?.resize(W, H);
      if (again) again.draw(wish, null, false, 0.05, 0);
      else flat(sheet, family, wish, null, false);
      const out = document.createElement('canvas');
      out.width = 1240;
      out.height = 1700;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      ctx.fillStyle = '#171513';
      ctx.fillRect(0, 0, out.width, out.height);
      const pool = ctx.createRadialGradient(out.width * 0.3, out.height * 0.22, 0, out.width * 0.3, out.height * 0.22, out.height * 0.95);
      pool.addColorStop(0, '#3e3833');
      pool.addColorStop(1, '#171513');
      ctx.fillStyle = pool;
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.save();
      ctx.translate(out.width / 2, out.height / 2 - 10);
      ctx.rotate((-1.2 * Math.PI) / 180);
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 60;
      ctx.shadowOffsetX = 24;
      ctx.shadowOffsetY = 34;
      ctx.drawImage(sheet, -W / 2, -H / 2);
      ctx.restore();
      again?.lose();
      return new Promise<Blob>((resolve, reject) =>
        out.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.93),
      );
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      // the press is left to the browser to clear away: the same canvas may be given a new card
    },
  };
}
