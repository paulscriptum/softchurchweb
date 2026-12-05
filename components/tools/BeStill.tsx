'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  BELL_AT,
  BE_STILL_NOTE,
  GRACE_MS,
  MORNING_AT,
  WARM,
  WHISPERS,
  clamp,
  duration,
  field,
  paintCard,
  readBest,
  rgb,
  ring,
  writeBest,
} from '@/lib/be-still';
import { BlurDot } from '../BlurDot';
import { WitnessForm } from '../WitnessForm';

type Phase = 'idle' | 'still' | 'moved';

const DOT_PX = 240; // the dot is drawn once at this size and scaled
const chip =
  'min-h-11 cursor-pointer rounded-full border border-line px-[18px] text-nav disabled:cursor-default disabled:opacity-50';

interface MotionPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

const noSubscribe = () => () => {};
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

function brandFamily(): string {
  return getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
}

/** `intro` is the object's own words; the room itself opens over the whole page. */
export function BeStill({ title, intro }: { title: string; intro: ReactNode }) {
  const touch = useSyncExternalStore(noSubscribe, isTouch, () => false);
  const storedBest = useSyncExternalStore(noSubscribe, readBest, () => 0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [held, setHeld] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const [bell, setBell] = useState(false);
  const [status, setStatus] = useState('');
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);

  const room = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const whisper = useRef<HTMLParagraphElement>(null);
  const run = useRef<{ start: number; frame: number; stop: () => void } | null>(null);
  const audio = useRef<AudioContext | null>(null);

  const longest = best ?? storedBest;

  useEffect(() => () => run.current?.stop(), []);

  // nothing else on the page should move while the room is open
  useEffect(() => {
    if (phase === 'idle') return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = before;
    };
  }, [phase]);

  function paint(t: number, startle = 0) {
    const f = field(t);
    const shrink = 1 - 0.55 * startle;
    if (room.current) room.current.style.backgroundColor = rgb(f.background);
    if (glow.current) {
      glow.current.style.background = `radial-gradient(circle at 50% 46%, ${rgb(WARM, f.glowAlpha * (1 - startle))} 0, ${rgb(WARM, 0)} ${f.glow * 100}vmin)`;
    }
    if (dot.current) {
      const px = (f.dot * Math.min(window.innerWidth, window.innerHeight)) / DOT_PX;
      dot.current.style.transform = `translate(-50%, -50%) scale(${px * shrink})`;
      dot.current.style.opacity = String(f.presence * (0.92 - 0.4 * startle));
      dot.current.style.color = rgb(f.dotColor);
    }
    if (whisper.current) whisper.current.style.color = f.dawn > 0.5 ? '#191817' : '#f4f2ee';
  }

  function say(text: string) {
    const w = whisper.current;
    if (!w) return;
    w.textContent = text;
    w.style.transition = 'none';
    w.style.opacity = '0';
    requestAnimationFrame(() => {
      w.style.transition = 'opacity 2.4s ease';
      w.style.opacity = '0.75';
      window.setTimeout(() => {
        if (w.textContent === text) w.style.opacity = '0';
      }, 5200);
    });
  }

  async function begin() {
    setStatus('');
    // a bell needs a gesture to be allowed later
    if (bell) {
      try {
        audio.current ??= new AudioContext();
        await audio.current.resume();
      } catch {
        audio.current = null;
      }
    }
    // a phone has to lie still too; iOS asks first
    let motion = false;
    if (touch && typeof DeviceMotionEvent !== 'undefined') {
      const ask = (DeviceMotionEvent as unknown as MotionPermission).requestPermission;
      try {
        motion = ask ? (await ask()) === 'granted' : true;
      } catch {
        motion = false;
      }
    }
    setPhase('still');
    requestAnimationFrame(() => start(motion));
  }

  function start(motion: boolean) {
    const t0 = performance.now();
    const said = new Set<number>();
    let lock: { release: () => Promise<void> } | null = null;
    let base: [number, number, number] | null = null;
    let ended = false;

    const wake = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    wake?.request('screen').then((l) => {
      if (ended) l.release().catch(() => undefined);
      else lock = l;
    }).catch(() => undefined);

    const moved = () => {
      if (ended || performance.now() - t0 < GRACE_MS) return;
      ended = true;
      const t = (performance.now() - t0) / 1000;
      stop();
      // the light startles, then settles where you left it
      const s0 = performance.now();
      const settle = () => {
        const k = clamp((performance.now() - s0) / 450);
        paint(t, 1 - (1 - k) * (1 - k));
        if (k < 1) requestAnimationFrame(settle);
      };
      requestAnimationFrame(settle);
      const prev = readBest();
      if (t > prev) writeBest(t);
      setBest(Math.max(prev, t));
      setHeld(t);
      if (whisper.current) {
        whisper.current.style.transition = 'opacity 0.4s ease';
        whisper.current.style.opacity = '0';
      }
      window.setTimeout(() => setPhase('moved'), 500);
    };

    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x === null || a.y === null || a.z === null) return;
      const v: [number, number, number] = [a.x, a.y, a.z];
      if (!base) {
        base = v;
        return;
      }
      const d = Math.hypot(v[0] - base[0], v[1] - base[1], v[2] - base[2]);
      if (d > 0.9) moved();
      else base = [base[0] * 0.98 + v[0] * 0.02, base[1] * 0.98 + v[1] * 0.02, base[2] * 0.98 + v[2] * 0.02];
    };
    const onHidden = () => {
      if (document.visibilityState === 'hidden') moved();
    };

    const events: (keyof WindowEventMap)[] = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'resize', 'blur', 'scroll'];
    events.forEach((e) => window.addEventListener(e, moved, { passive: true }));
    document.addEventListener('visibilitychange', onHidden);
    if (motion) window.addEventListener('devicemotion', onMotion);

    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      paint(t);
      for (const w of WHISPERS) {
        if (t >= w.at && !said.has(w.at)) {
          said.add(w.at);
          say(w.text);
          if (audio.current && (w.at === BELL_AT || w.at === MORNING_AT)) ring(audio.current);
        }
      }
      if (run.current) run.current.frame = requestAnimationFrame(tick);
    };

    function stop() {
      if (run.current) cancelAnimationFrame(run.current.frame);
      run.current = null;
      events.forEach((e) => window.removeEventListener(e, moved));
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('devicemotion', onMotion);
      lock?.release().catch(() => undefined);
    }

    run.current = { start: t0, frame: requestAnimationFrame(tick), stop };
    paint(0);
    say(touch ? 'put it down. don’t touch it.' : 'let go of the mouse.');
  }

  function close() {
    run.current?.stop();
    setPhase('idle');
  }

  async function keep() {
    setStatus('keeping…');
    try {
      await document.fonts.ready;
      const canvas = document.createElement('canvas');
      paintCard(canvas, held, brandFamily());
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.95),
      );
      const name = `soft-church-004-${Math.floor(held)}s.jpg`;
      const file = new File([blob], name, { type: 'image/jpeg' });
      if (isTouch() && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `i was still for ${duration(held)}` }).catch(() => undefined);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      setStatus('kept.');
    } catch (error) {
      console.error(error);
      setStatus('try again.');
    }
  }

  const darkText = phase === 'moved' && field(held).dawn > 0.5;

  const roomLayer =
    phase !== 'idle' && mounted
      ? createPortal(
          <div
            ref={room}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-0 z-[100] cursor-none overflow-hidden"
            style={{ backgroundColor: '#0e0c0c', cursor: phase === 'moved' ? 'auto' : 'none' }}
          >
            <div ref={glow} aria-hidden="true" className="absolute inset-0" />
            <div ref={dot} aria-hidden="true" className="absolute top-[46%] left-1/2 opacity-0" style={{ color: '#f4f2ee', willChange: 'transform, opacity' }}>
              <BlurDot size={DOT_PX} />
            </div>
            <p
              ref={whisper}
              aria-live="polite"
              className="absolute inset-x-0 top-[72%] text-center text-nav tracking-wide opacity-0"
            />
            {phase === 'moved' && (
              <div
                className="absolute inset-x-0 top-[64%] flex flex-col items-center gap-6 px-6 text-center"
                style={{ color: darkText ? '#191817' : '#f4f2ee', animation: 'sc-still-in 1.2s ease both' }}
              >
                <div className="flex flex-col items-center gap-2">
                  <span className="text-meta" style={{ opacity: 0.6 }}>
                    you were still for
                  </span>
                  <span className="text-[56px] leading-none font-light tabular-nums tracking-tight">{duration(held)}</span>
                  {longest > held + 0.5 && (
                    <span className="text-meta tabular-nums" style={{ opacity: 0.55 }}>
                      your longest: {duration(longest)}
                    </span>
                  )}
                  {held < BELL_AT && (
                    <span className="mt-1 text-meta" style={{ opacity: 0.45 }}>
                      something happens at 3:33.
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={begin}
                    className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav"
                    style={{ background: darkText ? '#191817' : '#f4f2ee', color: darkText ? '#f4f2ee' : '#191817' }}
                  >
                    again
                  </button>
                  <button type="button" onClick={keep} className="min-h-11 cursor-pointer rounded-full border border-current/30 px-[18px] text-nav">
                    keep the card
                  </button>
                  <button type="button" onClick={close} className="min-h-11 cursor-pointer rounded-full px-[18px] text-nav" style={{ opacity: 0.6 }}>
                    close
                  </button>
                </div>
                <p aria-live="polite" className="min-h-[18px] text-meta" style={{ opacity: 0.6 }}>
                  {status}
                </p>
              </div>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <article className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,480px)_minmax(280px,1fr)] md:items-start md:gap-16">
      <style>{`
        @keyframes sc-still-breathe { 0%, 100% { transform: translate(-50%, -50%) scale(0.92); opacity: .78 } 50% { transform: translate(-50%, -50%) scale(1.06); opacity: .95 } }
        @keyframes sc-still-glow { 0%, 100% { opacity: .55 } 50% { opacity: .9 } }
        @keyframes sc-still-in { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        @media (prefers-reduced-motion: reduce) { .sc-still-anim { animation: none !important } }
      `}</style>

      <div className="flex min-w-0 flex-col gap-3">
        <button
          type="button"
          onClick={begin}
          aria-label={`begin · ${title}`}
          className="group relative aspect-[3/4] w-full cursor-pointer overflow-hidden"
          style={{ backgroundColor: '#0e0c0c' }}
        >
          <span
            aria-hidden="true"
            className="sc-still-anim absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 46%, ${rgb(WARM, 0.2)} 0, ${rgb(WARM, 0)} 62%)`,
              animation: 'sc-still-glow 8s ease-in-out infinite',
            }}
          />
          <span
            aria-hidden="true"
            className="sc-still-anim absolute top-[46%] left-1/2"
            style={{ color: '#f4f2ee', animation: 'sc-still-breathe 8s ease-in-out infinite' }}
          >
            <BlurDot size={64} />
          </span>
          <span className="absolute inset-x-0 bottom-8 text-center text-nav text-[#f4f2ee] opacity-60 transition-opacity group-hover:opacity-90">
            {touch ? 'tap to begin' : 'click to begin'}
          </span>
        </button>
        <div className="flex min-h-11 w-full items-center justify-between gap-3 text-meta">
          <span className="text-muted">the light grows while you are still.</span>
          {longest > 0 && <span className="shrink-0 text-muted tabular-nums">your longest {duration(longest)}</span>}
        </div>
      </div>

      <div className="flex max-w-[460px] flex-col gap-8 md:sticky md:top-10 md:self-start md:pt-2">
        {intro}

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={begin}
              className="min-h-11 cursor-pointer rounded-full bg-fg px-[22px] text-nav text-bg"
            >
              begin
            </button>
            <button type="button" onClick={() => setBell((b) => !b)} aria-pressed={bell} className={chip}>
              {bell ? 'with a bell' : 'in silence'}
            </button>
          </div>
          <p className="text-meta text-muted">{BE_STILL_NOTE}</p>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-5 text-base text-body">
          <p className="text-meta text-muted">it ends with</p>
          <p>
            a touch. a move of the mouse. a key. leaving the page.
            {touch ? ' picking up the phone.' : ''}
          </p>
          <p className="text-meta text-muted">
            {touch ? 'put the phone down on a table, screen up. ' : ''}something happens at 3:33. if you stay long enough, it gets light.
          </p>
        </div>

        <WitnessForm id="be-still-witness" />
      </div>
      {roomLayer}
    </article>
  );
}
