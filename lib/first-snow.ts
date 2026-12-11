/** Service 005 · first snow. A small book of snow paintings, leafed through on the page, and a snowflake to cut. */

export const FIRST_SNOW_ID = '005';
export const FIRST_SNOW_META = 'a small book · nine paintings of snow';
export const FIRST_SNOW_NOTE = 'free. no email asked.';
export const FIRST_SNOW_OG = '/objects/005/og.jpg';
export const FIRST_SNOW_PDF = '/objects/005/first-snow.pdf';

/** The book is a5, lying on its side. */
export const PAGE_RATIO = 210 / 148;

const page = (file: string, alt: string, note = alt) => ({ src: `/objects/005/pages/${file}`, alt, note });

/**
 * The pages in order. `alt` is what each page says, for those who cannot see it.
 * `note` is set under the open book in readable type: the print is too small for a phone.
 */
export const PAGES = [
  page('01.png', 'cover: a soft white dot on black. first snow. soft.church 005', ''),
  page('02.png', 'this week it snowed in berlin.'),
  page('03.jpg', 'peder mørk mønsted, sunny winter day, norway, 1919', 'peder mørk mønsted · sunny winter day, norway · 1919'),
  page('04.jpg', 'claude monet, the magpie, 1868–69', 'claude monet · the magpie · 1868–69'),
  page('05.png', 'the first snow is always a little early. and always on time.'),
  page('06.jpg', 'peder mørk mønsted, a sunny winter day, 1902', 'peder mørk mønsted · a sunny winter day · 1902'),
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
