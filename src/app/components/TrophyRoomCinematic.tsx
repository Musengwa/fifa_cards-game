import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Sparkles, ChevronDown } from 'lucide-react';
import { isMainAward, formatAwardName } from '../lib/awards';
import AwardCrest, { CREST_RATIO } from './AwardCrest';
import CandidateOrbit, { planSeats } from './CandidateOrbit';

/** Seconds of suspense before an award's crest flips. */
const REVEAL_AFTER = 5;

const MAIN_AWARD_COLORS = ['#facc15', '#fbbf24', '#f59e0b', '#fde68a', '#ffffff'];

/** Confetti burst fired the instant the flip card lands on the winner's face — a
 * short, punchy celebration for a normal award, a longer multi-burst one (gold
 * palette, wider spread) for the headline "main" award. */
function fireAwardConfetti(main: boolean) {
  if (!main) {
    confetti({ particleCount: 70, spread: 75, startVelocity: 45, origin: { y: 0.6 }, zIndex: 200 });
    return;
  }
  const gold = { colors: MAIN_AWARD_COLORS, zIndex: 200 };
  confetti({ ...gold, particleCount: 200, spread: 130, startVelocity: 60, scalar: 1.15, origin: { y: 0.55 } });
  confetti({ ...gold, particleCount: 120, angle: 60, spread: 80, startVelocity: 55, origin: { x: 0, y: 0.65 } });
  confetti({ ...gold, particleCount: 120, angle: 120, spread: 80, startVelocity: 55, origin: { x: 1, y: 0.65 } });
  setTimeout(() => {
    confetti({ ...gold, particleCount: 150, spread: 140, scalar: 1.2, origin: { y: 0.5 } });
  }, 300);
  setTimeout(() => {
    confetti({ ...gold, particleCount: 90, angle: 60, spread: 70, origin: { x: 0.1, y: 0.5 } });
    confetti({ ...gold, particleCount: 90, angle: 120, spread: 70, origin: { x: 0.9, y: 0.5 } });
  }, 550);
}

interface Member {
  id: string;
  name: string;
  email: string;
  profilePicUrl: string | null;
}

interface WinnerInfo {
  member?: Member;
  votes: number;
}

interface TrophyRoomProps {
  members: Member[];
  attributes: Array<{ id: string; name: string }>;
  ratings: any;
  starRatings?: any;
  votes: any;
  awardCategories: Array<{ id: string; name: string }>;
}

type SegmentStatus = 'active' | 'completed';

/** Tracks an element's size so the orbit and line-up can be laid out in pixels. */
function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * One "show segment" per award — the only one on screen at a time. Its whole
 * reveal sequence (floating candidates, a 5s wait, the card flip, candidates
 * settling) only ever plays the first time it becomes active, driven purely by
 * the Next button; segments already finished stay statically resolved if the
 * side dots are used to look back at them, so nothing replays unintentionally.
 */
function AwardSegment({
  index,
  total,
  award,
  winner,
  voteCounts,
  candidates,
  status,
  onNext,
}: {
  index: number;
  total: number;
  award: { id: string; name: string };
  winner: WinnerInfo | null;
  voteCounts: Record<string, number>;
  candidates: Member[];
  status: SegmentStatus;
  onNext: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const [revealed, setRevealed] = useState(status === 'completed');
  const [showNext, setShowNext] = useState(false);
  const main = isMainAward(award.name);
  const displayName = formatAwardName(award.name);

  // The reveal only ever starts in response to this segment becoming the active
  // one — never in response to scroll position — so "Next" is what makes the
  // whole show play, once, for that award.
  useEffect(() => {
    if (status !== 'active') return;
    if (!winner) {
      setRevealed(true);
      return;
    }
    const timer = setTimeout(() => setRevealed(true), REVEAL_AFTER * 1000);
    return () => clearTimeout(timer);
  }, [status, winner]);

  // Confetti fires the moment the card lands on its winner face — only for the
  // segment actually playing its reveal for the first time, never when the side
  // dots are used to look back at an already-finished award.
  const confettiFired = useRef(false);
  useEffect(() => {
    if (!revealed || status !== 'active' || !winner?.member || confettiFired.current) return;
    confettiFired.current = true;
    fireAwardConfetti(main);
  }, [revealed, status, winner, main]);

  useEffect(() => {
    if (!revealed || status !== 'active') return;
    const timer = setTimeout(() => setShowNext(true), 1000);
    return () => clearTimeout(timer);
  }, [revealed, status]);

  const [stageRef, stage] = useSize();
  const seats = planSeats(candidates.length, stage.width);
  // Largest crest that fits above the line-up, capped so it never dominates.
  const crestHeight = Math.max(0, Math.min(
    stage.height - seats.height,
    (stage.width * 0.92) / CREST_RATIO,
    main ? 480 : 420,
  ));
  const animated = status === 'active';
  const winnerName = winner?.member?.name ?? 'Former member';
  const tiedWith = candidates
    .filter(m => winner && m.id !== winner.member?.id && voteCounts[m.id] === winner.votes)
    .map(m => m.name);
  const totalVotes = Object.values(voteCounts).reduce((sum, n) => sum + n, 0);

  const [lights] = useState(() =>
    Array.from({ length: 8 }, (_, i) => ({
      left: 8 + i * 11 + (i % 2 === 0 ? 2 : -2),
      top: 12 + ((i * 17) % 64),
      duration: 4 + (i % 5) * 1.2,
      dx: 10 + (i % 4) * 12,
      dy: 12 + (i % 3) * 14,
      delay: i * 0.6,
      size: 36 + (i % 4) * 18,
      opacity: 0.22 + (i % 3) * 0.14,
      color: ['#facc15', '#f59e0b', '#60a5fa', '#f472b6', '#a78bfa', '#34d399'][i % 6],
    }))
  );

  // Built once and embedded in two different spots below — grouped into the
  // side column on desktop (next to the stage) but placed after the stage on
  // mobile (where there's no room for a side column), without duplicating JSX.
  const winnerSummaryNode = revealed && winner && (
    <motion.div
      initial={animated ? { opacity: 0, y: 16 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.9 }}
      className="text-center lg:text-left"
    >
      <h3 className="hidden lg:block text-3xl font-black text-white drop-shadow-lg leading-tight">{winnerName}</h3>
      <p className="text-sm text-amber-200/80 lg:mt-1">
        {tiedWith.length > 0
          ? `Tied on ${winner.votes} ${winner.votes === 1 ? 'vote' : 'votes'} with ${tiedWith.join(', ')}`
          : `Won with ${winner.votes} of ${totalVotes} ${totalVotes === 1 ? 'vote' : 'votes'}`}
      </p>
    </motion.div>
  );

  const nextControlNode = status === 'active' && showNext && (
    index < total - 1 ? (
      <motion.button
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={onNext}
        className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold px-4 py-2 rounded-full border border-white/20 backdrop-blur-md transition-colors"
      >
        Next Award
        <ChevronDown className="w-4 h-4 animate-bounce" />
      </motion.button>
    ) : (
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-amber-300/80 text-xs sm:text-sm flex items-center gap-2"
      >
        <Sparkles className="w-4 h-4" /> That's every award, champions forever <Sparkles className="w-4 h-4" />
      </motion.p>
    )
  );

  return (
    <section
      data-keep-colors
      className="relative h-full w-full overflow-hidden bg-black pt-20"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(250,204,21,0.18),_transparent_30%),radial-gradient(circle_at_bottom,_rgba(96,165,250,0.12),_transparent_30%)]" />
      {lights.map((light, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full blur-md pointer-events-none"
          style={{
            left: `${light.left}%`,
            top: `${light.top}%`,
            width: `${light.size}px`,
            height: `${light.size}px`,
            opacity: light.opacity,
            background: `radial-gradient(circle, ${light.color} 0%, rgba(255,255,255,0.1) 50%, transparent 100%)`,
          }}
          animate={{
            x: [0, light.dx, -light.dx * 0.8, 0],
            y: [0, -light.dy, light.dy * 0.8, 0],
            opacity: [light.opacity, light.opacity + 0.28, light.opacity],
            scale: [1, 1.35, 1],
          }}
          transition={{
            duration: light.duration,
            delay: light.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}

      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-[24rem] h-[24rem] sm:w-[32rem] sm:h-[32rem] bg-amber-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 h-full w-full flex flex-col lg:flex-row items-center justify-center gap-2 sm:gap-3 lg:gap-10 px-4 sm:px-6 lg:px-12 py-3 sm:py-4">
        {/* Info column: label, heading, and — on desktop only — the winner summary
            and next control, grouped beside the stage instead of stacked below it. */}
        <div className="z-20 shrink-0 flex flex-col items-center lg:items-start text-center lg:text-left gap-2 lg:w-72 xl:w-80">
          <div>
            <p className="text-amber-300/80 text-xs sm:text-sm font-bold uppercase tracking-[0.35em] mb-1.5">
              Award {index + 1} of {total}
            </p>
            {main && (
              <p className="inline-flex items-center gap-1.5 text-amber-300 text-[10px] sm:text-xs font-black uppercase tracking-[0.3em] mb-1.5 px-3 py-1 rounded-full border border-amber-400/40 bg-amber-400/10">
                <Sparkles className="w-3 h-3" /> Main Award
              </p>
            )}
            {!revealed ? (
              <motion.h2
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`font-black text-white tracking-tight ${main ? 'text-3xl sm:text-4xl lg:text-5xl' : 'text-2xl sm:text-3xl lg:text-4xl'}`}
              >
                Who is it going to be?
              </motion.h2>
            ) : (
              <motion.h2
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-400 ${
                  main ? 'text-2xl sm:text-3xl lg:text-4xl' : 'text-xl sm:text-2xl lg:text-3xl'
                }`}
              >
                {displayName}
              </motion.h2>
            )}
          </div>

          <div className="hidden lg:flex flex-col items-start gap-4">
            {winnerSummaryNode}
            {nextControlNode}
          </div>
        </div>

        {/* Stage: the crest and the orbiting faces share this stacking context */}
        <div ref={stageRef} className="relative z-10 flex-1 min-h-0 w-full h-full">
          {stage.width > 0 && (
            <>
              <div
                className="absolute inset-x-0 top-0 z-10 flex items-center justify-center pointer-events-none"
                style={{ bottom: seats.height, perspective: 1500 }}
              >
                {/* Slow light rays behind the winner */}
                <motion.div
                  className="absolute rounded-full"
                  style={{
                    width: crestHeight * 1.5,
                    height: crestHeight * 1.5,
                    background: 'repeating-conic-gradient(rgba(250,204,21,0.55) 0deg 7deg, transparent 7deg 24deg)',
                    maskImage: 'radial-gradient(circle, black 20%, transparent 68%)',
                    WebkitMaskImage: 'radial-gradient(circle, black 20%, transparent 68%)',
                  }}
                  initial={false}
                  animate={{ opacity: revealed && winner ? (main ? 0.5 : 0.28) : 0, rotate: reducedMotion ? 0 : 360 }}
                  transition={{
                    opacity: { duration: 1.2, delay: animated ? 0.6 : 0 },
                    rotate: { duration: 60, repeat: Infinity, ease: 'linear' },
                  }}
                />
                <motion.div
                  className="relative"
                  style={{ transformStyle: 'preserve-3d', height: crestHeight, width: crestHeight * CREST_RATIO }}
                  initial={false}
                  animate={{ rotateY: revealed ? 180 : 0 }}
                  transition={{ duration: 1.1, ease: 'easeInOut' }}
                >
                  <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
                    <AwardCrest ribbon={displayName} main={main} revealed={revealed} animated={animated} />
                  </div>
                  <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                    {winner ? (
                      <AwardCrest
                        ribbon={winnerName}
                        main={main}
                        winner={{ name: winnerName, profilePicUrl: winner.member?.profilePicUrl ?? null }}
                        revealed={revealed}
                        animated={animated}
                      />
                    ) : (
                      <AwardCrest ribbon={displayName} main={main} mark="No votes" revealed={revealed} animated={animated} />
                    )}
                  </div>
                </motion.div>
              </div>

              <CandidateOrbit
                candidates={candidates}
                votes={voteCounts}
                winnerId={winner?.member?.id}
                revealed={revealed}
                revealAfter={REVEAL_AFTER}
                skipIntro={!animated || !winner}
                width={stage.width}
                height={stage.height}
                plan={seats}
              />
            </>
          )}
        </div>

        {/* Winner summary + next control, mobile only — desktop renders these in the side column instead */}
        <div className="lg:hidden z-20 shrink-0 min-h-[4.5rem] flex flex-col items-center gap-2">
          {winnerSummaryNode}
          {nextControlNode}
        </div>
      </div>
    </section>
  );
}

export default function TrophyRoomCinematic({
  members,
  votes,
  awardCategories,
}: TrophyRoomProps) {
  // The highest segment reached so far. Segment 0 auto-plays on load; every later
  // segment only starts once Next explicitly advances to it.
  const [activeIndex, setActiveIndex] = useState(0);
  // Which segment is currently on screen — lets the side dots look back at an
  // already-finished award without touching activeIndex (so Next still resumes
  // from where the show actually is, not from wherever you were browsing).
  const [viewingIndex, setViewingIndex] = useState(0);

  const awardWinners = awardCategories.map((award) => {
    const awardVotes = votes[award.id] || {};
    const sortedVotes = Object.entries(awardVotes).sort(([, a]: any, [, b]: any) => b - a);

    return {
      award,
      winner: sortedVotes[0]
        ? { member: members.find((m) => m.id === sortedVotes[0][0]), votes: sortedVotes[0][1] as number }
        : null,
    };
  });

  const goToNext = () => {
    setActiveIndex((cur) => {
      const next = Math.min(cur + 1, awardWinners.length - 1);
      setViewingIndex(next);
      return next;
    });
  };

  const viewSegment = (i: number) => {
    if (i <= activeIndex) setViewingIndex(i);
  };

  if (awardWinners.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-white/60">
        No award categories in this group
      </div>
    );
  }

  const current = awardWinners[viewingIndex];

  return (
    <div className="relative w-full h-full overflow-y-auto">
      {/* Side dots — only awards already reached are selectable; scrolling never
          reveals what's ahead since nothing beyond the current segment is mounted. */}
      <div className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-40 flex flex-col gap-2.5 sm:gap-3">
        {awardWinners.map((data, i) => (
          <button
            key={data.award.id}
            onClick={() => viewSegment(i)}
            disabled={i > activeIndex}
            title={i <= activeIndex ? formatAwardName(data.award.name) : `Locked: finish award ${activeIndex + 1} first`}
            aria-label={`View ${formatAwardName(data.award.name)}`}
            className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full transition-all ${
              i === viewingIndex
                ? 'bg-amber-400 scale-125'
                : i <= activeIndex
                ? 'bg-white/30 hover:bg-amber-300 cursor-pointer'
                : 'bg-white/10 cursor-not-allowed'
            }`}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.award.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          className="h-full"
        >
          <AwardSegment
            index={viewingIndex}
            total={awardWinners.length}
            award={current.award}
            winner={current.winner}
            voteCounts={votes[current.award.id] ?? {}}
            candidates={members}
            status={viewingIndex < activeIndex ? 'completed' : 'active'}
            onNext={goToNext}
          />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
