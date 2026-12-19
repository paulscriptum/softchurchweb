'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type FormEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { releaseSound, unlockSound } from '@/lib/be-still';
import {
  ASKS,
  CLOUD_AT,
  CLOUD_BOTTOM,
  CLOUD_TOP,
  CREAM,
  INK,
  MAX_LENGTH,
  SCATTER_MS,
  SOURCE,
  THANKS,
  THANK_YOU_NOTE,
  cloudRadius,
  sky,
  soundscape,
  type Sky,
  type Soundscape,
} from '@/lib/thank-you';
import { Silence } from '../Sound';
import { WitnessForm } from '../WitnessForm';

const chip =
  'min-h-11 cursor-pointer rounded-full border border-line px-[18px] text-nav disabled:cursor-default disabled:opacity-50';

const noSubscribe = () => () => {};
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

/** A fine grain over the sky, so the light does not band. */
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

function Grain() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{ backgroundImage: GRAIN, opacity: 0.16, mixBlendMode: 'overlay' }}
    />
  );
}

/** The size of the words as they are written, and so of the dust they fall into. */
const WRITTEN_PX = 23;

function brandFamily(): string {
  return getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
}

/** `intro` is the object's own words; the room itself opens over the whole page. */
export function ThankYou({ title, intro }: { title: string; intro: ReactNode }) {
  const touch = useSyncExternalStore(noSubscribe, isTouch, () => false);
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [open, setOpen] = useState(false);
  /** how many thanks have been given: 0 to 3 */
  const [step, setStep] = useState(0);
  const [value, setValue] = useState('');
  /** a thanks is falling apart right now: the room does not ask until it has */
  const [busy, setBusy] = useState(false);
  const [sound, setSound] = useState(true);
  const [source, setSource] = useState(false);

  const room = useRef<HTMLDivElement>(null);
  const heaven = useRef<HTMLCanvasElement>(null);
  const cover = useRef<HTMLCanvasElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const dust = useRef<Sky | null>(null);
  const voice = useRef<Soundscape | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const timers = useRef<number[]>([]);

  const done = step >= THANKS;

  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function forget() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      voice.current?.end();
      releaseSound();
    },
    [],
  );

  // the cover is a cloud too, alive while nobody is inside
  useEffect(() => {
    if (open || !cover.current) return;
    const quiet = sky(cover.current, brandFamily(), true);
    return () => quiet.stop();
  }, [open]);

  // the room's own cloud
  useEffect(() => {
    if (!open || !heaven.current) return;
    const mine = sky(heaven.current, brandFamily());
    dust.current = mine;
    return () => {
      mine.stop();
      if (dust.current === mine) dust.current = null;
    };
  }, [open]);

  const asking = open && step < THANKS && !busy;

  // nothing else on the page should move while the room is open
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = before;
    };
  }, [open]);

  // a phone's keyboard covers half the screen: the room keeps to the part that is still seen
  useEffect(() => {
    if (!open) return;
    const view = window.visualViewport;
    const fit = () => {
      const el = room.current;
      if (!el) return;
      el.style.height = `${view ? view.height : window.innerHeight}px`;
      el.style.top = `${view ? view.offsetTop : 0}px`;
      // the question stands above the cloud and the button below it: only the words are inside
      const r = cloudRadius(el.clientWidth, el.clientHeight);
      el.style.setProperty('--above', `${Math.round(r * CLOUD_TOP + 18)}px`);
      el.style.setProperty('--below', `${Math.round(r * CLOUD_BOTTOM + 18)}px`);
    };
    fit();
    view?.addEventListener('resize', fit);
    view?.addEventListener('scroll', fit);
    window.addEventListener('resize', fit);
    return () => {
      view?.removeEventListener('resize', fit);
      view?.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // close only reads refs and setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function begin() {
    forget();
    dust.current?.release();
    // the field has to take the focus inside this very tap, or a phone will not raise its keyboard
    flushSync(() => {
      setStep(0);
      setValue('');
      setBusy(false);
      setSource(false);
      setOpen(true);
    });
    field.current?.focus({ preventScroll: true });
    voice.current?.end();
    voice.current = null;
    if (sound) {
      try {
        audio.current ??= new AudioContext();
        unlockSound(audio.current);
        void audio.current.resume().catch(() => undefined);
        voice.current = soundscape(audio.current);
      } catch {
        audio.current = null;
      }
    }
  }

  function close() {
    forget();
    voice.current?.end();
    voice.current = null;
    releaseSound();
    setOpen(false);
    setBusy(false);
    setValue('');
  }

  function give(e: FormEvent) {
    e.preventDefault();
    const text = value.trim();
    const input = field.current;
    const box = room.current;
    if (!text || busy || done || !input || !box) return;
    const index = step;
    const last = index + 1 >= THANKS;
    // the letters become dust exactly where they stand; the words themselves are dropped at once
    const at = input.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    dust.current?.scatter(text, at.left - frame.left + at.width / 2, at.top - frame.top + at.height / 2, WRITTEN_PX);
    setValue('');
    setBusy(true);
    dust.current?.setStep(index + 1);
    const v = voice.current;
    v?.scatter();
    v?.warmth((index + 1) / THANKS);
    if (v && !last) later(() => v.bell(index), 700);
    if (last) {
      input.blur();
      later(() => {
        setStep(THANKS);
        setBusy(false);
      }, 1200);
      // everything the cloud was given says it once, in light, and lets go
      later(() => {
        dust.current?.finale('thank you.');
        v?.finale();
      }, 2600);
      later(() => dust.current?.release(), 11_000);
    } else {
      later(() => {
        setStep(index + 1);
        setBusy(false);
      }, SCATTER_MS);
    }
  }

  function type(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.value.length > value.length) voice.current?.key();
    setValue(e.target.value);
  }

  function pass(e: PointerEvent<HTMLDivElement>) {
    const box = room.current?.getBoundingClientRect();
    if (box) dust.current?.touch(e.clientX - box.left, e.clientY - box.top);
  }

  const roomLayer =
    open && mounted
      ? createPortal(
          <div
            ref={room}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onPointerMove={pass}
            onPointerLeave={() => dust.current?.touch(null)}
            className="fixed inset-x-0 top-0 z-[100] h-[100dvh] overflow-hidden"
            style={{ backgroundColor: '#3a4274', color: INK }}
          >
            <canvas ref={heaven} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
            <Grain />

            <button
              type="button"
              onClick={close}
              className="absolute top-3 right-4 z-10 min-h-11 cursor-pointer px-2 text-meta opacity-60 hover:opacity-100"
              style={{ color: CREAM }}
            >
              close
            </button>

            {!done && (
              <form
                onSubmit={give}
                autoComplete="off"
                className="absolute inset-x-0 -translate-y-1/2 px-4 text-center"
                style={{ top: `${CLOUD_AT.y * 100}%` }}
              >
                <label
                  htmlFor="thank-you-field"
                  className="absolute inset-x-4 bottom-full block text-nav tracking-wide"
                  style={{ color: CREAM, textShadow: '0 1px 12px rgba(40,40,80,0.35)', marginBottom: 'calc(var(--above, 120px) - 22px)', opacity: asking ? 0.92 : 0, transition: asking ? 'opacity 1.6s ease' : 'opacity 0.3s ease' }}
                >
                  <span key={step} className="block" style={{ animation: 'sc-thanks-in 1.6s ease both' }}>
                    {ASKS[Math.min(step, THANKS - 1)]}
                  </span>
                </label>
                <input
                  ref={field}
                  id="thank-you-field"
                  type="text"
                  value={value}
                  onChange={type}
                  maxLength={MAX_LENGTH}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  aria-describedby="thank-you-kept"
                  className="mx-auto block w-full max-w-[640px] border-0 bg-transparent py-2 text-center font-light tracking-tight outline-none placeholder:text-current placeholder:opacity-35"
                  style={{ caretColor: 'currentColor', fontSize: WRITTEN_PX }}
                  placeholder={asking ? (touch ? 'write here' : 'write here, then press enter') : ''}
                />
                <button
                  type="submit"
                  disabled={!value.trim() || busy}
                  className="absolute top-full left-1/2 min-h-11 -translate-x-1/2 cursor-pointer rounded-full px-[22px] text-nav disabled:cursor-default"
                  style={{ marginTop: 'calc(var(--below, 90px) - 22px)', background: INK, color: CREAM, boxShadow: '0 6px 24px rgba(74,56,72,0.25)', opacity: value.trim() && !busy ? 1 : 0, transition: 'opacity 0.5s ease' }}
                >
                  give thanks
                </button>
                <span id="thank-you-kept" className="sr-only">
                  nothing you write is kept or sent anywhere.
                </span>
              </form>
            )}

            {done && (
              <div
                className="absolute inset-x-0 flex flex-col items-center gap-6 px-6 text-center"
                style={{ top: `calc(${CLOUD_AT.y * 100}% + var(--below, 90px) + 8px)` }}
              >
                <p role="status" className="sr-only">
                  thank you.
                </p>
                <p className="text-base" style={{ animation: 'sc-thanks-soft 2.4s ease 4.6s both' }}>
                  nothing was kept. it is all in you now.
                </p>
                <div className="flex flex-wrap justify-center gap-3" style={{ animation: 'sc-thanks-in 1.8s ease 6.2s both' }}>
                  <button type="button" onClick={close} className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav" style={{ background: INK, color: CREAM }}>
                    close
                  </button>
                  <button type="button" onClick={begin} className="min-h-11 cursor-pointer rounded-full border border-current/30 px-[18px] text-nav">
                    once more
                  </button>
                </div>
                <p className="min-h-11 text-meta" style={{ animation: 'sc-thanks-soft 1.8s ease 7.4s both' }}>
                  {source ? (
                    <span>
                      {SOURCE.verse} · {SOURCE.reference}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSource(true)}
                      className="min-h-11 cursor-pointer underline decoration-current/30 underline-offset-2"
                    >
                      where is this from
                    </button>
                  )}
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
        @keyframes sc-thanks-in { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        @keyframes sc-thanks-soft { from { opacity: 0 } to { opacity: 0.7 } }
      `}</style>

      <div className="flex min-w-0 flex-col gap-3">
        <button
          type="button"
          onClick={begin}
          aria-label={`begin · ${title}`}
          className="group relative aspect-[3/4] w-full cursor-pointer overflow-hidden"
          style={{ backgroundColor: '#8f8bb4', color: INK }}
        >
          <canvas ref={cover} aria-hidden="true" className="absolute inset-0 h-full w-full" />
          <Grain />
          <span className="absolute inset-x-0 bottom-8 text-center text-nav opacity-60 transition-opacity group-hover:opacity-90">
            {touch ? 'tap to begin' : 'click to begin'}
          </span>
        </button>
        <div className="flex min-h-11 w-full items-center justify-between gap-3 text-meta">
          <span className="text-muted">three thanks. each one breaks into light and the cloud takes it in.</span>
        </div>
      </div>

      <div className="flex max-w-[460px] flex-col gap-8 md:sticky md:top-10 md:self-start md:pt-2">
        {intro}

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={begin} className="min-h-11 cursor-pointer rounded-full bg-fg px-[22px] text-nav text-bg">
              begin
            </button>
            <button type="button" onClick={() => setSound((on) => !on)} aria-pressed={sound} className={chip}>
              {sound ? 'with sound' : 'in silence'}
            </button>
          </div>
          <p className="text-meta text-muted">{THANK_YOU_NOTE}</p>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-5 text-base text-body">
          <p className="text-meta text-muted">how it goes</p>
          <p>you write one thing inside the cloud, and it breaks into sparks that the cloud takes in. then another. then one more. it takes about a minute.</p>
          <p className="text-meta text-muted">a good time for it is the end of the day, before sleep.</p>
        </div>

        <WitnessForm id="thank-you-witness" />
      </div>
      {roomLayer}
      {/* the house music stays outside: this room has only its own three notes */}
      <Silence />
    </article>
  );
}
