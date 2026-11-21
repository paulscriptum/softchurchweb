'use client';

import type { ReactNode } from 'react';
import type { ToolId } from '@/content/types';
import { QuietHour } from '../QuietHour';
import { Godrays } from './Godrays';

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
  return <Godrays title={title} intro={intro} />;
}
