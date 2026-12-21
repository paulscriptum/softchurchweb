import type { Metadata } from 'next';
import { QuietPage } from '@/components/QuietPage';
import { CURATOR_NAME, CURATOR_URL, INSTAGRAM_HANDLE } from '@/config/site';
import { getSiteData } from '@/lib/data';

const DESCRIPTION =
  'soft.church in a few lines, for anyone who wants to write about it: what it is, what has been given, who makes it, and pictures to use.';

export const metadata: Metadata = {
  title: 'press',
  description: DESCRIPTION,
  alternates: { canonical: '/press' },
  openGraph: { title: 'press · soft.church', description: DESCRIPTION, url: '/press' },
};

const link = 'underline decoration-line underline-offset-2';

/** Objects already given. A new line is added by hand once its sunday has passed. */
const GIVEN = [
  { href: '/001', number: '001', title: 'godrays', line: 'an instrument for making light. phone wallpapers, written in code.' },
  { href: '/002', number: '002', title: 'quiet hour', line: '33 slow tracks for a sunday afternoon.' },
  { href: '/003', number: '003', title: 'seven small things', line: 'a week of small things to do, drawn at random.' },
  { href: '/004', number: '004', title: 'be still', line: 'a game where the light grows only while you do not move.' },
  { href: '/005', number: '005', title: 'first snow', line: 'a small book of winter paintings. the last page is a snowflake you cut yourself.' },
  { href: '/006', number: '006', title: 'thank you', line: 'a plate of sand, three thanks, nothing kept.' },
];

const PICTURES = [
  { href: '/objects/obj-001-godrays.jpg', label: 'godrays' },
  { href: '/objects/002/quiet-hour-site.jpg', label: 'quiet hour' },
  { href: '/objects/003/seven-small-things.jpg', label: 'seven small things' },
  { href: '/objects/004/be-still.jpg', label: 'be still' },
  { href: '/objects/005/first-snow-book.jpg', label: 'first snow' },
  { href: '/objects/006/thank-you-plate.jpg', label: 'thank you' },
];

export default async function PressPage() {
  const { settings } = await getSiteData();
  return (
    <QuietPage title="press" settings={settings}>
      <div className="flex flex-col gap-6">
        <p>
          soft.church is a quiet house for given things. every sunday at 3:33 pm berlin time, one object is given away
          here: an image, a sound, a small tool, something to print. each can be collected for seven days. its page
          stays after that. volume i is 33 objects, from november 2026 to june 2027.
        </p>

        <div>
          <p>given so far:</p>
          <ul>
            {GIVEN.map((object) => (
              <li key={object.number}>
                <a href={object.href} className={link}>
                  {object.number} {object.title}
                </a>
                {'. '}
                {object.line}
              </li>
            ))}
          </ul>
        </div>

        <p>
          soft.church is made by{' '}
          <a href={CURATOR_URL} rel="noopener" className={link}>
            {CURATOR_NAME}
          </a>
          , in berlin. after twelve years of making brands and events for other people, he started a place where he
          could speak in his own language. it is an art project, not a church. so far, everything in it has been free.
        </p>

        <p>
          the digital objects are written with ai coding tools and grow out of his own earlier experiments with code.
        </p>

        <p>
          pictures to use, with a link to soft.church:{' '}
          {PICTURES.map((picture, index) => (
            <span key={picture.href}>
              {index > 0 ? ' · ' : ''}
              <a href={picture.href} className={link}>
                {picture.label}
              </a>
            </span>
          ))}
        </p>

        <p>
          to write, or to ask for anything else:{' '}
          <a href="mailto:service@soft.church" className={link}>
            service@soft.church
          </a>
          {' · '}
          <a href={settings.instagram} rel="noopener" className={link}>
            instagram · {INSTAGRAM_HANDLE}
          </a>
        </p>
      </div>
    </QuietPage>
  );
}
