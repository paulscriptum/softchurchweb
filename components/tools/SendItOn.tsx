'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type FormEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  LIMITS,
  PAPER,
  SAMPLE,
  SEND_IT_ON_NOTE,
  SOURCE,
  STEM,
  TABLE,
  card,
  own,
  pack,
  sway,
  tidy,
  unpack,
  type Card,
  type Field,
  type Sway,
  type Wish,
} from '@/lib/send-it-on';
import { WitnessForm } from '../WitnessForm';

const chip =
  'min-h-11 cursor-pointer rounded-full border border-line px-[18px] text-nav disabled:cursor-default disabled:opacity-50';

const noSubscribe = () => () => {};
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

/** The dark table the card lies on, with evening light from the upper left. */
const ROOM = `radial-gradient(120% 90% at 28% 14%, #453e38 0%, rgba(69,62,56,0) 62%), ${TABLE}`;
/** The shadow lies on the table by itself, whole, so that a turned card uncovers no edge in it. */
const CARD_SHADOW = { background: 'rgba(12,9,8,0.55)', boxShadow: '0 0 34px 16px rgba(12,9,8,0.55)', marginTop: 16, marginLeft: 10, marginRight: -10, marginBottom: -16 };
/** The wish comes first: the first letter typed is already gold on the card. */
const FIELDS: Field[] = ['wish', 'to', 'from'];

type Step = Field | 'ready' | 'sent' | 'got';

/** The house's type, then the stand-in for letters it does not have. */
function cardFamily(): string {
  const root = getComputedStyle(document.documentElement);
  const names = [root.getPropertyValue('--font-brand'), root.getPropertyValue('--font-cyrillic')].map((n) => n.trim()).filter(Boolean);
  return [...names, 'system-ui', 'sans-serif'].join(', ');
}

/** `intro` is the object's own words; the room itself opens over the whole page. */
export function SendItOn({ title, intro }: { title: string; intro: ReactNode }) {
  const touch = useSyncExternalStore(noSubscribe, isTouch, () => false);
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('wish');
  const [wish, setWish] = useState<Wish>({ to: '', wish: STEM, from: '' });
  /** a card that arrived by link, written by someone else */
  const [got, setGot] = useState<Wish | null>(null);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState(false);
  /** the field has the keyboard */
  const [typing, setTyping] = useState(false);

  const room = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const coverTilt = useRef<HTMLSpanElement>(null);
  const coverShade = useRef<HTMLSpanElement>(null);
  const hand = useRef<Sway | null>(null);
  const asked = useRef(false);
  const grip = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const sheetRef = useRef<HTMLCanvasElement>(null);
  const coverRef = useRef<HTMLCanvasElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const mine = useRef<Card | null>(null);

  const writing = step === 'to' || step === 'wish' || step === 'from';
  /** what the card shows now */
  const shown: Wish = step === 'got' && got ? got : writing ? wish : { ...wish, to: wish.to.trim() || 'you', wish: wish.wish.trim(), from: wish.from.trim() };

  // a card that came by link opens by itself
  useEffect(() => {
    const read = () => {
      const arrived = unpack(window.location.hash);
      if (!arrived) return;
      setGot({ ...arrived, to: arrived.to || 'you' });
      setStep('got');
      setNote(false);
      setOpen(true);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  // the cover is a card too, swaying a little, with the light drifting over it
  useEffect(() => {
    if (open || !coverRef.current || !coverTilt.current) return;
    const quiet = card(coverRef.current, cardFamily());
    quiet.set(SAMPLE);
    const swing = sway(coverTilt.current, coverShade.current, quiet, -1.2);
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') swing.lean((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      swing.stop();
      quiet.stop();
    };
  }, [open]);

  // the room's own card: it sways, leans to the hand or the tilt of the phone, and can be turned with a finger
  useEffect(() => {
    if (!open || !sheetRef.current || !tilt.current) return;
    const made = card(sheetRef.current, cardFamily());
    const swing = sway(tilt.current, shadeRef.current, made);
    mine.current = made;
    hand.current = swing;
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') swing.lean((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    // however the phone is held is level: only a change of the hand turns the card
    let level: { gamma: number; beta: number } | null = null;
    const turn = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      level ??= { gamma: e.gamma, beta: e.beta };
      level.gamma += (e.gamma - level.gamma) * 0.006;
      level.beta += (e.beta - level.beta) * 0.006;
      swing.lean((e.gamma - level.gamma) / 18, (e.beta - level.beta) / 18);
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('deviceorientation', turn);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('deviceorientation', turn);
      swing.stop();
      made.stop();
      if (mine.current === made) mine.current = null;
      if (hand.current === swing) hand.current = null;
    };
  }, [open]);

  // the card keeps nearly still under the pen
  useEffect(() => {
    hand.current?.ease(writing ? 0.35 : 1);
  }, [open, writing]);

  // the words lie on the card itself as they are written
  useEffect(() => {
    if (!open) return;
    mine.current?.set(shown, writing ? (step as Field) : null);
    // `shown` is made anew on every render from these
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step, wish.to, wish.wish, wish.from, got]);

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

  // the room keeps to the part of the screen still seen; on a phone the card keeps one size while
  // it is written on, high enough that the keyboard never covers it
  useEffect(() => {
    if (!open) return;
    const view = window.visualViewport;
    const fit = () => {
      const el = room.current;
      if (!el) return;
      const height = view ? view.height : window.innerHeight;
      el.style.height = `${height}px`;
      el.style.top = `${view ? view.offsetTop : 0}px`;
      const full = window.innerHeight;
      const wide = el.clientWidth;
      let tall: number;
      let top: number;
      if (isTouch()) {
        // written on, the card is as wide as the phone, and the room looks at the line being written
        tall = writing ? Math.min((wide - 40) * 1.4, full * 0.86) : Math.min(full * 0.6, (wide - 44) * 1.4);
        const eye = (48 + full * 0.46) / 2;
        top = Math.max(48, Math.round(full * 0.06));
        if (step === 'wish') top = Math.min(top, Math.round(eye - tall * 0.493));
        if (step === 'from') top = Math.min(top, Math.round(eye - tall * 0.9));
      } else {
        tall = Math.min(height - 268, 660, (wide - 48) * 1.4);
        top = Math.max(56, Math.round((height - tall - 210) / 2));
      }
      tall = Math.max(220, Math.floor(tall));
      el.style.setProperty('--tall', `${tall}px`);
      el.style.setProperty('--wide', `${Math.floor(tall / 1.4)}px`);
      el.style.setProperty('--top', `${top}px`);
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
  }, [open, writing, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // close only reads setters
     
  }, [open]);

  /**
   * A phone tells how it is held only after it is asked, inside a tap. It asks in a window of its own that
   * takes the keyboard away, so never while someone is writing.
   */
  function askTilt() {
    if (asked.current) return;
    asked.current = true;
    const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission;
    if (typeof ask === 'function') void ask.call(DeviceOrientationEvent).catch(() => undefined);
  }

  function begin() {
    // the field has to take the focus inside this very tap, or a phone will not raise its keyboard
    flushSync(() => {
      setWish({ to: '', wish: STEM, from: '' });
      setStep('wish');
      setCopied(false);
      setNote(false);
      setOpen(true);
    });
    write();
  }

  function close() {
    setOpen(false);
    setNote(false);
    // a card that was read does not open again by itself
    if (window.location.hash) history.replaceState(null, '', window.location.pathname + window.location.search);
    setGot(null);
    setStep('wish');
  }

  function type(e: ChangeEvent<HTMLInputElement>) {
    if (!writing) return;
    const key = step as Field;
    const typed = key === 'wish' ? own(e.target.value) : e.target.value;
    setWish((w) => ({ ...w, [key]: tidy(typed, LIMITS[key]) }));
  }

  /**
   * Brings the keyboard back, inside a tap. A phone can put its keyboard away and still call the field
   * focused: then asking for the focus again does nothing, so the field lets go of it first.
   */
  function write() {
    const el = field.current;
    if (!el) return;
    const view = window.visualViewport;
    if (document.activeElement === el && isTouch() && view && view.height > window.innerHeight * 0.82) el.blur();
    el.focus({ preventScroll: true });
    // the words grow at their end: the card shows no place in the middle to write
    el.setSelectionRange(el.value.length, el.value.length);
  }

  function take(e: ReactPointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button > 0) return;
    grip.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function turnIt(e: ReactPointerEvent<HTMLDivElement>) {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    const x = e.clientX - g.x;
    const y = e.clientY - g.y;
    if (!g.moved && Math.hypot(x, y) < 8) return;
    g.moved = true;
    hand.current?.hold({ x, y });
  }

  function letGo(e: ReactPointerEvent<HTMLDivElement>) {
    if (grip.current?.id === e.pointerId) hand.current?.hold(null);
  }

  /** A tap, not a turn: the card gives a little, and goes on being written. */
  function tap(e: ReactMouseEvent<HTMLDivElement>) {
    const turned = grip.current?.moved;
    grip.current = null;
    if (turned) return;
    const box = e.currentTarget.getBoundingClientRect();
    hand.current?.nudge(((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1);
    if (writing) write();
    else askTilt();
  }

  const said = wish.wish.trim().length > 0 && wish.wish.trim() !== STEM.trim();
  const canGo = step === 'wish' ? said : true;

  function next(e?: FormEvent) {
    e?.preventDefault();
    if (!writing || !canGo) return;
    const at = FIELDS.indexOf(step as Field);
    if (at < FIELDS.length - 1) {
      setStep(FIELDS[at + 1]);
      write();
    } else {
      field.current?.blur();
      askTilt();
      setStep('ready');
    }
  }

  function back() {
    if (step === 'ready' || step === 'sent') {
      flushSync(() => setStep('wish'));
      write();
      return;
    }
    const at = FIELDS.indexOf(step as Field);
    if (at > 0) setStep(FIELDS[at - 1]);
    write();
  }

  function link(): string {
    return `${window.location.origin}${window.location.pathname}#${pack(shown)}`;
  }

  async function send() {
    const url = link();
    const text = wish.to.trim() ? `${wish.to.trim()}, this is for you.` : 'this is for you.';
    if (touch && typeof navigator.share === 'function') {
      try {
        await navigator.share({ text, url });
        setStep('sent');
      } catch {
        // the sheet was closed: the card stays ready
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
      window.prompt('copy the link', url);
    }
    setStep('sent');
  }

  async function keep() {
    const made = mine.current;
    if (!made) return;
    try {
      const blob = await made.picture();
      const name = 'soft-church-007-card.jpg';
      const file = new File([blob], name, { type: 'image/jpeg' });
      if (touch && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch(() => undefined);
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch {
      // nothing to keep on this device
    }
  }

  const quiet = { opacity: 0.6 };
  const pill = { background: PAPER, color: '#1c1b1a' };
  const ghost = 'min-h-11 cursor-pointer rounded-full border border-current/30 px-[18px] text-nav';
  const under = 'min-h-9 cursor-pointer underline decoration-current/30 underline-offset-2';
  const ask =
    step === 'wish' ? 'what do you wish them?' : step === 'to' ? 'who is it for?' : step === 'from' ? 'sign it.' : '';
  const full = writing && Array.from(wish[step as Field]).length >= LIMITS[step as Field];
  const hint = full
    ? 'the line is full.'
    : touch && !typing
      ? 'tap the card to go on writing.'
      : step === 'wish'
        ? 'finish the sentence, or write your own.'
        : step === 'to'
          ? 'write their name.'
          : 'your name, or leave it unsigned.';
  const theirs = wish.to.trim();
  const near = touch && writing;

  const roomLayer =
    open && mounted
      ? createPortal(
          <div
            ref={room}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-x-0 top-0 z-[100] h-[100dvh] overflow-hidden"
            // a phone's keyboard shrinks the room to the part still seen; the table carries on below it
            style={{ background: ROOM, color: PAPER, boxShadow: `0 0 0 200vmax ${TABLE}` }}
          >
            <button type="button" onClick={close} className="absolute top-2 right-3 z-20 min-h-11 cursor-pointer rounded-full px-4 text-meta opacity-80 hover:opacity-100" style={near ? { background: 'rgba(43,39,35,0.82)' } : undefined}>
              close
            </button>

            <form onSubmit={next} autoComplete="off" className="absolute inset-0">
              <div className="absolute inset-x-0 flex flex-col items-center" style={{ top: 'var(--top, 56px)', transition: 'top 0.6s cubic-bezier(0.3, 0, 0.2, 1)' }}>
              <div className="relative" style={{ width: 'var(--wide, 300px)', height: 'var(--tall, 420px)', transition: 'width 0.5s ease, height 0.5s ease' }}>
                <div ref={shadeRef} aria-hidden="true" className="absolute inset-[5%]" style={{ ...CARD_SHADOW, willChange: 'transform' }} />
                <div
                  ref={tilt}
                  className={`absolute inset-0 touch-none select-none ${writing ? 'cursor-text' : 'cursor-grab active:cursor-grabbing'}`}
                  style={{ willChange: 'transform', WebkitTapHighlightColor: 'transparent' }}
                  onPointerDown={take}
                  onPointerMove={turnIt}
                  onPointerUp={letGo}
                  onPointerCancel={letGo}
                  // the field keeps the keyboard while the card is touched
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={tap}
                >
                  <canvas ref={sheetRef} aria-hidden="true" className="block h-full w-full" style={{ background: PAPER }} />
                </div>
                <p className="sr-only" aria-live="polite">
                  for {shown.to}. {shown.wish} {shown.from}
                </p>
              </div>

              <div className={near ? 'hidden' : 'relative mt-6 flex w-full flex-col items-center gap-2 px-4 text-center'} style={{ minHeight: 170 }}>
                {writing && !near && (
                  <>
                    <label htmlFor="send-it-on-field" key={step} className="block text-nav tracking-wide" style={{ animation: 'sc-card-in 0.8s ease both' }}>
                      {ask}
                    </label>
                    <span className="text-meta leading-7" style={quiet}>
                      {hint}
                    </span>
                    <div className="mt-1 flex items-center gap-4">
                      {step !== 'wish' && (
                        <button type="button" onClick={back} className={`${under} text-meta`} style={quiet}>
                          back
                        </button>
                      )}
                      <button type="submit" disabled={!canGo} className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav disabled:cursor-default disabled:opacity-40" style={pill}>
                        {step === 'from' ? 'done' : 'next'}
                      </button>
                    </div>
                  </>
                )}

                {step === 'ready' && (
                  <div className="flex flex-col items-center gap-3" style={{ animation: 'sc-card-in 1s ease both' }}>
                    <p className="text-nav tracking-wide">it is written. now send it on.</p>
                    <div className="flex flex-wrap justify-center gap-3">
                      <button type="button" onClick={send} className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav" style={pill}>
                        {!touch ? 'copy the link' : theirs ? `send it to ${theirs}` : 'send it'}
                      </button>
                      <button type="button" onClick={keep} className={ghost}>
                        save as a picture
                      </button>
                    </div>
                    <button type="button" onClick={back} className={`${under} text-meta`} style={quiet}>
                      change the words
                    </button>
                  </div>
                )}

                {step === 'sent' && (
                  <div className="flex flex-col items-center gap-3" style={{ animation: 'sc-card-in 1s ease both' }}>
                    <p role="status" className="text-[26px] leading-tight font-light">
                      {copied ? 'the link is copied.' : 'sent.'}
                    </p>
                    <p className="text-base" style={{ opacity: 0.75 }}>
                      {copied ? `paste it to ${theirs || 'them'}. only they need to see it.` : 'nothing was kept here. it is theirs now.'}
                    </p>
                    <div className="mt-1 flex flex-wrap justify-center gap-3">
                      <button type="button" onClick={begin} className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav" style={pill}>
                        write another
                      </button>
                      <button type="button" onClick={keep} className={ghost}>
                        save as a picture
                      </button>
                    </div>
                    <Source note={note} setNote={setNote} under={under} />
                  </div>
                )}

                {step === 'got' && (
                  <div className="flex flex-col items-center gap-3" style={{ animation: 'sc-card-in 1.6s ease 0.6s both' }}>
                    <p className="text-nav tracking-wide">{shown.from ? `${shown.from} wrote this for you.` : 'someone wrote this for you.'}</p>
                    <span className="text-meta" style={quiet}>
                      {touch ? 'turn it with a finger: the light moves.' : 'take it and turn it: the light moves.'}
                    </span>
                    <div className="mt-1 flex flex-wrap justify-center gap-3">
                      <button type="button" onClick={begin} className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav" style={pill}>
                        send one on
                      </button>
                      <button
                        type="button"
                        onClick={keep}
                        className={ghost}
                      >
                        keep it as a picture
                      </button>
                    </div>
                    <Source note={note} setNote={setNote} under={under} />
                  </div>
                )}
              </div>
              </div>

              {/* the field itself is never seen: the card shows its words. it lies flat, where the eye is, and does not move with the card */}
              {writing && (
                <input
                  ref={field}
                  id="send-it-on-field"
                  type="text"
                  value={wish[step as Field]}
                  onChange={type}
                  onFocus={() => setTyping(true)}
                  onBlur={() => setTyping(false)}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint={step === 'from' ? 'done' : 'next'}
                  aria-label={ask}
                  aria-describedby="send-it-on-kept"
                  className="pointer-events-none absolute top-[120px] left-6 block h-8 w-40 border-0 bg-transparent text-[16px] outline-none"
                  style={{ opacity: 0 }}
                />
              )}
              <span id="send-it-on-kept" className="sr-only">
                nothing you write is kept here. the words travel only inside the link you send.
              </span>

              {/* on a phone the question sits right above the keyboard */}
              {near && (
                <div
                  className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 px-5 pt-3 pb-3"
                  style={{ background: TABLE, boxShadow: '0 -10px 24px rgba(20,17,15,0.55)' }}
                >
                  <label htmlFor="send-it-on-field" className="flex min-w-0 flex-col text-left">
                    <span className="text-nav">{ask}</span>
                    <span className="text-meta" style={quiet}>
                      {hint}
                    </span>
                  </label>
                  <div className="flex shrink-0 items-center gap-4">
                    {step !== 'wish' && (
                      <button type="button" onClick={back} className={`${under} text-meta`} style={quiet}>
                        back
                      </button>
                    )}
                    <button type="submit" disabled={!canGo} className="min-h-11 cursor-pointer rounded-full px-[22px] text-nav disabled:cursor-default disabled:opacity-40" style={pill}>
                      {step === 'from' ? 'done' : 'next'}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>,
          document.body,
        )
      : null;

  return (
    <article className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,480px)_minmax(280px,1fr)] md:items-start md:gap-16">
      <style>{`
        @keyframes sc-card-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
      `}</style>

      <div className="flex min-w-0 flex-col gap-3">
        <button
          type="button"
          onClick={begin}
          aria-label={`begin · ${title}`}
          className="group relative flex aspect-[3/4] w-full cursor-pointer items-center justify-center overflow-hidden"
          style={{ background: ROOM, color: PAPER }}
        >
          <span className="relative block w-[60%] -translate-y-[5%]" style={{ aspectRatio: '5 / 7' }}>
            <span ref={coverShade} className="absolute inset-[5%] block" style={CARD_SHADOW} />
            <span ref={coverTilt} className="absolute inset-0 block" style={{ willChange: 'transform' }}>
              <canvas ref={coverRef} aria-hidden="true" className="block h-full w-full" style={{ background: PAPER }} />
            </span>
          </span>
          <span className="absolute inset-x-0 bottom-7 text-center text-nav opacity-60 transition-opacity group-hover:opacity-90">
            {touch ? 'tap to write one' : 'click to write one'}
          </span>
        </button>
        <div className="flex min-h-11 w-full items-center justify-between gap-3 text-meta">
          <span className="text-muted">one wish, in gold, for one person. write it, and send it on.</span>
        </div>
      </div>

      <div className="flex max-w-[460px] flex-col gap-8 md:sticky md:top-10 md:self-start md:pt-2">
        {intro}

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={begin} className="min-h-11 cursor-pointer rounded-full bg-fg px-[22px] text-nav text-bg">
              write a card
            </button>
            <span className={`${chip} pointer-events-none flex items-center border-transparent px-0 text-muted`}>it takes a minute</span>
          </div>
          <p className="text-meta text-muted">{SEND_IT_ON_NOTE}</p>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-5 text-base text-body">
          <p className="text-meta text-muted">how it goes</p>
          <p>
            think of one person. write one thing you wish them for the year that is coming, then their name. the words are pressed into the paper in
            gold. you get a link: send it to them, and only to them.
          </p>
          <p>when they open it, the card is theirs. they can turn it with a finger, and the light moves on the gold. and they can write one for someone else.</p>
        </div>

        <WitnessForm id="send-it-on-witness" />
      </div>
      {roomLayer}
    </article>
  );
}

function Source({ note, setNote, under }: { note: boolean; setNote: (on: boolean) => void; under: string }) {
  return (
    <div className="flex min-h-9 max-w-[420px] items-center text-meta" style={{ opacity: 0.7 }}>
      {note ? (
        <span>
          {SOURCE.verse} · {SOURCE.reference}
        </span>
      ) : (
        <button type="button" onClick={() => setNote(true)} className={under}>
          where is this from
        </button>
      )}
    </div>
  );
}
