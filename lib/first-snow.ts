/** Service 005 · first snow. A small book of snow paintings, leafed through on the page, and a snowflake to cut. */

export const FIRST_SNOW_ID = '005';
export const FIRST_SNOW_META = 'a small book · nine paintings of snow';
export const FIRST_SNOW_NOTE = 'free. no email asked.';
export const FIRST_SNOW_OG = '/objects/005/og-book.jpg';
export const FIRST_SNOW_PDF = '/objects/005/first-snow-book.pdf';

/** The book is a5, standing upright. Width over height of one page. */
export const PAGE_RATIO = 148 / 210;
/** The cover's own paper, a shade whiter than the pages inside. */
export const COVER_PAPER = '#f7f5f0';

const page = (file: string, alt: string, note = alt) => ({ src: `/objects/005/book/${file}`, alt, note });

/**
 * The pages in order. `alt` is what each page says, for those who cannot see it.
 * `note` is set under the open book in readable type: the print is too small for a phone.
 */
export const PAGES = [
  page('01.jpg', 'cover: white paper, a snow painting by peder mørk mønsted above the name. first snow. soft.church 005', ''),
  page('02.png', 'this week it snowed in berlin.'),
  page('03.jpg', 'peder mørk mønsted, a sunny winter day, 1902', 'peder mørk mønsted · a sunny winter day · 1902'),
  page('04.jpg', 'claude monet, the magpie, 1868–69', 'claude monet · the magpie · 1868–69'),
  page('05.png', 'the first snow is always a little early. and always on time.'),
  page('06.jpg', 'peder mørk mønsted, sunny winter day, norway, 1919', 'peder mørk mønsted · sunny winter day, norway · 1919'),
  page('07.jpg', 'alfred sisley, snow at louveciennes, 1878', 'alfred sisley · snow at louveciennes · 1878'),
  page('08.jpg', 'gustaf fjæstad, snow', 'gustaf fjæstad · snow'),
  page('09.jpg', 'caspar david friedrich, winter landscape, 1811', 'caspar david friedrich · winter landscape · 1811'),
  page('10.png', 'everything gets quieter by one layer.'),
  page('11.jpg', 'peder mørk mønsted, snowy landscape, lillehammer, 1916', 'peder mørk mønsted · snowy landscape, lillehammer · 1916'),
  page('12.jpg', 'utagawa hiroshige, night snow at kambara, c. 1833', 'utagawa hiroshige · night snow at kambara · c. 1833'),
  page('13.jpg', 'harald sohlberg, winter night in the mountains, 1914', 'harald sohlberg · winter night in the mountains · 1914'),
  page('14.png', 'it will not stay. that is not the point.'),
  page(
    '15.png',
    'your own: five steps to fold and cut a paper snowflake from one sheet of a4',
    'your own. fold a corner of an a4 sheet across and cut the strip away. fold the triangle in three around its middle. cut straight across, then cut anything. open slowly.',
  ),
  page(
    '16.png',
    'first snow, soft.church 005, berlin, december 2026. all paintings are in the public domain. 333',
    'all paintings are in the public domain. 333',
  ),
] as const;

export interface Snow {
  /** flakes per 100 000 square pixels */
  density: number;
  /** radius in pixels: far flakes are small, near ones large */
  rMin: number;
  rMax: number;
  /** fall, pixels a second */
  vMin: number;
  vMax: number;
  aMin: number;
  aMax: number;
  /** how much of the dot is solid before it blurs away */
  core: number;
}

/** Far snow, behind the book. */
export const SNOW_FAR: Snow = { density: 7, rMin: 1.5, rMax: 6, vMin: 9, vMax: 34, aMin: 0.18, aMax: 0.7, core: 0.35 };
/** A few flakes close to the eye, in front of it. */
export const SNOW_NEAR: Snow = { density: 0.55, rMin: 14, rMax: 34, vMin: 26, vMax: 52, aMin: 0.05, aMax: 0.13, core: 0.2 };

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  a: number;
  sway: number;
  phase: number;
  speed: number;
}

/**
 * Snow as soft blurred dots, falling in a canvas that fills its box.
 * `calm` draws it once and leaves it still. Returns what stops it.
 */
export function snowfall(canvas: HTMLCanvasElement, snow: Snow, calm: boolean): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const g = sprite.getContext('2d');
  if (g) {
    const dot = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    dot.addColorStop(0, 'rgba(255,255,255,1)');
    dot.addColorStop(snow.core, 'rgba(255,255,255,.55)');
    dot.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = dot;
    g.fillRect(0, 0, 64, 64);
  }

  let W = 0;
  let H = 0;
  let flakes: Flake[] = [];
  let last = 0;
  let frame = 0;
  const between = (a: number, b: number) => a + Math.random() * (b - a);

  const make = (anywhere: boolean): Flake => {
    const depth = Math.random();
    return {
      x: between(0, W),
      y: anywhere ? between(-20, H) : -40,
      r: snow.rMin + depth * (snow.rMax - snow.rMin),
      vy: snow.vMin + depth * (snow.vMax - snow.vMin),
      a: between(snow.aMin, snow.aMax),
      sway: between(8, 30),
      phase: between(0, Math.PI * 2),
      speed: between(0.15, 0.5),
    };
  };

  const draw = (dt: number) => {
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < flakes.length; i++) {
      let f = flakes[i];
      f.y += f.vy * dt;
      f.phase += f.speed * dt;
      if (f.y - f.r > H) f = flakes[i] = make(false);
      ctx.globalAlpha = f.a;
      ctx.drawImage(sprite, f.x + Math.sin(f.phase) * f.sway - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
  };

  const fit = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const want = Math.round((snow.density * W * H) / 100_000);
    while (flakes.length < want) flakes.push(make(true));
    flakes = flakes.slice(0, want);
    if (calm) draw(0);
  };

  const tick = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    draw(dt);
    frame = requestAnimationFrame(tick);
  };
  const onVisibility = () => {
    cancelAnimationFrame(frame);
    if (!document.hidden && !calm) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const watch = new ResizeObserver(fit);
  watch.observe(canvas);
  fit();
  document.addEventListener('visibilitychange', onVisibility);
  onVisibility();

  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

/** The room is dim, not black: a little light falls where the book lies. */
export const ROOM_LIGHT = 'radial-gradient(110% 85% at 50% 44%, #26221f 0%, #131110 48%, #070606 100%)';

export interface SnowSound {
  /** paper turning; a cover is heavier than a page */
  turn(cover?: boolean): void;
  end(): void;
}

/**
 * The sound of the room, made on the spot: muffled air, a cold open chord that never stands still,
 * and now and then one soft note, like a flake landing.
 */
export function snowSound(ctx: AudioContext): SnowSound {
  const sources: AudioScheduledSourceNode[] = [];
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  // the room itself stays under the paper
  const bed = ctx.createGain();
  bed.gain.value = 0.5;
  bed.connect(master);
  // a little room around every sound
  const echo = ctx.createDelay(1.5);
  echo.delayTime.value = 0.61;
  const back = ctx.createGain();
  back.gain.value = 0.42;
  const dull = ctx.createBiquadFilter();
  dull.type = 'lowpass';
  dull.frequency.value = 1800;
  echo.connect(dull).connect(back);
  back.connect(echo);
  back.connect(bed);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  // air: snow swallows the high sounds, what is left is a low breath that comes and goes
  const air = ctx.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 420;
  low.Q.value = 0.3;
  const airLevel = ctx.createGain();
  airLevel.gain.value = 0.42;
  const gust = ctx.createOscillator();
  gust.frequency.value = 0.043;
  const gustDepth = ctx.createGain();
  gustDepth.gain.value = 0.2;
  gust.connect(gustDepth).connect(airLevel.gain);
  const drift = ctx.createOscillator();
  drift.frequency.value = 0.029;
  const driftDepth = ctx.createGain();
  driftDepth.gain.value = 160;
  drift.connect(driftDepth).connect(low.frequency);
  air.connect(low).connect(airLevel).connect(bed);
  // a thinner hiss on top, for small speakers that cannot play the low breath
  const thin = ctx.createBiquadFilter();
  thin.type = 'bandpass';
  thin.frequency.value = 1300;
  thin.Q.value = 0.5;
  const thinLevel = ctx.createGain();
  thinLevel.gain.value = 0.05;
  const thinGust = ctx.createGain();
  thinGust.gain.value = 0.025;
  gust.connect(thinGust).connect(thinLevel.gain);
  air.connect(thin).connect(thinLevel).connect(bed);
  air.start();
  gust.start();
  drift.start();
  sources.push(air, gust, drift);

  // the chord: d, open and bright, each voice swaying on its own
  const pad = ctx.createBiquadFilter();
  pad.type = 'lowpass';
  pad.frequency.value = 1500;
  pad.connect(bed);
  pad.connect(echo);
  [
    [146.83, 0.05],
    [220, 0.045],
    [293.66, 0.04],
    [294.5, 0.03],
    [369.99, 0.028],
    [440.4, 0.026],
    [659.25, 0.014],
  ].forEach(([frequency, amp], i) => {
    const voice = ctx.createOscillator();
    voice.type = 'sine';
    voice.frequency.value = frequency;
    const level = ctx.createGain();
    level.gain.value = amp;
    const sway = ctx.createOscillator();
    sway.frequency.value = 0.027 + 0.013 * i;
    const depth = ctx.createGain();
    depth.gain.value = amp * 0.7;
    sway.connect(depth).connect(level.gain);
    voice.connect(level).connect(pad);
    voice.start();
    sway.start();
    sources.push(voice, sway);
  });

  // flakes: one soft high note at a time, never in a hurry
  const NOTES = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];
  let ended = false;
  let timer = 0;
  const flake = () => {
    if (ended) return;
    const now = ctx.currentTime;
    const note = ctx.createOscillator();
    note.type = 'sine';
    note.frequency.value = NOTES[Math.floor(Math.random() * NOTES.length)];
    const level = ctx.createGain();
    const loud = 0.04 + Math.random() * 0.05;
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(loud, now + 0.02);
    level.gain.exponentialRampToValueAtTime(0.0001, now + 4.5);
    note.connect(level);
    level.connect(bed);
    level.connect(echo);
    note.start(now);
    note.stop(now + 4.6);
    timer = window.setTimeout(flake, 3500 + Math.random() * 7500);
  };
  timer = window.setTimeout(flake, 2500);

  master.gain.setTargetAtTime(1, ctx.currentTime, 1.4);

  return {
    turn(cover = false) {
      if (ended) return;
      const now = ctx.currentTime;
      const length = cover ? 0.95 : 0.8;
      // paper: a breath of noise that rises as the page lifts and settles as it lands
      const paper = ctx.createBufferSource();
      paper.buffer = noise;
      paper.playbackRate.value = 0.85 + Math.random() * 0.3;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 0.7;
      const from = (cover ? 600 : 900) * (0.9 + Math.random() * 0.2);
      band.frequency.setValueAtTime(from, now);
      band.frequency.exponentialRampToValueAtTime(from * 3.4, now + length * 0.45);
      band.frequency.exponentialRampToValueAtTime(from * 1.5, now + length);
      const level = ctx.createGain();
      const loud = cover ? 0.75 : 0.6;
      level.gain.setValueAtTime(0, now);
      level.gain.linearRampToValueAtTime(loud, now + length * 0.22);
      level.gain.linearRampToValueAtTime(loud * 0.35, now + length * 0.55);
      level.gain.linearRampToValueAtTime(loud * 0.7, now + length * 0.78);
      level.gain.exponentialRampToValueAtTime(0.0001, now + length);
      paper.connect(band).connect(level);
      level.connect(master);
      level.connect(echo);
      paper.start(now, Math.random() * 1.5, length + 0.05);
      // it lands: a small soft knock, deeper for the cover
      const knock = ctx.createOscillator();
      knock.type = 'sine';
      const at = now + length * 0.82;
      knock.frequency.setValueAtTime(cover ? 110 : 150, at);
      knock.frequency.exponentialRampToValueAtTime(cover ? 55 : 80, at + 0.12);
      const thud = ctx.createGain();
      thud.gain.setValueAtTime(0, at);
      thud.gain.linearRampToValueAtTime(cover ? 0.22 : 0.09, at + 0.01);
      thud.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
      knock.connect(thud).connect(master);
      knock.start(at);
      knock.stop(at + 0.25);
    },
    end() {
      if (ended) return;
      ended = true;
      window.clearTimeout(timer);
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, 0.12);
      sources.forEach((source) => source.stop(now + 0.9));
      window.setTimeout(() => master.disconnect(), 1200);
    },
  };
}
