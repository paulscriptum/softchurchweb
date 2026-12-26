'use client';

import type { ReactNode } from 'react';
import type { ToolId } from '@/content/types';
import { QuietHour } from '../QuietHour';
import { Godrays } from './Godrays';
import { SmallThings } from './SmallThings';
import { BeStill } from './BeStill';
import { FirstSnow } from './FirstSnow';
import { ThankYou } from './ThankYou';
import { SendItOn } from './SendItOn';

export function Tool({
  id,
  title,
  intro,
  now = 0,
}: {
  id: ToolId;
  title: string;
  intro: ReactNode;
  now?: number;
}) {
  if (id === 'quiet-hour') return <QuietHour title={title} intro={intro} now={now} />;
  if (id === 'small-things') return <SmallThings title={title} intro={intro} />;
  if (id === 'be-still') return <BeStill title={title} intro={intro} />;
  if (id === 'first-snow') return <FirstSnow title={title} intro={intro} />;
  if (id === 'thank-you') return <ThankYou title={title} intro={intro} />;
  if (id === 'send-it-on') return <SendItOn title={title} intro={intro} />;
  return <Godrays title={title} intro={intro} />;
}
