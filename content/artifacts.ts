import type { ArtifactRecord } from './types';

/** What the site starts with before the admin saves anything. Drafts stay off the public site. */
export const seedArtifacts: ArtifactRecord[] = [
  {
    id: 'godrays',
    service: 1,
    kind: 'offering',
    type: 'instrument',
    title: 'godrays',
    image: '/objects/obj-001-godrays.jpg',
    alt: 'light breaking through torn dark shapes in rays',
    status: 'auto',
    tool: 'godrays',
    description:
      'a small instrument for light.\n\nevery visit lets a different light through. move it until it finds you, then keep it as your wallpaper.',
    draft: false,
  },
  {
    id: '002',
    service: 2,
    kind: 'offering',
    type: 'object',
    title: 'quiet hour',
    image: '/objects/002/quiet-hour-site.jpg',
    alt: 'a pale window and the shadow of leaves, moving slowly',
    status: 'auto',
    tool: 'quiet-hour',
    description:
      'a slow hour for a sunday afternoon.\n\n33 slow selected tracks. put it on, open a window, let the room go quiet.',
    draft: false,
  },
  {
    id: '003',
    service: 3,
    kind: 'offering',
    type: 'object',
    title: 'seven small things',
    image: '/objects/003/seven-small-things.jpg',
    alt: 'a paper card with a week of seven small things, one for each day',
    status: 'auto',
    tool: 'small-things',
    description:
      'a week, drawn for you.\n\nseven small things, one for each day. do one a day, choose the ones that call you, or do them all. it is yours to decide.',
    draft: false,
  },
  {
    id: '004',
    service: 4,
    kind: 'offering',
    type: 'object',
    title: 'be still',
    image: '/objects/004/be-still.jpg',
    alt: 'a soft white dot glowing in the dark',
    // preview only: open now so the draft can be seen. back to 'auto' before it goes to master.
    status: 'open',
    tool: 'be-still',
    description:
      'the tenth rule of the house, as a game.\n\nlet go of everything. the light grows while you are still and ends the moment you move. there is nothing to win but the time.',
    draft: false,
  },
  {
    id: 'melting-dot',
    service: 2,
    kind: 'keeping',
    type: 'sign',
    title: 'melting dot',
    image: '/objects/obj-001-melting-dot.jpg',
    alt: 'a white dot melting downward in streaks',
    status: 'auto',
    edition: 333,
    price: '33 €',
    href: 'https://manifold.xyz/@softchurch/id/melting-dot',
    draft: true,
  },
];
