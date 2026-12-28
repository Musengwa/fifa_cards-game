import { useRef } from 'react';
import { useAnimationFrame, useReducedMotion } from 'motion/react';

interface Candidate { id: string; name: string; profilePicUrl: string | null }

const GAP = 10;
/** How far the ends of the final line-up curve up around the crest. */
const ARC = 14;
/** Orbits speed up and tighten over this many seconds before the reveal. */
const WIND_UP = 1.6;

export interface SeatPlan { size: number; perRow: number; rows: number; height: number }

/** Picks the largest avatar that seats everyone in at most two rows. */
export function planSeats(count: number, width: number): SeatPlan {
  let size = width < 480 ? 36 : 46;
  const fit = () => Math.max(1, Math.floor((width - 16) / (size + GAP)));
  while (size > 22 && Math.ceil(count / fit()) > 2) size -= 2;
  // Balance two rows rather than leaving a straggler on the second one.
  const rows = Math.max(1, Math.ceil(count / fit()));
  const perRow = rows === 1 ? count : Math.ceil(count / rows);
  return { size, perRow, rows, height: rows * (size + GAP) + ARC + 16 };
}

/** Seat for the nth-placed candidate: the winner in the middle, the rest fanning out by votes. */
function seatFor(rank: number, count: number, plan: SeatPlan, width: number, height: number) {
  const row = Math.floor(rank / plan.perRow);
  const inRow = Math.min(plan.perRow, count - row * plan.perRow);
  const place = rank - row * plan.perRow;
  const side = place % 2 ? -1 : 1;
  const offset = side * Math.ceil(place / 2) + (inRow % 2 ? 0 : 0.5);
  const half = Math.max(1, (inRow - 1) / 2);
  return {
    offset,
    x: width / 2 + offset * (plan.size + GAP),
    y: height - plan.height + ARC + 8 + plan.size / 2 + row * (plan.size + GAP) - (offset / half) ** 2 * ARC,
  };
}

/**
 * One set of faces for the whole show: they spin out of the crest, orbit it in
 * depth (passing in front and behind), then fly to their seats at the bottom.
 * Positions are written straight to the DOM each frame so React never re-renders.
 */
export default function CandidateOrbit({
  candidates, votes, winnerId, revealed, revealAfter, skipIntro, width, height, plan,
}: {
  candidates: Candidate[];
  votes: Record<string, number>;
  winnerId?: string;
  revealed: boolean;
  /** Seconds until the reveal, used to time the wind-up. */
  revealAfter: number;
  /** True when looking back at a finished award: everyone is already seated. */
  skipIntro: boolean;
  width: number;
  height: number;
  plan: SeatPlan;
}) {
  const reduced = useReducedMotion();
  const nodes = useRef<Array<HTMLDivElement | null>>([]);
  const state = useRef(candidates.map(() => ({ x: NaN, y: NaN, scale: 0 })));
  const clock = useRef({ time: 0, phase: 0, seatedFor: 0 });

  const standings = [...candidates].sort((a, b) =>
    Number(b.id === winnerId) - Number(a.id === winnerId) || (votes[b.id] ?? 0) - (votes[a.id] ?? 0));
  const rankOf = new Map(standings.map((c, i) => [c.id, i]));

  useAnimationFrame((_, delta) => {
    const dt = Math.min(delta / 1000, 0.05);
    const c = clock.current;
    c.time += dt;
    const windUp = Math.min(1, Math.max(0, (c.time - (revealAfter - WIND_UP)) / WIND_UP));
    c.phase += dt * (0.55 + windUp * windUp * 3);
    if (revealed) c.seatedFor += dt;

    const centreX = width / 2;
    const centreY = (height - plan.height) / 2;
    const radiusX = Math.min(width / 2 - plan.size * 0.7, centreY + 130) * (1 - windUp * 0.3);
    const radiusY = centreY * 0.32;
    const still = skipIntro || reduced;

    candidates.forEach((candidate, i) => {
      const node = nodes.current[i];
      if (!node) return;
      const p = (state.current[i] ??= { x: NaN, y: NaN, scale: 0 });
      if (Number.isNaN(p.x)) { p.x = centreX; p.y = centreY; }

      const rank = rankOf.get(candidate.id)!;
      const seated = still || (revealed && c.seatedFor > 0.25 + rank * 0.07);
      let x: number, y: number, scale: number, opacity = 1, z = 30;

      if (seated) {
        const seat = seatFor(rank, candidates.length, plan, width, height);
        x = seat.x;
        y = seat.y + (reduced ? 0 : Math.sin(c.time * 1.7 - Math.abs(seat.offset) * 0.6) * 2.5);
        scale = revealed && candidate.id === winnerId ? 1.18 : 1;
      } else {
        // Three tilted rings, the middle one running the other way.
        const ring = i % 3;
        const onRing = Math.ceil((candidates.length - ring) / 3);
        const angle = (ring === 1 ? -1 : 1) * c.phase + (Math.floor(i / 3) / onRing) * Math.PI * 2 + ring * 0.8;
        const tilt = [-0.32, 0.32, 0][ring];
        const flatX = Math.cos(angle) * radiusX;
        const flatY = Math.sin(angle) * radiusY;
        const depth = Math.sin(angle);
        x = centreX + flatX * Math.cos(tilt) - flatY * Math.sin(tilt);
        y = centreY + flatX * Math.sin(tilt) + flatY * Math.cos(tilt) + Math.sin(c.time * 1.4 + i) * 5;
        scale = 1 + depth * 0.28;
        opacity = 0.75 + depth * 0.25;
        z = depth > 0 ? 30 : 0;
      }

      const follow = still ? 1 : 1 - Math.exp(-dt * (seated ? 5 : 7));
      p.x += (x - p.x) * follow;
      p.y += (y - p.y) * follow;
      p.scale += (scale - p.scale) * follow;
      node.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${p.scale})`;
      node.style.opacity = String(opacity);
      node.style.zIndex = String(z);
    });
  });

  return (
    <>
      {candidates.map((candidate, i) => {
        const count = votes[candidate.id] ?? 0;
        const won = revealed && candidate.id === winnerId;
        return (
          <div
            key={candidate.id}
            ref={node => { nodes.current[i] = node; }}
            title={revealed ? `${candidate.name}: ${count} ${count === 1 ? 'vote' : 'votes'}` : candidate.name}
            className="absolute left-0 top-0 opacity-0 will-change-transform"
            style={{ width: plan.size, height: plan.size }}
          >
            <div
              className={`h-full w-full overflow-hidden rounded-full border-2 bg-zinc-800 shadow-lg transition-colors delay-700 duration-500 ${
                won ? 'border-yellow-400 ring-2 ring-yellow-400/60' : 'border-white/30'
              }`}
            >
              {candidate.profilePicUrl ? (
                <img src={candidate.profilePicUrl} alt={candidate.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm font-bold text-white/80">
                  {candidate.name.trim().slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>
            {count > 0 && (
              <span
                aria-hidden={!revealed}
                className={`transition-opacity delay-1000 duration-500 ${revealed ? 'opacity-100' : 'opacity-0'} absolute -bottom-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                  won ? 'bg-yellow-400 text-black' : 'bg-zinc-700 text-white'
                }`}
              >
                {count}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}
