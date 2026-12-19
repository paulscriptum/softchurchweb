'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { releaseSound, unlockSound } from '@/lib/be-still';
import { ASKS, MAX_LENGTH, RISE_MS, SOURCE, STAGES, THANKS, THANK_YOU_NOTE, chime, chord } from '@/lib/thank-you';
import { Silence } from '../Sound';
import { WitnessForm } from '../WitnessForm';

const chip =
  'min-h-11 cursor-pointer rounded-full border border-line px-[18px] text-nav disabled:cursor-default disabled:opacity-50';

const noSubscribe = () => () => {};
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

/** Thanks that rise on the cover while nobody is inside. They belong to no one. */
const COVER_LINES = ['the light this morning.', 'a friend who called.', 'warm hands.'];

/** The light itself: a glow and the house's dot, at one place in the room. */
function Light({ step, top }: { step: number; top: string }) {
  const stage = STAGES[step];
  const size = `${stage.dot * 100}vmin`;
  const reach = `${stage.glow * 100}vmin`;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2" style={{ top }}>
      <div
        className="absolute rounded-full"
        style={{
          width: reach,
          height: reach,
          left: `calc(${reach} / -2)`,
          top: `calc(${reach} / -2)`,
          opacity: stage.glowAlpha,
          background: 'radial-gradient(circle closest-side, rgb(255 240 214) 0%, rgb(255 240 214 / 0.45) 38%, rgb(255 240 214 / 0) 100%)',
          transition: 'width 3.2s ease, height 3.2s ease, left 3.2s ease, top 3.2s ease, opacity 3.2s ease',
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          width: size,
          height: size,
          left: `calc(${size} / -2)`,
          top: `calc(${size} / -2)`,
          backgroundColor: stage.dotColor,
          filter: `blur(calc(${size} * 0.085))`,
          transition: 'width 3.2s ease, height 3.2s ease, left 3.2s ease, top 3.2s ease, background-color 3.2s ease, filter 3.2s ease',
        }}
      />
    </div>
  );
}

/** `intro` is the object's own words; the room itself opens over the whole page. */
export function ThankYou({ title, intro }: { title: string; intro: ReactNode }) {
  const touch = useSyncExternalStore(noSubscribe, isTouch, () => false);
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [open, setOpen] = useState(false);
  /** how many thanks have been given: 0 to 3 */
  const [step, setStep] = useState(0);
  const [value, setValue] = useState('');
  /** the thanks that is turning into light right now; it lives only until it is gone */
  const [rising, setRising] = useState<{ text: string; key: number } | null>(null);
  const [sound, setSound] = useState(true);
  const [source, setSource] = useState(false);

  const room = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const timers = useRef<number[]>([]);

  const done = step >= THANKS;
  const stage = STAGES[Math.min(step, THANKS)];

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
      releaseSound();
    },
    [],
  );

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
    // the field has to take the focus inside this very tap, or a phone will not raise its keyboard
    flushSync(() => {
      setStep(0);
      setValue('');
      setRising(null);
      setSource(false);
      setOpen(true);
    });
    field.current?.focus({ preventScroll: true });
    if (sound) {
      try {
        audio.current ??= new AudioContext();
        unlockSound(audio.current);
        void audio.current.resume().catch(() => undefined);
      } catch {
        audio.current = null;
      }
    }
  }

  function close() {
    forget();
    releaseSound();
    setOpen(false);
    setRising(null);
    setValue('');
  }

  function give(e: FormEvent) {
    e.preventDefault();
    const text = value.trim();
    if (!text || rising || done) return;
    const index = step;
    // the words leave the field at once; they are held only while they rise
    setValue('');
    setRising({ text, key: Date.now() });
    const voice = sound ? audio.current : null;
    later(() => {
      setStep(index + 1);
      if (voice) {
        if (index + 1 >= THANKS) chord(voice);
        else chime(voice, index);
      }
      if (index + 1 >= THANKS) field.current?.blur();
    }, RISE_MS * 0.45);
    later(() => setRising(null), RISE_MS);
  }

  const asking = !done && !rising;

  const roomLayer =
    open && mounted
      ? createPortal(
          <div
            ref={room}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-x-0 top-0 z-[100] h-[100dvh] overflow-hidden"
            style={{ backgroundColor: stage.background, color: stage.ink, transition: 'background-color 3.2s ease, color 2.4s ease' }}
          >
            <Light step={Math.min(step, THANKS)} top="36%" />

            <button
              type="button"
              onClick={close}
              className="absolute top-3 right-4 z-10 min-h-11 cursor-pointer px-2 text-meta opacity-50 hover:opacity-90"
            >
              close
            </button>

            {!done && (
              <form
                onSubmit={give}
                autoComplete="off"
                className="absolute inset-x-0 top-[64%] flex -translate-y-1/2 flex-col items-center gap-3 px-6 text-center"
              >
                <label
                  htmlFor="thank-you-field"
                  className="text-nav"
                  style={{ opacity: asking ? 0.62 : 0, transition: asking ? 'opacity 1.4s ease' : 'opacity 0.35s ease' }}
                >
                  <span key={step} className="block" style={{ animation: 'sc-thanks-in 1.4s ease both' }}>
                    {ASKS[Math.min(step, THANKS - 1)]}
                  </span>
                </label>
                <div className="relative w-full max-w-[520px]">
                  <input
                    ref={field}
                    id="thank-you-field"
                    type="text"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    maxLength={MAX_LENGTH}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="done"
                    aria-describedby="thank-you-kept"
                    className="w-full border-0 bg-transparent py-2 text-center text-[22px] font-light tracking-tight outline-none placeholder:text-current placeholder:opacity-25"
                    style={{ caretColor: 'currentColor', opacity: rising ? 0 : 1 }}
                    placeholder={touch ? 'write here' : 'write here, then press enter'}
                  />
                  {rising && (
                    <span
                      key={rising.key}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 block py-2 text-center text-[22px] font-light tracking-tight"
                      style={{ animation: `sc-thanks-rise ${RISE_MS}ms cubic-bezier(0.4, 0, 0.6, 1) both` }}
                    >
                      {rising.text}
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={!value.trim() || Boolean(rising)}
                  className="min-h-11 cursor-pointer rounded-full border border-current/30 px-[18px] text-nav disabled:cursor-default"
                  style={{ opacity: value.trim() && !rising ? 0.85 : 0, transition: 'opacity 0.5s ease' }}
                >
                  give thanks
                </button>
                <span id="thank-you-kept" className="sr-only">
                  nothing you write is kept or sent anywhere.
                </span>
              </form>
            )}

            {done && (
              <div className="absolute inset-x-0 top-[60%] flex flex-col items-center gap-7 px-6 text-center">
                <div className="flex flex-col items-center gap-3">
                  <p
                    role="status"
                    className="text-[44px] leading-none font-light tracking-tight"
                    style={{ animation: 'sc-thanks-in 2.4s ease 1.6s both' }}
                  >
                    thank you.
                  </p>
                  <p className="text-nav" style={{ animation: 'sc-thanks-soft 2.4s ease 3.6s both' }}>
                    nothing was kept. it is all in you now.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-3" style={{ animation: 'sc-thanks-in 1.8s ease 5.2s both' }}>
                  <button type="button" onClick={close} className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav" style={{ background: '#191817', color: '#f4f2ee' }}>
                    close
                  </button>
                  <button type="button" onClick={begin} className="min-h-11 cursor-pointer rounded-full border border-current/30 px-[18px] text-nav">
                    once more
                  </button>
                </div>
                <p className="min-h-11 text-meta" style={{ animation: 'sc-thanks-soft 1.8s ease 6.4s both' }}>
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
        @keyframes sc-thanks-soft { from { opacity: 0 } to { opacity: 0.6 } }
        @keyframes sc-thanks-rise {
          0% { opacity: 1; transform: none; filter: blur(0); letter-spacing: -0.015em }
          22% { opacity: 1; filter: blur(0) }
          100% { opacity: 0; transform: translateY(-26vh) scale(0.94); filter: blur(14px); letter-spacing: 0.06em }
        }
        @keyframes sc-thanks-drift {
          0% { opacity: 0; transform: translateY(0); filter: blur(0) }
          12% { opacity: 0.9; transform: translateY(-4%); filter: blur(0) }
          38% { opacity: 0.85; filter: blur(0.5px) }
          100% { opacity: 0; transform: translateY(-950%) scale(0.92); filter: blur(9px) }
        }
        .sc-thanks-line { animation: sc-thanks-drift 15s linear infinite both; }
        @media (prefers-reduced-motion: reduce) {
          .sc-thanks-line { animation: none; opacity: 0.8; }
          @keyframes sc-thanks-rise { from { opacity: 1 } to { opacity: 0 } }
        }
      `}</style>

      <div className="flex min-w-0 flex-col gap-3">
        <button
          type="button"
          onClick={begin}
          aria-label={`begin · ${title}`}
          className="group relative aspect-[3/4] w-full cursor-pointer overflow-hidden text-[#f4f2ee]"
          style={{ background: 'linear-gradient(180deg, #6a574a 0%, #4a3c33 30%, #2b231f 62%, #141110 100%)' }}
        >
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-[30%] block aspect-square w-[130%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ background: 'radial-gradient(circle closest-side, rgb(255 240 214 / 0.5) 0%, rgb(255 240 214 / 0.2) 36%, rgb(255 240 214 / 0) 100%)' }}
          />
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-[30%] block aspect-square w-[17%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#fff6e6] blur-[7px]"
          />
          {COVER_LINES.map((line, i) => (
            <span
              key={line}
              aria-hidden="true"
              className="sc-thanks-line absolute inset-x-0 top-[72%] block text-center text-[19px] font-light tracking-tight"
              style={{ animationDelay: `${i * -5}s` }}
            >
              {line}
            </span>
          ))}
          <span className="absolute inset-x-0 bottom-8 text-center text-nav opacity-60 transition-opacity group-hover:opacity-90">
            {touch ? 'tap to begin' : 'click to begin'}
          </span>
        </button>
        <div className="flex min-h-11 w-full items-center justify-between gap-3 text-meta">
          <span className="text-muted">three thanks. each one turns into light.</span>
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
          <p>you write one thing, and it rises and is gone. then another. then one more. it takes about a minute.</p>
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
