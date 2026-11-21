'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  QUIET_HOUR_CAPTION,
  QUIET_HOUR_EMBED,
  QUIET_HOUR_LOOP,
  QUIET_HOUR_NOTE,
  QUIET_HOUR_POSTER,
  QUIET_HOUR_SPOTIFY,
  TRACKS,
  afternoonDrift,
  berlinClock,
  trackIndex,
  trackLabel,
} from '@/lib/quiet-hour';
import { WitnessForm } from './WitnessForm';

const NEIGHBOUR = '#8a8680';

/** Square afternoon frame, the 33 dots, and the spotify offer. */
export function QuietHour({
  title,
  intro,
  now,
}: {
  title: string;
  intro: ReactNode;
  now: number;
}) {
  const [clock, setClock] = useState(now);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    setClock(now);
  }, [now]);

  useEffect(() => {
    if (reduced) return;
    const tick = () => setClock(Date.now());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [reduced]);

  const berlin = berlinClock(clock);
  const drift = afternoonDrift(berlin);
  const active = trackIndex(berlin.minute);
  const shift = reduced ? undefined : `translate(${drift.x}%, ${drift.y}%) scale(1.15)`;

  return (
    <article className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,520px)_minmax(280px,1fr)] md:items-start md:gap-16">
      <div className="flex min-w-0 flex-col gap-3">
        <div
          className="relative aspect-square w-full overflow-hidden bg-[#e6e2da]"
          data-shift-x={drift.x}
          data-shift-y={drift.y}
          data-track={active}
        >
          {reduced ? (
            <img src={QUIET_HOUR_POSTER} alt="" className="h-full w-full object-cover" />
          ) : (
            <video
              src={QUIET_HOUR_LOOP}
              poster={QUIET_HOUR_POSTER}
              autoPlay
              muted
              loop
              playsInline
              className="absolute inset-0 h-full w-full object-cover"
              style={{ transform: shift, transition: 'transform 30s linear' }}
            />
          )}
        </div>

        <div className="flex w-full items-center justify-between" aria-hidden="true">
          {Array.from({ length: TRACKS }, (_, i) => {
            const on = i === active;
            const near = i === active - 1 || i === active + 1;
            return (
              <span
                key={i}
                className="size-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: on ? 'var(--fg)' : near ? NEIGHBOUR : 'var(--line)',
                  boxShadow: on ? '0 0 4px color-mix(in srgb, var(--fg) 65%, transparent)' : 'none',
                  transition: 'background-color 2s ease, box-shadow 2s ease',
                }}
              />
            );
          })}
        </div>

        <div className="flex items-baseline justify-between gap-3 text-meta">
          <p className="min-w-0 text-muted">{QUIET_HOUR_CAPTION}</p>
          <p className="shrink-0 tabular-nums" aria-live="polite">
            {trackLabel(active)}
          </p>
        </div>
      </div>

      <div className="flex max-w-[460px] flex-col gap-8 md:sticky md:top-10 md:self-start md:pt-2">
        {intro}
        <div className="flex flex-col gap-3">
          <a
            href={QUIET_HOUR_SPOTIFY}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-fit items-center rounded-full bg-fg px-[22px] text-nav text-bg"
          >
            listen on spotify ↗<span className="sr-only"> · {title}</span>
          </a>
          <p className="text-meta text-muted">{QUIET_HOUR_NOTE}</p>
        </div>
        <iframe
          src={QUIET_HOUR_EMBED}
          title="quiet hour on spotify"
          width="100%"
          height={352}
          loading="lazy"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          className="block w-full border-0"
          style={{ borderRadius: 12 }}
        />
        <div className="flex flex-col gap-8">
          <p className="text-lead font-light tracking-tight">one letter every seventh day</p>
          <WitnessForm id="quiet-hour-witness" />
        </div>
      </div>
    </article>
  );
}
