/** Service 006 · thank you. Three thanks, said one at a time. Each turns into light and is gone. */

export const THANK_YOU_ID = '006';
export const THANK_YOU_META = 'a small practice · three thanks, nothing kept';
export const THANK_YOU_NOTE = 'free. no email asked. nothing is kept, here or anywhere.';
export const THANK_YOU_OG = '/objects/006/og.jpg';

/** What the room asks, one at a time. */
export const ASKS = ['one thing you are thankful for today.', 'another.', 'one more. something small.'] as const;
export const THANKS = ASKS.length;

/** Where the practice comes from, for the one who asks. */
export const SOURCE = { reference: '1 thessalonians 5:18', verse: 'in every thing give thanks.' } as const;

/** How long one thanks takes to rise and turn into light. Milliseconds. */
export const RISE_MS = 3600;
/** The longest a single thanks can be. */
export const MAX_LENGTH = 140;

export interface Stage {
  background: string;
  /** the words in the room */
  ink: string;
  /** the dot, as a share of the shorter side */
  dot: number;
  dotColor: string;
  /** the glow around it: its reach as a share of the shorter side, and its strength */
  glow: number;
  glowAlpha: number;
}

/**
 * The room after 0, 1, 2 and 3 thanks: night, then warmer, then morning.
 * At morning the paper is light and the dot turns to ink, as on the house's own sign.
 */
export const STAGES: readonly Stage[] = [
  { background: '#141110', ink: '#f4f2ee', dot: 0.045, dotColor: '#f4f2ee', glow: 0.5, glowAlpha: 0.1 },
  { background: '#2b231f', ink: '#f4f2ee', dot: 0.075, dotColor: '#fbf3e4', glow: 0.9, glowAlpha: 0.2 },
  { background: '#59493e', ink: '#f8f3ea', dot: 0.11, dotColor: '#fff6e6', glow: 1.3, glowAlpha: 0.32 },
  { background: '#ede6da', ink: '#191817', dot: 0.15, dotColor: '#191817', glow: 1.5, glowAlpha: 0 },
];

/** One note for each thanks, rising; together they are a chord. */
const NOTES = [261.63, 329.63, 392.0];

function note(ctx: AudioContext, out: AudioNode, base: number, at: number, level = 1) {
  [
    [1, 1, 5.5],
    [2, 0.42, 3.8],
    [3.01, 0.16, 2.4],
    [5.4, 0.06, 1.4],
  ].forEach(([ratio, amp, decay]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = base * ratio;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(amp * level, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + decay + 0.1);
  });
}

/** A soft note as the `index`-th thanks turns into light. */
export function chime(ctx: AudioContext, index: number) {
  const out = ctx.createGain();
  out.gain.value = 0.13;
  out.connect(ctx.destination);
  note(ctx, out, NOTES[index % NOTES.length], ctx.currentTime);
}

/** All three together, slowly, when the room turns to morning. */
export function chord(ctx: AudioContext) {
  const out = ctx.createGain();
  out.gain.value = 0.1;
  out.connect(ctx.destination);
  NOTES.forEach((base, i) => note(ctx, out, base, ctx.currentTime + i * 0.28, 0.8));
  note(ctx, out, NOTES[0] / 2, ctx.currentTime, 0.7);
}
