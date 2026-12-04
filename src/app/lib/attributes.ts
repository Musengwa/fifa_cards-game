/** Hard cap on rating attributes per group — the card layouts are designed around 6 stats. */
export const MAX_ATTRIBUTES = 6;

export interface GroupAttribute {
  id: string;
  name: string;
  /** What this attribute means, shown when hovering the stat on a card */
  description?: string;
}

// Fallback meanings for common stat names, so groups created before attribute
// descriptions existed (or creators who leave it blank) still get a useful hover.
const DEFAULT_DESCRIPTIONS: Record<string, string> = {
  pace: 'Speed and acceleration, how quickly they get around the pitch.',
  speed: 'How quickly they get around the pitch.',
  shooting: 'Finishing, shot power and accuracy in front of goal.',
  finishing: 'How reliably they convert chances into goals.',
  passing: 'Short and long passing accuracy, crossing and vision.',
  dribbling: 'Ball control, agility and beating players one-on-one.',
  defending: 'Tackling, marking, interceptions and positioning without the ball.',
  tackling: 'Winning the ball cleanly in challenges.',
  physical: 'Strength, stamina and aggression in duels.',
  stamina: 'How long they can keep going at full intensity.',
  vision: 'Reading the game and spotting the pass others miss.',
  heading: 'Winning aerial duels and accuracy with the head.',
  composure: 'Staying calm and making good decisions under pressure.',
  skills: 'Tricks, flair and technical ability on the ball.',
};

/** The attribute's own description, else a default for well-known names, else ''. */
export function describeAttribute(attr: GroupAttribute): string {
  return attr.description?.trim() || DEFAULT_DESCRIPTIONS[attr.name.trim().toLowerCase()] || '';
}
