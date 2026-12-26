import { Hanken_Grotesk, Onest } from 'next/font/google';

// The brand font lives here only. Swap this file to change it everywhere.
export const brandFont = Hanken_Grotesk({
  weight: ['300', '400'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-brand',
});

// The brand font has no cyrillic. Cards (service 007) can be written in it, so a close relative
// stands in for those letters only; it is fetched when a card first needs it.
export const cyrillicFont = Onest({
  weight: ['400'],
  subsets: ['cyrillic'],
  display: 'swap',
  variable: '--font-cyrillic',
  preload: false,
});
