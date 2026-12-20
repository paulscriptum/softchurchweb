'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type FormEvent, type ReactNode, type SyntheticEvent } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { releaseSound, unlockSound } from '@/lib/be-still';
import {
  ASKS,
  GROUND,
  HOW,
  LEAD,
  INK,
  MAX_LENGTH,
  PAPER,
  RING_S,
  SETTLE_MS,
  SOURCE,
  THANKS,
  THANK_YOU_NOTE,
  listen,
  plate,
  soundscape,
  type Ear,
  type Plate,
  type Soundscape,
} from '@/lib/thank-you';
import { Silence } from '../Sound';
import { WitnessForm } from '../WitnessForm';

const chip =
  'min-h-11 cursor-pointer rounded-full border border-line px-[18px] text-nav disabled:cursor-default disabled:opacity-50';

const noSubscribe = () => () => {};
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

/** A fine grain over the ground, so the light does not band. */
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

/** The pale table the plate lies on, lit from the upper left. */
const TABLE = `radial-gradient(120% 90% at 28% 12%, rgba(255,253,248,0.75), rgba(255,253,248,0) 60%), ${GROUND}`;
/** The plate's weight on the table. */
const PLATE_SHADOW = '0 22px 44px rgba(40,34,28,0.26), 0 6px 14px rgba(40,34,28,0.2), 0 1px 2px rgba(40,34,28,0.3)';

function Grain() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{ backgroundImage: GRAIN, opacity: 0.12, mixBlendMode: 'multiply' }}
    />
  );
}

function brandFamily(): string {
  return getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
}

type Way = 'write' | 'say';

/** `intro` is the object's own words; the room itself opens over the whole page. */
export function ThankYou({ title, intro }: { title: string; intro: ReactNode }) {
  const touch = useSyncExternalStore(noSubscribe, isTouch, () => false);
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [open, setOpen] = useState(false);
  /** how many thanks have been given: 0 to 3 */
  const [step, setStep] = useState(0);
  const [value, setValue] = useState('');
  /** the plate is sounding and the sand is moving: the room does not ask until it has settled */
  const [busy, setBusy] = useState(false);
  const [sound, setSound] = useState(true);
  const [way, setWay] = useState<Way>('write');
  const [listening, setListening] = useState(false);
  const [deaf, setDeaf] = useState(false);
  const [note, setNote] = useState<'source' | 'how' | null>(null);

  const room = useRef<HTMLDivElement>(null);
  const steelRef = useRef<HTMLCanvasElement>(null);
  const coverRef = useRef<HTMLCanvasElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const sand = useRef<Plate | null>(null);
  const voice = useRef<Soundscape | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const ear = useRef<Ear | null>(null);
  const timers = useRef<number[]>([]);

  const done = step >= THANKS;

  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function forget() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    ear.current?.stop();
    ear.current = null;
  }

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      ear.current?.stop();
      voice.current?.end();
      releaseSound();
    },
    [],
  );

  // the cover is a plate too, playing its three shapes in silence while nobody is inside
  useEffect(() => {
    if (open || !coverRef.current) return;
    const quiet = plate(coverRef.current, true, brandFamily());
    return () => quiet.stop();
  }, [open]);

  // the room's own plate
  useEffect(() => {
    if (!open || !steelRef.current) return;
    const mine = plate(steelRef.current);
    sand.current = mine;
    // the sand's hiss follows how much it moves
    const id = window.setInterval(() => voice.current?.sand(mine.level()), 90);
    return () => {
      window.clearInterval(id);
      mine.stop();
      if (sand.current === mine) sand.current = null;
    };
  }, [open]);

  // what is being written lies on the plate itself, in sand
  const writing = open && !busy && step < THANKS;
  useEffect(() => {
    if (!open || busy || step >= THANKS) return;
    sand.current?.write(LEAD + value, brandFamily(), way === 'write');
  }, [open, way, busy, step, value]);
  useEffect(() => {
    if (open && !writing) sand.current?.write('', '', false);
  }, [open, writing]);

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

  // a phone's keyboard covers half the screen: the room keeps to the part still seen, and the plate shrinks to fit
  useEffect(() => {
    if (!open) return;
    const view = window.visualViewport;
    const fit = () => {
      const el = room.current;
      if (!el) return;
      const height = view ? view.height : window.innerHeight;
      el.style.height = `${height}px`;
      el.style.top = `${view ? view.offsetTop : 0}px`;
      if (isTouch()) {
        // on a phone the plate keeps one size and one place, keyboard or not: high enough that
        // the keyboard, which takes a little under half the screen, never covers it
        const full = window.innerHeight;
        const side = Math.floor(Math.max(150, Math.min(el.clientWidth - 32, full * 0.42, 540)));
        el.style.setProperty('--plate', `${side}px`);
        el.style.setProperty('--top', `${Math.max(44, Math.round(full * 0.06))}px`);
        return;
      }
      const below = 178;
      const side = Math.floor(Math.max(150, Math.min(el.clientWidth - 36, height - below - 64, 540)));
      el.style.setProperty('--plate', `${side}px`);
      el.style.setProperty('--top', `${Math.max(52, Math.round((height - side - below) / 2))}px`);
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

  function context(): AudioContext | null {
    try {
      audio.current ??= new AudioContext();
      unlockSound(audio.current);
      void audio.current.resume().catch(() => undefined);
      return audio.current;
    } catch {
      audio.current = null;
      return null;
    }
  }

  function begin(how: Way = way) {
    forget();
    // the field has to take the focus inside this very tap, or a phone will not raise its keyboard
    flushSync(() => {
      setStep(0);
      setValue('');
      setBusy(false);
      setNote(null);
      setListening(false);
      setDeaf(false);
      setWay(how);
      setOpen(true);
    });
    if (how === 'write') field.current?.focus({ preventScroll: true });
    voice.current?.end();
    voice.current = null;
    if (sound) {
      const ctx = context();
      if (ctx) voice.current = soundscape(ctx);
    }
  }

  function again() {
    forget();
    sand.current?.scatter();
    voice.current?.shake();
    flushSync(() => {
      setStep(0);
      setValue('');
      setBusy(false);
      setNote(null);
      setListening(false);
    });
    if (way === 'write') field.current?.focus({ preventScroll: true });
  }

  function close() {
    forget();
    voice.current?.end();
    voice.current = null;
    releaseSound();
    setOpen(false);
    setBusy(false);
    setListening(false);
    setValue('');
  }

  /** After a thanks has rung: ask again, or, after the third, say thank you. */
  function settle(index: number, ringFor: number) {
    if (index + 1 >= THANKS) {
      field.current?.blur();
      later(() => {
        setStep(THANKS);
        setBusy(false);
        voice.current?.finale();
      }, ringFor * 1000 + 1600);
    } else {
      later(() => {
        setStep(index + 1);
        setBusy(false);
        if (way === 'write') field.current?.focus({ preventScroll: true });
      }, Math.max(SETTLE_MS - 1100, ringFor * 1000 + 1500));
    }
  }

  function give(e: FormEvent) {
    e.preventDefault();
    const text = value.trim();
    if (!text || busy || done) return;
    const index = step;
    // the words are already sand on the plate: the plate sounds, and they come apart into its shape
    // the last one rings a little longer: its shape has the farthest to go
    const ringFor = index + 1 >= THANKS ? RING_S + 1.6 : RING_S;
    sand.current?.ring(index, ringFor);
    voice.current?.ring(index, ringFor);
    setValue('');
    setBusy(true);
    settle(index, ringFor);
  }

  async function say() {
    if (busy || done || listening) return;
    const ctx = context();
    if (!ctx || !navigator.mediaDevices?.getUserMedia) {
      setDeaf(true);
      setWay('write');
      return;
    }
    const index = step;
    setListening(true);
    try {
      ear.current = await listen(
        ctx,
        (level) => {
          // the voice itself makes the plate sound
          sand.current?.drive(index, level);
          if (meter.current) meter.current.style.transform = `scale(${1 + level * 2.2})`;
        },
        () => {
          ear.current = null;
          setListening(false);
          setBusy(true);
          sand.current?.drive(index, 0);
          // and when it falls quiet, the plate keeps its note a little longer
          const ringFor = index + 1 >= THANKS ? 3.6 : 2.6;
          sand.current?.ring(index, ringFor);
          voice.current?.ring(index, ringFor);
          settle(index, ringFor);
        },
      );
    } catch {
      setListening(false);
      setDeaf(true);
      setWay('write');
      field.current?.focus({ preventScroll: true });
    }
  }

  function switchTo(next: Way) {
    ear.current?.stop();
    ear.current = null;
    setListening(false);
    sand.current?.drive(step, 0);
    setWay(next);
    if (next === 'write') window.setTimeout(() => field.current?.focus({ preventScroll: true }), 0);
  }

  function type(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.value.length > value.length) voice.current?.key();
    setValue(e.target.value);
  }

  /** The words grow at their end: the plate shows no place in the middle to write. */
  function toEnd(e: SyntheticEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    const end = el.value.length;
    if (el.selectionStart !== end || el.selectionEnd !== end) el.setSelectionRange(end, end);
  }

  const asking = open && !done && !busy;
  const quiet = { opacity: 0.55 };

  const roomLayer =
    open && mounted
      ? createPortal(
          <div
            ref={room}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-x-0 top-0 z-[100] h-[100dvh] overflow-hidden"
            // a phone's keyboard shrinks the room to the part still seen; the table carries on below it, so the page never shows through
            style={{ background: TABLE, color: INK, boxShadow: `0 0 0 200vmax ${GROUND}` }}
          >
            <Grain />

            <button type="button" onClick={close} className="absolute top-3 right-4 z-20 min-h-11 cursor-pointer px-2 text-meta opacity-60 hover:opacity-100">
              close
            </button>

            <form onSubmit={give} autoComplete="off" className="absolute inset-x-0 flex flex-col items-center" style={{ top: 'var(--top, 64px)' }}>
              <div className="relative" style={{ width: 'var(--plate, 320px)', height: 'var(--plate, 320px)', boxShadow: PLATE_SHADOW }}>
                <canvas ref={steelRef} aria-hidden="true" className="block h-full w-full" />
                {/* the words are written here, on the plate: the field itself is not seen, the sand shows them */}
                {!done && (
                  <input
                    ref={field}
                    id="thank-you-field"
                    type="text"
                    value={value}
                    onChange={type}
                    onSelect={toEnd}
                    maxLength={MAX_LENGTH}
                    readOnly={busy}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    aria-describedby="thank-you-kept"
                    tabIndex={way === 'write' ? 0 : -1}
                    className="absolute inset-0 block h-full w-full cursor-text border-0 bg-transparent text-center text-[16px] text-transparent outline-none"
                    style={{ caretColor: 'transparent', opacity: 0, pointerEvents: way === 'write' ? 'auto' : 'none' }}
                  />
                )}
              </div>

              <div className="relative mt-6 flex w-full flex-col items-center px-4 text-center" style={{ minHeight: 150 }}>
                {!done && (
                  <div className="flex w-full flex-col items-center">
                    <label
                      htmlFor="thank-you-field"
                      className="block text-nav tracking-wide"
                      style={{ opacity: asking ? 0.8 : 0, transition: asking ? 'opacity 1.4s ease' : 'opacity 0.3s ease' }}
                    >
                      <span key={step} className="block" style={{ animation: 'sc-thanks-in 1.4s ease both' }}>
                        {ASKS[Math.min(step, THANKS - 1)]}
                      </span>
                    </label>

                    {way === 'say' && asking && (
                      <div className="relative mt-2 flex h-14 w-full items-center justify-center">
                        <button
                          type="button"
                          onClick={say}
                          disabled={listening}
                          className="flex h-12 cursor-pointer items-center gap-3 rounded-full px-[22px] text-nav disabled:cursor-default"
                          style={{ background: listening ? 'transparent' : INK, color: listening ? INK : PAPER, border: `1px solid ${INK}` }}
                        >
                          <span
                            ref={meter}
                            aria-hidden="true"
                            className="block h-2 w-2 rounded-full transition-transform duration-75"
                            style={{ background: listening ? INK : PAPER }}
                          />
                          {listening ? 'listening' : 'say it out loud'}
                        </button>
                      </div>
                    )}

                    <div className="mt-2 flex min-h-11 flex-col items-center justify-center gap-1 text-meta">
                      {busy ? (
                        <span style={{ ...quiet, animation: 'sc-thanks-in 1.2s ease both' }}>listen.</span>
                      ) : way === 'write' ? (
                        value.trim() ? (
                          <button
                            type="submit"
                            className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav"
                            style={{ background: INK, color: PAPER, animation: 'sc-thanks-in 0.5s ease both' }}
                          >
                            give thanks
                          </button>
                        ) : (
                          <>
                            <span style={quiet}>{touch ? 'write it on the plate, then tap done.' : 'write it on the plate, then press enter.'}</span>
                            <button type="button" onClick={() => switchTo('say')} className="min-h-9 cursor-pointer underline decoration-current/30 underline-offset-2" style={quiet}>
                              or say it out loud
                            </button>
                          </>
                        )
                      ) : listening ? (
                        <span style={quiet}>say it, then wait a moment.</span>
                      ) : (
                        <>
                          <span style={quiet}>the plate will sound with your voice. nothing is recorded.</span>
                          <button type="button" onClick={() => switchTo('write')} className="min-h-9 cursor-pointer underline decoration-current/30 underline-offset-2" style={quiet}>
                            or write it
                          </button>
                        </>
                      )}
                      {deaf && way === 'write' && !busy && <span style={quiet}>the microphone is closed. write it instead.</span>}
                    </div>
                    <span id="thank-you-kept" className="sr-only">
                      nothing you write or say is kept, recorded or sent anywhere.
                    </span>
                  </div>
                )}

                {done && (
                  <div className="flex flex-col items-center gap-4">
                    <p role="status" className="text-[30px] leading-tight font-light" style={{ animation: 'sc-thanks-in 2s ease both' }}>
                      thank you.
                    </p>
                    <p className="text-base" style={{ animation: 'sc-thanks-soft 2s ease 1.6s both' }}>
                      nothing was kept. it is all in you now.
                    </p>
                    <div className="mt-1 flex flex-wrap justify-center gap-3" style={{ animation: 'sc-thanks-in 1.6s ease 3s both' }}>
                      <button type="button" onClick={close} className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav" style={{ background: INK, color: PAPER }}>
                        close
                      </button>
                      <button type="button" onClick={again} className="min-h-11 cursor-pointer rounded-full border border-current/30 px-[18px] text-nav">
                        once more
                      </button>
                    </div>
                    <div className="flex min-h-11 max-w-[420px] flex-col items-center text-meta" style={{ animation: 'sc-thanks-soft 1.6s ease 4s both' }}>
                      {note === 'source' ? (
                        <span>
                          {SOURCE.verse} · {SOURCE.reference}
                        </span>
                      ) : note === 'how' ? (
                        <span>{HOW}</span>
                      ) : (
                        <span className="flex gap-4">
                          <button type="button" onClick={() => setNote('how')} className="min-h-11 cursor-pointer underline decoration-current/30 underline-offset-2">
                            why sand
                          </button>
                          <button type="button" onClick={() => setNote('source')} className="min-h-11 cursor-pointer underline decoration-current/30 underline-offset-2">
                            where is this from
                          </button>
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </form>
          </div>,
          document.body,
        )
      : null;

  return (
    <article className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,480px)_minmax(280px,1fr)] md:items-start md:gap-16">
      <style>{`
        @keyframes sc-thanks-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
        @keyframes sc-thanks-soft { from { opacity: 0 } to { opacity: 0.75 } }
      `}</style>

      <div className="flex min-w-0 flex-col gap-3">
        <button
          type="button"
          onClick={() => begin('write')}
          aria-label={`begin · ${title}`}
          className="group relative flex aspect-[3/4] w-full cursor-pointer items-center justify-center overflow-hidden"
          style={{ background: TABLE, color: INK }}
        >
          <Grain />
          <span className="relative block w-[68%] -translate-y-[6%] transition-transform duration-700 group-hover:-translate-y-[8%]" style={{ aspectRatio: '1 / 1', boxShadow: PLATE_SHADOW }}>
            <canvas ref={coverRef} aria-hidden="true" className="block h-full w-full" />
          </span>
          <span className="absolute inset-x-0 bottom-8 text-center text-nav opacity-60 transition-opacity group-hover:opacity-90">
            {touch ? 'tap to begin' : 'click to begin'}
          </span>
        </button>
        <div className="flex min-h-11 w-full items-center justify-between gap-3 text-meta">
          <span className="text-muted">three thanks. each one makes the plate sound, and the sand finds its place.</span>
        </div>
      </div>

      <div className="flex max-w-[460px] flex-col gap-8 md:sticky md:top-10 md:self-start md:pt-2">
        {intro}

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => begin('write')} className="min-h-11 cursor-pointer rounded-full bg-fg px-[22px] text-nav text-bg">
              begin
            </button>
            <button type="button" onClick={() => begin('say')} className={chip}>
              say it out loud
            </button>
            <button type="button" onClick={() => setSound((on) => !on)} aria-pressed={sound} className={chip}>
              {sound ? 'with sound' : 'in silence'}
            </button>
          </div>
          <p className="text-meta text-muted">{THANK_YOU_NOTE}</p>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-5 text-base text-body">
          <p className="text-meta text-muted">how it goes</p>
          <p>
            a steel plate, covered in scattered sand. you write one thing you are thankful for right on the plate, and the sand gathers into your words. then the plate sounds: the words come
            apart, and the sand leaves the places that shake and gathers where the plate is still. then another. then one more. you can also say it
            out loud.
          </p>
          <p className="text-meta text-muted">it takes about two minutes. with your voice, the microphone only hears how loud you are. nothing is recorded.</p>
        </div>

        <WitnessForm id="thank-you-witness" />
      </div>
      {roomLayer}
      {/* the house music stays outside: this room has only the plate's three notes */}
      <Silence />
    </article>
  );
}
