'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import {
  DAYS,
  SMALL_THINGS_NOTE,
  THINGS,
  berlinWeek,
  codeLabel,
  drawWeek,
  paintWallpaper,
  storeKey,
  swapDay,
  weekCode,
  weekFromCode,
  weekText,
} from '@/lib/small-things';
import { BlurDot } from '../BlurDot';
import { WitnessForm } from '../WitnessForm';

const INK = '#191817';
const FLIP_MS = 700;
const DEAL_STEP_MS = 90;
const SWAP_MS = 220;
const chip =
  'min-h-11 cursor-pointer rounded-full border border-line px-[18px] text-nav disabled:cursor-default disabled:opacity-50';

/** One light runs across the whole week: each card shows its own slice of it, left to right. */
function paper(i: number): CSSProperties {
  return {
    color: INK,
    backgroundImage: [
      'radial-gradient(130% 55% at 75% 0%, rgba(255, 250, 240, 0.75), rgba(255, 250, 240, 0) 65%)',
      'linear-gradient(90deg, #E5E6E7 0%, #ECEAE5 16%, #F5EFE3 38%, #F6EDDF 52%, #EEE3D3 70%, #E5DACB 86%, #DCD4CA 100%)',
    ].join(', '),
    backgroundSize: '100% 100%, 700% 100%',
    backgroundPosition: `0 0, ${(i / (DAYS.length - 1)) * 100}% 0`,
  };
}

interface Kept {
  code: string;
  done: string[];
}

function readKept(start: string): Kept | null {
  try {
    const raw = window.localStorage.getItem(storeKey(start));
    const parsed = raw ? (JSON.parse(raw) as Kept) : null;
    if (parsed && typeof parsed.code === 'string' && Array.isArray(parsed.done)) return parsed;
  } catch {
    // private windows and blocked storage simply forget
  }
  return null;
}

function writeKept(start: string, kept: Kept) {
  try {
    window.localStorage.setItem(storeKey(start), JSON.stringify(kept));
  } catch {
    // nothing to do
  }
}

interface FirstVisit {
  week: number[] | null;
  done: string[];
  start: string;
  dates: string[];
  today: number;
}

const noSubscribe = () => () => {};
// read once per visit in the browser; the server renders the face-down deck
let firstVisit: FirstVisit | undefined;
function browserFirst(): FirstVisit {
  if (firstVisit) return firstVisit;
  const { start, dates, today } = berlinWeek(Date.now());
  const shared = weekFromCode(new URLSearchParams(window.location.search).get('w'));
  const kept = readKept(start);
  const own = weekFromCode(kept?.code ?? null);
  const week = shared ?? own;
  const done = week && kept && kept.code === weekCode(week) ? kept.done : [];
  firstVisit = { week, done, start, dates, today };
  return firstVisit;
}

function brandFamily(): string {
  return getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
}

/** `intro` is the object's own words; the week lies under them as seven cards. */
export function SmallThings({ title, intro }: { title: string; intro: ReactNode }) {
  const first = useSyncExternalStore(noSubscribe, browserFirst, () => null);
  const [chosen, setChosen] = useState<number[] | null>(null);
  const [doneSet, setDoneSet] = useState<string[] | null>(null);
  const [swapping, setSwapping] = useState<number | null>(null);
  const [dealt, setDealt] = useState(false);
  const [status, setStatus] = useState('');
  const [reduced, setReduced] = useState(false);
  const cards = useRef<(HTMLLIElement | null)[]>([]);
  const timers = useRef<number[]>([]);

  const week = chosen ?? first?.week ?? null;
  const done = useMemo(() => doneSet ?? first?.done ?? [], [doneSet, first]);
  const dates = first?.dates ?? DAYS.map(() => '');
  const today = first?.today ?? -1;
  const start = first?.start ?? '';
  const code = week ? weekCode(week) : null;
  const isDone = (i: number) => Boolean(week && done.includes(`${i}:${week[i]}`));
  const doneCount = week ? DAYS.filter((_, i) => isDone(i)).length : 0;
  // a week that arrives from the address or from this browser is already face up
  const faceUp = Boolean(week) && (dealt || chosen === null);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (!code || !start) return;
    const url = new URL(window.location.href);
    url.searchParams.set('w', code);
    window.history.replaceState(window.history.state, '', url);
    writeKept(start, { code, done });
  }, [code, done, start]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function draw() {
    const wasUp = faceUp;
    setStatus('');
    if (chosen === null && week) setChosen(week); // from now on the cards follow `dealt`
    setDealt(false);
    const reveal = () => {
      setDoneSet([]);
      setChosen(drawWeek());
      // turn the cards over one after another, then bring today into view on a phone
      later(() => setDealt(true), 60);
      later(
        () =>
          cards.current[today]?.scrollIntoView({
            behavior: reduced ? 'auto' : 'smooth',
            inline: 'center',
            block: 'nearest',
          }),
        reduced ? 0 : FLIP_MS + DEAL_STEP_MS * DAYS.length,
      );
    };
    // a new week: the old cards turn face down first
    if (wasUp && !reduced) later(reveal, FLIP_MS + DEAL_STEP_MS * (DAYS.length - 1));
    else reveal();
  }

  function another(i: number) {
    if (!week || swapping !== null) return;
    setStatus('');
    if (reduced) {
      setChosen(swapDay(week, i));
      return;
    }
    setSwapping(i);
    later(() => {
      setChosen(swapDay(week, i));
      setSwapping(null);
    }, SWAP_MS);
  }

  function toggle(i: number) {
    if (!week) return;
    const key = `${i}:${week[i]}`;
    setDoneSet(
      done.includes(key) ? done.filter((k) => k !== key) : [...done.filter((k) => !k.startsWith(`${i}:`)), key],
    );
  }

  async function keep() {
    if (!week) return;
    setStatus('keeping…');
    try {
      await document.fonts.ready;
      const canvas = document.createElement('canvas');
      paintWallpaper(
        canvas,
        week,
        DAYS.map((_, i) => isDone(i)),
        dates,
        today,
        brandFamily(),
      );
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.95),
      );
      const name = `soft-church-003-${weekCode(week)}.jpg`;
      const file = new File([blob], name, { type: 'image/jpeg' });
      const touch = window.matchMedia('(pointer: coarse)').matches;
      if (touch && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'seven small things' }).catch(() => undefined);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      setStatus('kept. set it as your lock screen.');
    } catch (error) {
      console.error(error);
      setStatus('try again.');
    }
  }

  async function copy() {
    if (!week) return;
    try {
      await navigator.clipboard.writeText(weekText(week, dates));
      setStatus('copied.');
    } catch {
      setStatus('could not copy.');
    }
  }

  const actions = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {!week ? (
          <button
            type="button"
            onClick={draw}
            className="min-h-11 cursor-pointer rounded-full bg-fg px-[22px] text-nav text-bg"
          >
            draw a week<span className="sr-only"> · {title}</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={keep}
              disabled={status === 'keeping…'}
              className="min-h-11 cursor-pointer rounded-full bg-fg px-[22px] text-nav text-bg disabled:cursor-default disabled:opacity-60"
            >
              keep as wallpaper
            </button>
            <button type="button" onClick={copy} className={chip}>
              copy
            </button>
            <button type="button" onClick={draw} className={chip}>
              a new week
            </button>
          </>
        )}
      </div>
      <p aria-live="polite" className="min-h-[18px] text-meta text-muted">
        {status}
      </p>
    </div>
  );

  return (
    <article className="flex flex-col gap-10 max-md:gap-8">
      <div className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,520px)_minmax(0,1fr)] md:items-end md:gap-16">
        <div className="flex flex-col gap-8">{intro}</div>
        <div className="hidden md:flex md:justify-end">{actions}</div>
      </div>

      <div className="flex flex-col gap-3">
        <ol
          aria-label="your week"
          className="-mx-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pb-3 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-7 md:overflow-visible md:px-0 md:pb-0"
        >
          {DAYS.map((day, i) => {
            const thing = week ? week[i] : null;
            const isToday = i === today;
            const doneHere = isDone(i);
            const delay = reduced ? 0 : i * DEAL_STEP_MS;
            const face: CSSProperties = { ...paper(i), backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' };
            return (
              <li
                key={day}
                ref={(el) => {
                  cards.current[i] = el;
                }}
                className="w-[64vw] max-w-[270px] shrink-0 snap-center md:w-auto md:max-w-none"
                style={{ perspective: 1000 }}
              >
                <div
                  className="relative aspect-[3/5] w-full"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: faceUp ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    transition: reduced ? 'none' : `transform ${FLIP_MS}ms cubic-bezier(0.2, 0.7, 0.2, 1) ${delay}ms`,
                  }}
                >
                  {/* back: the house's dot */}
                  <div
                    aria-hidden={faceUp}
                    onClick={week ? undefined : draw}
                    className={`absolute inset-0 flex flex-col justify-between p-4 ${week ? '' : 'cursor-pointer'}`}
                    style={face}
                  >
                    <div className="flex items-baseline justify-between text-meta" style={{ opacity: 0.55 }}>
                      <span>{day}</span>
                      <span className="tabular-nums">{dates[i]}</span>
                    </div>
                    <div className="flex justify-center" style={{ opacity: 0.85 }}>
                      <BlurDot size={26} />
                    </div>
                    <span className="text-meta" style={{ opacity: 0.4 }}>
                      soft.church
                    </span>
                  </div>

                  {/* front: the thing for that day */}
                  <div
                    aria-hidden={!faceUp}
                    className="absolute inset-0 flex flex-col justify-between p-4"
                    style={{
                      ...face,
                      transform: 'rotateY(180deg)',
                      boxShadow: isToday ? 'inset 0 0 0 1px rgba(25, 24, 23, 0.45)' : undefined,
                    }}
                  >
                    <div className="flex items-baseline justify-between text-meta">
                      <span style={{ opacity: isToday ? 0.9 : 0.55 }}>{isToday ? `${day} · today` : day}</span>
                      <span className="tabular-nums" style={{ opacity: 0.55 }}>
                        {dates[i]}
                      </span>
                    </div>
                    <p
                      className="text-[19px] leading-[1.32] md:text-[15px] md:leading-[1.38]"
                      style={{
                        opacity: swapping === i ? 0 : doneHere ? 0.5 : 1,
                        transition: reduced ? 'none' : `opacity ${SWAP_MS}ms ease`,
                      }}
                    >
                      {thing !== null ? THINGS[thing] : ''}
                    </p>
                    <div className="-mx-2 -mb-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => another(i)}
                        disabled={!faceUp || swapping !== null}
                        tabIndex={faceUp ? 0 : -1}
                        aria-label={`another thing for ${day}`}
                        className="flex size-11 cursor-pointer items-center justify-center text-nav disabled:cursor-default"
                        style={{ opacity: 0.6 }}
                      >
                        ↻
                      </button>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={doneHere}
                        aria-label={`${day} done`}
                        onClick={() => toggle(i)}
                        disabled={!faceUp}
                        tabIndex={faceUp ? 0 : -1}
                        className="relative flex size-11 cursor-pointer items-center justify-center"
                      >
                        <span
                          className="absolute size-[18px] rounded-full border"
                          style={{
                            borderColor: 'rgba(25, 24, 23, 0.45)',
                            opacity: doneHere ? 0 : 1,
                            transition: reduced ? 'none' : 'opacity 0.4s ease',
                          }}
                        />
                        <span style={{ opacity: doneHere ? 0.9 : 0, transition: reduced ? 'none' : 'opacity 0.5s ease' }}>
                          <BlurDot size={16} />
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="flex min-h-11 items-center justify-between gap-3 text-meta">
          <span className="text-muted">
            {week ? '↻ changes a day. the circle marks it done.' : 'seven cards, one for each day. different for everyone.'}
          </span>
          <span className="shrink-0 tabular-nums">{week ? `${doneCount} / 7` : ''}</span>
        </div>
        {code && <span className="text-meta text-muted tabular-nums">{codeLabel(code)}</span>}
        <div className="md:hidden">{actions}</div>
        <p className="text-meta text-muted">{SMALL_THINGS_NOTE}</p>
      </div>

      <div className="flex flex-col gap-12 md:grid md:grid-cols-2 md:gap-16">
        <details className="group self-start border-t border-line pt-5">
          <summary className="cursor-pointer list-none text-nav text-muted marker:hidden">
            <span className="group-open:hidden">or see all thirty-three ↓</span>
            <span className="hidden group-open:inline">all thirty-three ↑</span>
          </summary>
          <ol className="mt-5 flex flex-col gap-2 text-base text-body">
            {THINGS.map((thing, i) => (
              <li key={thing} className="grid grid-cols-[2.2em_1fr] gap-2">
                <span className="text-meta leading-[1.75] text-muted tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <span>{thing}</span>
              </li>
            ))}
          </ol>
        </details>
        <div className="border-t border-line pt-5">
          <WitnessForm id="small-things-witness" />
        </div>
      </div>
    </article>
  );
}
