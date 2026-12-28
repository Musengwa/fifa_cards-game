/** Pure number-crunching behind the Analysis page. No React, no fetching. */

export interface Person { id: string; name: string; profilePicUrl: string | null }
export interface Attribute { id: string; name: string }
export interface RatingRecord { fromUserId: string; toUserId: string; ratings: Record<string, number> }
export interface VoteRecord { voterId: string; votes: Record<string, string> }
export type Averages = Record<string, Record<string, number>>;

export interface Player extends Person {
  /** Average per attribute id, as received from peers. */
  skills: Record<string, number>;
  /** Unrounded overall, null when nobody rated them. Rounds to the OVR on their card. */
  ovr: number | null;
  /** Star rating rescaled to 0-100, null when no stars were given. */
  stars: number | null;
  /** Award votes received across every category. */
  votes: number;
}

export const mean = (values: number[]) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;

export const signed = (value: number) => {
  const rounded = Math.round(value);
  return rounded > 0 ? `+${rounded}` : rounded < 0 ? `−${Math.abs(rounded)}` : '0';
};

/** Every member, best OVR first; unrated members go last. */
export function buildPlayers(
  members: Person[],
  averages: Averages,
  starRatings: Record<string, { percentage: number }>,
  records: VoteRecord[],
): Player[] {
  const votes = new Map<string, number>();
  records.forEach(r => Object.values(r.votes).forEach(id => votes.set(id, (votes.get(id) ?? 0) + 1)));

  return members
    .map(m => {
      const skills = averages[m.id] ?? {};
      const stars = starRatings[m.id];
      return {
        id: m.id,
        name: m.name,
        profilePicUrl: m.profilePicUrl,
        skills,
        ovr: mean(Object.values(skills)),
        stars: stars ? stars.percentage * 100 : null,
        votes: votes.get(m.id) ?? 0,
      };
    })
    .sort((a, b) => (b.ovr ?? -1) - (a.ovr ?? -1) || a.name.localeCompare(b.name));
}

/** People who appear in the ballots but have since left the group. */
export function formerMembers(members: Person[], records: VoteRecord[]): Person[] {
  const known = new Set(members.map(m => m.id));
  const ids = new Set(records.flatMap(r => [r.voterId, ...Object.values(r.votes)]));
  return [...ids]
    .filter(id => id && !known.has(id))
    .map(id => ({ id, name: 'Former member', profilePicUrl: null }));
}

/** Squad average per attribute, skipping attributes nobody was scored on. */
export function squadSkills(players: Player[], attributes: Attribute[]) {
  return attributes.flatMap(attr => {
    const avg = mean(players.map(p => p.skills[attr.id]).filter(v => v !== undefined));
    return avg === null ? [] : [{ ...attr, avg }];
  });
}

/** Average rank (1 = best) so that ties share a position. */
function ranks(values: number[]) {
  return values.map(v => {
    const above = values.filter(o => o > v).length;
    const level = values.filter(o => o === v).length;
    return above + (level + 1) / 2;
  });
}

/** The player whose vote rank trails their OVR rank by the most. */
export function mostOverlooked(players: Player[]): Player | null {
  const rated = players.filter(p => p.ovr !== null);
  if (rated.length < 3 || !rated.some(p => p.votes > 0)) return null;
  const byOvr = ranks(rated.map(p => p.ovr!));
  const byVotes = ranks(rated.map(p => p.votes));
  let best = 0;
  let found: Player | null = null;
  rated.forEach((p, i) => {
    const drop = byVotes[i] - byOvr[i];
    if (drop > best) { best = drop; found = p; }
  });
  return found;
}

export interface Judge { id: string; bias: number | null }
export interface Split { id: string; scores: Array<{ from: string; score: number }>; spread: number }

/**
 * Judge bias: how far a rater's scores sit from what *everyone else* gave the
 * same players. Comparing raw averages would be unfair, since nobody rates
 * themselves and so each judge scores a slightly different squad.
 */
export function judgeRatings(players: Player[], ratings: RatingRecord[]) {
  const scored = ratings.flatMap(r => {
    const score = mean(Object.values(r.ratings ?? {}));
    return score === null ? [] : [{ from: r.fromUserId, to: r.toUserId, score }];
  });

  const judges: Judge[] = players.map(p => {
    const diffs = scored.filter(s => s.from === p.id).flatMap(s => {
      const others = mean(scored.filter(o => o.to === s.to && o.from !== p.id).map(o => o.score));
      return others === null ? [] : [s.score - others];
    });
    return { id: p.id, bias: mean(diffs) };
  });

  const splits: Split[] = players.map(p => {
    const scores = scored.filter(s => s.to === p.id).map(({ from, score }) => ({ from, score }));
    const values = scores.map(s => s.score);
    return { id: p.id, scores, spread: values.length ? Math.max(...values) - Math.min(...values) : 0 };
  });

  return { judges, splits };
}

/** Vote flows voter -> nominee, merged across awards (or for one award only). */
export function voteFlows(records: VoteRecord[], awardId: string | null) {
  const flows = new Map<string, { from: string; to: string; count: number }>();
  records.forEach(r => Object.entries(r.votes).forEach(([award, to]) => {
    if (!to || (awardId && award !== awardId)) return;
    const key = `${r.voterId}>${to}`;
    const flow = flows.get(key) ?? { from: r.voterId, to, count: 0 };
    flow.count += 1;
    flows.set(key, flow);
  }));
  return [...flows.values()];
}
