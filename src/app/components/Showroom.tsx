import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from './ui/button';
import { Trophy, ChevronLeft, ChevronRight } from 'lucide-react';
import FifaCard, { CardTheme } from './FifaCard';
import { useAppTheme } from '../lib/theme';
import type { GroupAttribute } from '../lib/attributes';

interface Member {
  id: string;
  name: string;
  email: string;
  profilePicUrl: string | null;
  position?: string;
}

interface MemberWithStats extends Member {
  overall: number;
  awardsWon: number;
}

/** Shortest signed distance from `index` to `i` around a circular deck of `total` cards. */
function circularOffset(i: number, index: number, total: number) {
  let diff = i - index;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

/** A blurred, simplified stand-in for a card sitting behind the active one in the deck. */
function GhostCard({ member, offset, onClick }: { member: Member; offset: number; onClick: () => void }) {
  const abs = Math.abs(offset);
  const scale = abs === 1 ? 0.8 : 0.62;
  const x = offset * (abs === 1 ? 100 : 170);
  const rotate = offset * 10;
  const blurPx = abs === 1 ? 2 : 5;
  const opacity = abs === 1 ? 0.55 : 0.28;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={`Jump to ${member.name}`}
      className="absolute w-52 sm:w-60 rounded-2xl overflow-hidden cursor-pointer"
      style={{ aspectRatio: '741 / 1186', zIndex: 10 - abs, filter: `blur(${blurPx}px)` }}
      animate={{ x, scale, rotate, opacity }}
      transition={{ type: 'spring', stiffness: 200, damping: 26 }}
    >
      <div className="w-full h-full rounded-2xl bg-gradient-to-br from-white/15 to-white/0 border border-white/10 flex items-center justify-center">
        {member.profilePicUrl ? (
          <img src={member.profilePicUrl} alt="" className="w-2/3 h-2/3 rounded-full object-cover" />
        ) : (
          <div className="w-2/3 h-2/3 rounded-full bg-white/10" />
        )}
      </div>
    </motion.button>
  );
}

/**
 * A premium, one-card-at-a-time circular deck: the active card sits front and
 * center with a flip/turn entrance, blurred "skeleton" ghosts of its neighbors
 * fan out in a stack behind it, and it settles into FifaCard's own continuous
 * hover animation once the transition finishes. Desktop gets arrow buttons;
 * touch devices swipe — both drive the same index/direction state.
 */
function MemberCarousel({
  members,
  attributes,
  ratings,
  starRatings,
  cardTheme,
  accentBg,
  currentUserId,
  onPositionChange,
}: {
  members: MemberWithStats[];
  attributes: GroupAttribute[];
  ratings: any;
  starRatings: any;
  cardTheme: CardTheme;
  accentBg: string;
  currentUserId?: string | null;
  onPositionChange?: (position: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const total = members.length;

  const go = (delta: number) => {
    if (total <= 1) return;
    setDirection(delta);
    setIndex((cur) => (cur + delta + total) % total);
  };

  const jumpTo = (i: number) => {
    setDirection(i > index ? 1 : -1);
    setIndex(i);
  };

  if (total === 0) return null;
  const current = members[index];

  const variants = {
    enter: (dir: number) => ({
      opacity: 0,
      scale: 0.7,
      rotateY: dir >= 0 ? 90 : -90,
      x: dir >= 0 ? 140 : -140,
    }),
    center: {
      opacity: 1,
      scale: 1,
      rotateY: 0,
      x: 0,
      transition: { type: 'spring', stiffness: 220, damping: 24 },
    },
    exit: (dir: number) => ({
      opacity: 0,
      scale: 0.7,
      rotateY: dir >= 0 ? -90 : 90,
      x: dir >= 0 ? -140 : 140,
      transition: { duration: 0.3, ease: 'easeIn' },
    }),
  };

  return (
    <div className="relative">
      {/* Stage — `zoom` (not `scale`) so the reduction actually shrinks the box's
          layout footprint, not just its visual appearance: unlike a transform, this
          genuinely frees up the vertical space that was getting the deck clipped on
          desktop. The two breakpoints are independent Tailwind rules, so the 40%
          desktop reduction can never bleed into the mobile 20% one. */}
      <div
        className="relative flex items-center justify-center mx-auto min-h-[420px] [zoom:0.8] sm:[zoom:0.6]"
        style={{ perspective: 1400 }}
      >
        {total > 1 &&
          members.map((m, i) => {
            const offset = circularOffset(i, index, total);
            if (offset === 0 || Math.abs(offset) > 2) return null;
            return <GhostCard key={m.id} member={m} offset={offset} onClick={() => jumpTo(i)} />;
          })}

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous card"
              className="hidden sm:flex absolute left-0 z-20 items-center justify-center w-11 h-11 rounded-full border border-white/40 bg-white/5 text-white backdrop-blur-md transition-colors hover:bg-white/10"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next card"
              className="hidden sm:flex absolute right-0 z-20 items-center justify-center w-11 h-11 rounded-full border border-white/40 bg-white/5 text-white backdrop-blur-md transition-colors hover:bg-white/10"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        <AnimatePresence custom={direction} mode="popLayout" initial={false}>
          <motion.div
            key={current.id}
            custom={direction}
            // Motion One typing differs from Framer Motion; cast to `any` to avoid TS mismatch
            variants={variants as any}
            initial="enter"
            animate="center"
            exit="exit"
            drag={total > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragEnd={(_e, info) => {
              if (info.offset.x < -80 || info.velocity.x < -400) go(1);
              else if (info.offset.x > 80 || info.velocity.x > 400) go(-1);
            }}
            className={`relative z-10 scale-110 ${total > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
            style={{ transformStyle: 'preserve-3d' }}
          >
            <FifaCard
              user={current}
              attributes={attributes}
              ratings={ratings[current.id] || {}}
              peerRating={starRatings[current.id] || null}
              cardTheme={cardTheme}
              showDownload
              starsBelow
              // Only your own card lets you pick a position; everyone else's is read-only.
              edit={
                onPositionChange && current.id === currentUserId
                  ? { onPositionChange }
                  : undefined
              }
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Info row */}
      <div className="text-center mt-2">
        {current.awardsWon > 0 && (
          <div className="flex justify-center gap-1 mt-2">
            {Array(current.awardsWon).fill(null).map((_, i) => (
              <Trophy key={i} className="w-4 h-4 text-yellow-400" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface ShowroomProps {
  members: Member[];
  attributes: GroupAttribute[];
  ratings: any;
  starRatings?: any;
  votes: any;
  awardCategories: Array<{ id: string; name: string }>;
  currentUserId?: string | null;
  /** Called when the signed-in user picks a new position on their own card */
  onPositionChange?: (position: string) => void;
}

type Theme = 'greenOrange' | 'whiteGold' | 'blackPurple';

const themes: Record<
  Theme,
  {
    name: string;
    cardTheme: CardTheme;
    bgGradient: string;
    textPrimary: string;
    textAccent: string;
    textSecondary: string;
    cardBorder: string;
    headerGlow: string;
    accentBg: string;
    btnActive: string;
    spotlightRing: string;
  }
> = {
  greenOrange: {
    name: 'Classic',
    cardTheme: 'greenOrange',
    bgGradient: 'from-green-950 via-emerald-900 to-green-950',
    textPrimary: 'text-white',
    textAccent: 'text-yellow-400',
    textSecondary: 'text-green-200',
    cardBorder: 'border-yellow-500/40',
    headerGlow: 'shadow-green-500/30',
    accentBg: 'bg-yellow-500',
    btnActive: 'bg-yellow-500',
    spotlightRing: 'ring-yellow-400',
  },
  whiteGold: {
    name: 'Legendary',
    cardTheme: 'whiteGold',
    bgGradient: 'from-white via-yellow-50 to-yellow-100',
    textPrimary: 'text-gray-900',
    textAccent: 'text-yellow-600',
    textSecondary: 'text-gray-600',
    cardBorder: 'border-yellow-400',
    headerGlow: 'shadow-yellow-500/40',
    accentBg: 'bg-yellow-500',
    btnActive: 'bg-gradient-to-r from-yellow-400 to-amber-400',
    spotlightRing: 'ring-yellow-400',
  },
  blackPurple: {
    name: 'Custom',
    cardTheme: 'blackPurple',
    bgGradient: 'from-black via-purple-950 to-black',
    textPrimary: 'text-white',
    textAccent: 'text-purple-400',
    textSecondary: 'text-purple-200',
    cardBorder: 'border-purple-500/60',
    headerGlow: 'shadow-purple-500/40',
    accentBg: 'bg-purple-500',
    btnActive: 'bg-gradient-to-r from-purple-600 to-fuchsia-600',
    spotlightRing: 'ring-purple-500',
  },
};

export default function Showroom({
  members,
  attributes,
  ratings,
  starRatings = {},
  votes,
  awardCategories,
  currentUserId,
  onPositionChange,
}: ShowroomProps) {
  const { theme } = useAppTheme();
  const [downloading, setDownloading] = useState(false);
  const t = themes[theme];

  const memberIdsKey = members.map(({ id }) => id).join('|');
  const randomizedMemberIds = useMemo(() => {
    const shuffledIds = memberIdsKey ? memberIdsKey.split('|') : [];
    for (let i = shuffledIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledIds[i], shuffledIds[j]] = [shuffledIds[j], shuffledIds[i]];
    }
    return shuffledIds;
  }, [memberIdsKey]);
  const membersById = new Map(members.map((member) => [member.id, member]));

  const membersWithStats = randomizedMemberIds
    .map((id) => membersById.get(id))
    .filter((member): member is Member => member !== undefined)
    .map((member) => {
      const memberRatings = ratings[member.id];
      let overall = 0;
      if (memberRatings) {
        const scores = Object.values(memberRatings) as number[];
        overall = scores.length > 0
          ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length)
          : 0;
      }
      let awardsWon = 0;
      Object.keys(votes).forEach((awardId) => {
        const awardVotes = votes[awardId];
        const top = Object.entries(awardVotes).sort(([, a]: any, [, b]: any) => b - a)[0]?.[0];
        if (top === member.id) awardsWon++;
      });
      return { ...member, overall, awardsWon };
    });

  return (
    <div
      // min-h-full (not a hard h-full) + only clipping the x-axis (where the ghost
      // cards fan out) so that if the deck needs more vertical room than the tab
      // strip left it, the card grows the page and the outer view scrolls to it
      // instead of getting silently clipped at the bottom — that's what was
      // "cutting off" cards on shorter desktop viewports.
      className={`min-h-full bg-gradient-to-br ${t.bgGradient} flex flex-col px-3 pb-3 pt-[5.75rem] sm:px-4 sm:pb-4 sm:pt-24 lg:px-6 lg:pb-6 lg:pt-[6.5rem] overflow-x-hidden`}
    >
      <div className="max-w-7xl mx-auto w-full flex flex-col flex-1 min-h-0">

        {/* Roster deck — one card at a time, vertically centered in whatever space remains */}
        <div className="flex-1 min-h-0 flex items-center justify-center">
          {membersWithStats.length === 0 ? (
            <p className={`text-center ${t.textSecondary}`}>No members yet</p>
          ) : (
            <MemberCarousel
              members={membersWithStats}
              attributes={attributes}
              ratings={ratings}
              starRatings={starRatings}
              cardTheme={t.cardTheme}
              accentBg={t.accentBg}
              currentUserId={currentUserId}
              onPositionChange={onPositionChange}
            />
          )}
        </div>

      </div>
    </div>
  );
}
