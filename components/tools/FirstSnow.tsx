'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { FlipState, PageFlip } from 'page-flip/dist/js/page-flip.module.js';
import {
  FIRST_SNOW_NOTE,
  FIRST_SNOW_PDF,
  PAGES,
  COVER_PAPER,
  PAGE_RATIO,
  ROOM_LIGHT,
  SNOW_FAR,
  SNOW_NEAR,
  snowSound,
  snowfall,
  type SnowSound,
} from '@/lib/first-snow';
import { Silence } from '../Sound';
import { WitnessForm } from '../WitnessForm';

const COUNT = PAGES.length;
const LIGHT = '#f4f2ee';
const chip =
  'inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-[18px] text-nav';

/** The inside of the library that decides whether a dragged page turns or falls back. */
interface FlipHand {
  calc: { getPosition(): { x: number; y: number }; getCorner(): 'top' | 'bottom'; getDirection(): number } | null;
  getBoundsRect(): { pageWidth: number; height: number };
  animateFlippingTo(from: { x: number; y: number }, to: { x: number; y: number }, turned: boolean): void;
  stopMove(): void;
}

const noSubscribe = () => () => {};
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
const wantsCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad2 = (n: number) => String(n).padStart(2, '0');

/** What makes the white cover a thing: a crease by the spine, an edge, light falling across the paper. */
const COVER_SHEEN = `
  box-shadow: inset 0 0 0 1px rgba(60, 48, 36, .1);
  background:
    linear-gradient(to right, rgba(60, 48, 36, .13) 0, rgba(60, 48, 36, 0) 1.4%, rgba(60, 48, 36, .16) 3.1%, rgba(255, 255, 255, .5) 3.7%, rgba(255, 255, 255, 0) 6%),
    linear-gradient(112deg, rgba(255, 255, 255, .22) 0%, rgba(255, 255, 255, 0) 45%, rgba(60, 48, 36, .05) 100%);
`;

/**
 * The room's own rules. No animated blur: phones cannot afford it.
 * Pages darken a little toward the spine when two lie open side by side.
 */
const ROOM_CSS = `
  @keyframes sc-snow-in { from { opacity: 0; transform: scale(.965) } to { opacity: 1; transform: none } }
  .sc-snow-book { opacity: 0 }
  .sc-snow-book.sc-snow-ready { animation: sc-snow-in 2.4s cubic-bezier(.2, .7, .2, 1) both }
  .sc-snow-shift { transition: transform 1.1s cubic-bezier(.45, .05, .2, 1) }
  .sc-snow-shift .stf__parent { touch-action: none }
  .sc-snow-page { background: #f2eee6; overflow: hidden }
  .sc-snow-page.sc-snow-cover { background: ${COVER_PAPER} }
  .sc-snow-page.sc-snow-cover, .sc-snow-page.sc-snow-back { box-shadow: 0 22px 60px rgba(0, 0, 0, .55) }
  .sc-snow-cover::before { content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none; ${COVER_SHEEN} }
  .sc-snow-page img { display: block; width: 100%; height: 100%; object-fit: contain; user-select: none; -webkit-user-drag: none; pointer-events: none }
  .sc-snow-spread .sc-snow-left::after, .sc-snow-spread .sc-snow-right::after { content: ""; position: absolute; inset: 0; pointer-events: none }
  .sc-snow-spread .sc-snow-left::after { background: linear-gradient(to left, rgba(40, 30, 20, .16), rgba(40, 30, 20, 0) 9%) }
  .sc-snow-spread .sc-snow-right::after { background: linear-gradient(to right, rgba(40, 30, 20, .13), rgba(40, 30, 20, 0) 7%) }
  .sc-snow-spread .sc-snow-cover::after, .sc-snow-spread .sc-snow-back::after { background: none }
  .sc-snow-shift { position: relative }
  .sc-snow-shift > div { position: relative; z-index: 1 }
  .sc-snow-edge { display: none; position: absolute; pointer-events: none; transform-origin: 0 0; transition: width .7s ease, height .7s ease, transform .7s ease }
  .sc-snow-alone .sc-snow-edge { display: block }
  .sc-snow-edge-r { left: 100%; top: 0; height: 100%; width: var(--snow-thick, 8px); transform: skewY(45deg); background: repeating-linear-gradient(to right, #ebe6dc 0, #ebe6dc 1.4px, #c9c2b4 1.4px, #c9c2b4 2px) }
  .sc-snow-edge-b { top: 100%; left: 0; width: 100%; height: var(--snow-thick, 8px); transform: skewX(45deg); background: repeating-linear-gradient(to bottom, #dcd6ca 0, #dcd6ca 1.4px, #b5ae9f 1.4px, #b5ae9f 2px) }
  .sc-snow-edge-s { inset: 0; transform: translate(var(--snow-thick, 8px), var(--snow-thick, 8px)); box-shadow: 0 22px 54px rgba(0, 0, 0, .62) }
  .sc-snow-alone .sc-snow-page:not(.sc-snow-cover)::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(to right, rgba(40, 30, 20, .24), rgba(40, 30, 20, .06) 4%, rgba(40, 30, 20, 0) 10%) }
  @media (prefers-reduced-motion: reduce) {
    .sc-snow-book.sc-snow-ready { animation-duration: .01s }
    .sc-snow-shift { transition-duration: .01s }
  }
`;

/** `intro` is the object's own words; the book opens over the whole page, in a dark room where it snows. */
export function FirstSnow({ title, intro }: { title: string; intro: ReactNode }) {
  const touch = useSyncExternalStore(noSubscribe, isTouch, () => false);
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [sound, setSound] = useState(true);

  const far = useRef<HTMLCanvasElement>(null);
  const near = useRef<HTMLCanvasElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const shift = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const prev = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const notes = useRef<HTMLDivElement>(null);
  const turn = useRef<{ next: () => void; prev: () => void } | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const voice = useRef<SnowSound | null>(null);

  /** Sound needs a gesture to be allowed; both ways in are a click. */
  function wake() {
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume().catch(() => undefined);
    } catch {
      audio.current = null;
    }
  }

  function openBook() {
    if (sound) wake();
    setOpen(true);
  }

  function toggleSound() {
    if (!sound) wake();
    setSound((on) => !on);
  }

  function close() {
    setOpen(false);
    setReady(false);
  }

  // the room has its own sound while the book is open: air, a chord, a note now and then
  useEffect(() => {
    const ctx = audio.current;
    if (!open || !sound || !ctx) return;
    const room = snowSound(ctx);
    voice.current = room;
    // a phone pauses sound when the page is left; bring it back with the page
    const rouse = () => {
      if (!document.hidden && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', rouse);
    return () => {
      document.removeEventListener('visibilitychange', rouse);
      room.end();
      if (voice.current === room) voice.current = null;
    };
  }, [open, sound]);

  useEffect(
    () => () => {
      void audio.current?.close().catch(() => undefined);
    },
    [],
  );

  // and in the room: far snow behind the book, a few near flakes in front of it
  useEffect(() => {
    if (!open) return;
    const calm = wantsCalm();
    const stops = [
      far.current ? snowfall(far.current, SNOW_FAR, calm) : null,
      near.current ? snowfall(near.current, SNOW_NEAR, calm) : null,
    ];
    return () => stops.forEach((stop) => stop?.());
  }, [open]);

  // nothing else on the page should move while the room is open
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = 'hidden';
    room.current?.focus();
    return () => {
      html.style.overflow = before;
    };
  }, [open]);

  // the book itself
  useEffect(() => {
    if (!open) return;
    const stageEl = stage.current;
    const shiftEl = shift.current;
    const mountEl = mount.current;
    if (!stageEl || !shiftEl || !mountEl) return;

    const calm = wantsCalm();
    let alive = true;
    let Flip: typeof PageFlip | null = null;
    let flip: PageFlip | null = null;
    let single = false;
    let current = 0;
    let state: FlipState = 'read';
    let timer = 0;
    let shown = '';
    const firstWords = isTouch() ? 'swipe, or drag a corner.' : 'drag a corner, or use the arrows.';

    const space = () => {
      const style = getComputedStyle(stageEl);
      const w = stageEl.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const under = notes.current ? notes.current.offsetHeight + parseFloat(style.rowGap || '0') : 0;
      const h = stageEl.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - under;
      return { w: Math.max(w, 120), h: Math.max(h, 90) };
    };
    // a phone held upright, or any tall window, shows one page at a time
    const wantsSingle = (s: { w: number; h: number }) => s.w < 720 || s.w / s.h < 1.1;

    const size = () => {
      const s = space();
      // alone, the book is a little smaller than the room, so its edges and the dark around it can be seen
      const width = Math.floor(
        single ? Math.min(s.w * 0.86, s.h * 0.95 * PAGE_RATIO) : Math.min(s.w, s.h * PAGE_RATIO * 2),
      );
      shiftEl.style.width = `${width}px`;
      if (notes.current) notes.current.style.width = `${width}px`;
      const book = mountEl.firstElementChild as HTMLElement | null;
      if (book) {
        // the library pins its own limits on the book; the room decides the size here
        book.style.width = `${width}px`;
        book.style.minWidth = '0';
        book.style.minHeight = '0';
        book.style.maxWidth = 'none';
      }
    };

    const paint = () => {
      const alone = single || current === 0 || current >= COUNT - 1;
      if (count.current) {
        count.current.textContent = alone
          ? pad2(Math.min(current, COUNT - 1) + 1)
          : `${pad2(current + 1)}–${pad2(current + 2)}`;
      }
      if (prev.current) prev.current.disabled = current === 0;
      if (next.current) next.current.disabled = current >= COUNT - 1;
      // a closed book lies in the middle of the room; it slides over as it opens
      const moving = state === 'flipping' || state === 'user_fold';
      const x = single || moving ? 0 : current === 0 ? -25 : current >= COUNT - 1 ? 25 : 0;
      shiftEl.style.transform = `translateX(${x}%)`;
      // the pages still to come show as the book's thickness, and it thins as they are turned
      const rest = 1 - Math.min(current, COUNT - 1) / (COUNT - 1);
      shiftEl.style.setProperty('--snow-thick', `${(4 + 8 * rest).toFixed(1)}px`);

      // what the open pages say, in type a phone can read
      const open = alone ? [Math.min(current, COUNT - 1)] : [current, current + 1];
      const key = open.join('-');
      const box = notes.current;
      if (box && key !== shown) {
        shown = key;
        box.style.gridTemplateColumns = `repeat(${open.length}, minmax(0, 1fr))`;
        box.replaceChildren(
          ...open.map((i) => {
            const line = document.createElement('p');
            line.textContent = i === 0 ? firstWords : PAGES[i].note;
            return line;
          }),
        );
        if (!calm) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease' });
      }
    };

    const build = () => {
      if (!Flip) return;
      flip?.destroy();
      flip = null;
      const book = document.createElement('div');
      PAGES.forEach((p, i) => {
        const leaf = document.createElement('div');
        leaf.className = [
          'sc-snow-page',
          i % 2 ? 'sc-snow-left' : 'sc-snow-right',
          i === 0 ? 'sc-snow-cover' : '',
          i === COUNT - 1 ? 'sc-snow-back' : '',
        ].join(' ');
        const img = document.createElement('img');
        img.src = p.src;
        img.alt = p.alt;
        img.draggable = false;
        img.decoding = 'async';
        leaf.appendChild(img);
        book.appendChild(leaf);
      });
      mountEl.replaceChildren(book);

      single = wantsSingle(space());
      shiftEl.classList.toggle('sc-snow-spread', !single);
      shiftEl.classList.toggle('sc-snow-alone', single);
      size();
      flip = new Flip(book, {
        width: 592,
        height: 840,
        size: 'stretch',
        // the room, not the library, chooses between one page and two
        minWidth: single ? 6000 : 60,
        maxWidth: 6000,
        minHeight: 40,
        maxHeight: 6000,
        usePortrait: single,
        showCover: true,
        startPage: current,
        flippingTime: calm ? 350 : 1150,
        maxShadowOpacity: 0.42,
        drawShadow: true,
        // the room does not scroll, so a finger on the book always turns a page
        mobileScrollSupport: false,
        swipeDistance: 24,
        showPageCorners: !calm,
      });
      flip.loadFromHTML(book.querySelectorAll<HTMLElement>('.sc-snow-page'));
      // the covers stay stiff, as the library makes them: they swing open whole, like a cover should
      // the library only turns a page dragged past the spine; half way is enough for a thumb
      const hand = (flip as unknown as { flipController?: FlipHand }).flipController;
      if (hand && typeof hand.animateFlippingTo === 'function' && typeof hand.getBoundsRect === 'function') {
        const one = single;
        hand.stopMove = function stopMove() {
          if (!this.calc) return;
          const at = this.calc.getPosition();
          const rect = this.getBoundsRect();
          const y = this.calc.getCorner() === 'bottom' ? rect.height : 0;
          const turned = at.x <= rect.pageWidth * (one ? 0.5 : 0.3);
          this.animateFlippingTo(at, { x: turned ? -rect.pageWidth : rect.pageWidth, y }, turned);
        };
      }
      size();
      flip.update();
      flip.on('flip', (event) => {
        current = event.data;
        paint();
      });
      flip.on('changeState', (event) => {
        if (event.data === 'flipping' && state !== 'flipping') {
          const back = hand?.calc?.getDirection() === 1;
          const cover = back
            ? current === 1 || (!single && current >= COUNT - 1)
            : current === 0 || (!single && current === COUNT - 3);
          voice.current?.turn(cover);
        }
        state = event.data;
        paint();
      });
      state = 'read';
      // two pages open on the left one: after a turn of the phone the count follows the book
      current = flip.getCurrentPageIndex();
      paint();
    };

    const onResize = () => {
      if (!flip) return;
      if (wantsSingle(space()) !== single) {
        window.clearTimeout(timer);
        timer = window.setTimeout(build, 120);
      } else {
        size();
        flip.update();
      }
    };
    const watch = new ResizeObserver(onResize);
    watch.observe(stageEl);

    // a quick tap: the library waits for a longer touch, so a tap would do nothing on a phone
    let down: { x: number; y: number; at: number } | null = null;
    const onTouchStart = (event: TouchEvent) => {
      const t = event.changedTouches[0];
      down = t ? { x: t.clientX, y: t.clientY, at: performance.now() } : null;
    };
    const onTouchEnd = (event: TouchEvent) => {
      const t = event.changedTouches[0];
      const from = down;
      down = null;
      const book = mountEl.firstElementChild;
      if (!t || !from || !flip || !book || state !== 'read') return;
      if (performance.now() - from.at > 240 || Math.hypot(t.clientX - from.x, t.clientY - from.y) > 10) return;
      const rect = book.getBoundingClientRect();
      const across = (t.clientX - rect.left) / rect.width;
      const corner = t.clientY - rect.top < rect.height / 2 ? 'top' : 'bottom';
      if (across < (single ? 0.3 : 0.5)) flip.flipPrev(corner);
      else flip.flipNext(corner);
    };
    mountEl.addEventListener('touchstart', onTouchStart, { passive: true });
    mountEl.addEventListener('touchend', onTouchEnd);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
      } else if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        flip?.flipNext('top');
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        flip?.flipPrev('top');
      }
    };
    window.addEventListener('keydown', onKey);

    turn.current = { next: () => flip?.flipNext('top'), prev: () => flip?.flipPrev('top') };

    void import('page-flip/dist/js/page-flip.module.js').then((module) => {
      if (!alive) return;
      Flip = module.PageFlip;
      build();
      // the book comes out of the dark once its cover is there
      const cover = new Image();
      const show = () => alive && setReady(true);
      cover.onload = show;
      cover.onerror = show;
      cover.src = PAGES[0].src;
    });

    return () => {
      alive = false;
      window.clearTimeout(timer);
      watch.disconnect();
      mountEl.removeEventListener('touchstart', onTouchStart);
      mountEl.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKey);
      turn.current = null;
      flip?.destroy();
      mountEl.replaceChildren();
    };
  }, [open]);

  const arrow = 'grid h-11 w-11 cursor-pointer place-items-center rounded-full opacity-70 hover:opacity-100 disabled:cursor-default disabled:opacity-20';

  const roomLayer =
    open && mounted
      ? createPortal(
          <div
            ref={room}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className="fixed inset-0 z-[100] flex flex-col overflow-hidden outline-none"
            style={{ backgroundColor: '#0b0a0a', backgroundImage: ROOM_LIGHT, color: LIGHT }}
          >
            <style>{ROOM_CSS}</style>
            <canvas ref={far} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />

            <div
              ref={stage}
              className="relative z-[1] flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-4 px-2 pt-4 pb-1 sm:px-10 sm:pt-8 [@media(max-height:480px)]:gap-2 [@media(max-height:480px)]:pt-2"
            >
              <div className={ready ? 'sc-snow-book sc-snow-ready' : 'sc-snow-book'}>
                <div ref={shift} className="sc-snow-shift">
                  <div ref={mount} />
                  {/* a book held alone has a body: the shade under it, the edge of its pages to the right and below */}
                  <i aria-hidden="true" className="sc-snow-edge sc-snow-edge-s" />
                  <i aria-hidden="true" className="sc-snow-edge sc-snow-edge-r" />
                  <i aria-hidden="true" className="sc-snow-edge sc-snow-edge-b" />
                </div>
              </div>
              <div
                ref={notes}
                aria-live="polite"
                className="grid h-[54px] max-w-full shrink-0 items-start gap-x-6 overflow-hidden px-2 text-center text-meta leading-[18px] opacity-60 [@media(max-height:480px)]:h-[36px]"
              />
            </div>

            <canvas ref={near} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[3] h-full w-full" />

            <div
              className="relative z-[4] grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-1 text-meta"
              style={{
                paddingLeft: 'max(16px, env(safe-area-inset-left))',
                paddingRight: 'max(16px, env(safe-area-inset-right))',
                paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
              }}
            >
              <div className="flex items-center gap-4 justify-self-start">
                <a href={FIRST_SNOW_PDF} download="first-snow.pdf" className="flex min-h-11 items-center opacity-60">
                  pdf ↓
                </a>
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-pressed={sound}
                  className={`min-h-11 cursor-pointer hover:opacity-100 ${sound ? 'opacity-60' : 'line-through opacity-40'}`}
                >
                  sound
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button ref={prev} type="button" onClick={() => turn.current?.prev()} aria-label="previous page" className={arrow}>
                  <svg viewBox="0 0 18 18" aria-hidden="true" className="h-[18px] w-[18px] fill-none stroke-current">
                    <path d="M11 3 5 9l6 6" />
                  </svg>
                </button>
                <span className="min-w-[9ch] text-center tabular-nums tracking-widest">
                  <span ref={count}>01</span>
                  <span className="opacity-40"> / {COUNT}</span>
                </span>
                <button ref={next} type="button" onClick={() => turn.current?.next()} aria-label="next page" className={arrow}>
                  <svg viewBox="0 0 18 18" aria-hidden="true" className="h-[18px] w-[18px] fill-none stroke-current">
                    <path d="m7 3 6 6-6 6" />
                  </svg>
                </button>
              </div>
              <button type="button" onClick={close} className="min-h-11 cursor-pointer justify-self-end opacity-60 hover:opacity-100">
                close
              </button>
            </div>
            {/* the house music waits outside while the room sounds */}
            {sound ? <Silence /> : null}
          </div>,
          document.body,
        )
      : null;

  return (
    <article className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,480px)_minmax(280px,1fr)] md:items-start md:gap-16">
      <div className="flex min-w-0 flex-col gap-3">
        {/* only the closed book, on the page's own paper; it lifts a little under the hand */}
        <button
          type="button"
          onClick={openBook}
          aria-label={`open · ${title}`}
          className="group block w-full cursor-pointer"
        >
          <style>{`
            .sc-snow-lying { box-shadow: 0 1px 2px rgba(40, 30, 20, .14), 0 14px 34px rgba(40, 30, 20, .16); transition: transform .7s cubic-bezier(.2, .7, .2, 1), box-shadow .7s ease }
            .sc-snow-lying::before { content: ""; position: absolute; inset: 0; pointer-events: none; ${COVER_SHEEN} }
            @media (hover: hover) { .group:hover .sc-snow-lying { transform: translateY(-10px); box-shadow: 0 1px 2px rgba(40, 30, 20, .12), 0 30px 54px rgba(40, 30, 20, .2) } }
            @media (prefers-reduced-motion: reduce) { .sc-snow-lying { transition: none } }
          `}</style>
          <span className="sc-snow-lying relative block w-full" style={{ backgroundColor: COVER_PAPER, aspectRatio: `${PAGE_RATIO}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={PAGES[0].src} alt="" className="block h-full w-full" />
          </span>
        </button>
        <div className="flex min-h-11 w-full items-center text-meta">
          <span className="text-muted">sixteen pages. {touch ? 'tap' : 'click'} the book to open it.</span>
        </div>
      </div>

      <div className="flex max-w-[460px] flex-col gap-8 md:sticky md:top-10 md:self-start md:pt-2">
        {intro}

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openBook}
              className="min-h-11 cursor-pointer rounded-full bg-fg px-[22px] text-nav text-bg"
            >
              open the book
            </button>
            <button type="button" onClick={toggleSound} aria-pressed={sound} className={chip}>
              {sound ? 'with sound' : 'in silence'}
            </button>
            <a href={FIRST_SNOW_PDF} download="first-snow.pdf" className={chip}>
              receive the pdf
            </a>
          </div>
          <p className="text-meta text-muted">{FIRST_SNOW_NOTE}</p>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-5 text-base text-body">
          <p className="text-meta text-muted">inside</p>
          <p>
            nine paintings of snow, from 1811 to 1919. a few quiet lines between them. on the last page, a snowflake to
            fold and cut from one sheet of a4.
          </p>
          <p className="text-meta text-muted">
            to hold it, print the pdf on a4, two pages to a sheet. all paintings are in the public domain.
          </p>
        </div>

        <WitnessForm id="first-snow-witness" />
      </div>
      {roomLayer}
    </article>
  );
}
