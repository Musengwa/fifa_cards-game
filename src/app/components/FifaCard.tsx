import { useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { User as UserIcon, Download, Camera, Plus, X } from 'lucide-react';
import { motion } from 'motion/react';
import { downloadAsPng } from '../lib/download';
import { StarRatingDisplay } from './StarRating';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { describeAttribute, type GroupAttribute } from '../lib/attributes';
import { toast } from 'sonner';
import CardIcon from './CardIcon';
import { CLUBS } from './ClubPicker';
import { NATIONS } from './NationPicker';

/** Playable positions, ordered keeper → outfield, for the on-card position picker. */
export const POSITIONS = [
  'GK', 'CB', 'LB', 'RB', 'LWB', 'RWB',
  'CDM', 'CM', 'CAM', 'RM', 'LM',
  'RW', 'LW', 'CF', 'ST',
];
const classicShieldBg = new URL('./card-images/classic.png', import.meta.url).href;
const purpleShieldBg = new URL('./card-images/Clipped_image_20260805_155650.png', import.meta.url).href;
const goldShieldBg = new URL('./card-images/Clipped_image_20260805_180319.png', import.meta.url).href;

export type CardTheme = 'greenOrange' | 'whiteGold' | 'blackPurple';

export interface CardThemeStyles {
  outerGradient: string;
  innerBg: string;
  overallText: string;
  ovrText: string;
  photoBorder: string;
  nameText: string;
  attrsBg: string;
  attrNameText: string;
  attrValueText: string;
  notRatedText: string;
  dividerColor: string;
  metaText: string;
}

export const cardThemeStyles: Record<CardTheme, CardThemeStyles> = {
  greenOrange: {
    // Classic gold card
    outerGradient: 'from-yellow-400 via-amber-300 to-yellow-500',
    innerBg: 'from-green-800 via-green-900 to-emerald-950',
    overallText: 'text-yellow-300',
    ovrText: 'text-yellow-400',
    photoBorder: 'border-yellow-400',
    nameText: 'text-white',
    attrsBg: 'bg-black/40',
    attrNameText: 'text-yellow-300',
    attrValueText: 'text-white',
    notRatedText: 'text-yellow-300/60',
    dividerColor: 'border-yellow-400/40',
    metaText: 'text-yellow-200/80',
  },
  whiteGold: {
    outerGradient: 'from-amber-300 via-yellow-100 to-amber-400',
    innerBg: 'from-amber-50 via-white to-amber-50',
    overallText: 'text-amber-700',
    ovrText: 'text-amber-600',
    photoBorder: 'border-amber-500',
    nameText: 'text-gray-900',
    attrsBg: 'bg-amber-100/80',
    attrNameText: 'text-amber-700',
    attrValueText: 'text-gray-900',
    notRatedText: 'text-amber-400',
    dividerColor: 'border-amber-300',
    metaText: 'text-amber-600/80',
  },
  blackPurple: {
    outerGradient: 'from-purple-600 via-fuchsia-400 to-purple-700',
    innerBg: 'from-gray-950 via-purple-950 to-black',
    overallText: 'text-purple-300',
    ovrText: 'text-purple-400',
    photoBorder: 'border-purple-500',
    nameText: 'text-white',
    attrsBg: 'bg-purple-950/60',
    attrNameText: 'text-purple-300',
    attrValueText: 'text-white',
    notRatedText: 'text-purple-400/60',
    dividerColor: 'border-purple-500/40',
    metaText: 'text-purple-300/70',
  },
};

// Every theme is text overlaid on a pre-designed shield graphic. 'sideBadges' stacks
// the flag/club badge under the OVR block with a two-column stat grid (purple & gold
// reference cards); 'bottomBadges' runs stats in a single row with the flag/club
// centered beneath, on the classic gold card.
type ShieldLayout = 'sideBadges' | 'bottomBadges';

interface ShieldTheme {
  bg: string;
  aspectRatio: string;
  layout: ShieldLayout;
  ovr: string;
  pos: string;
  name: string;
  statValue: string;
  statLabel: string;
  divider: string;
  notRated: string;
  shadow: string;
  placeholderIcon: string;
  shine: string;
}

const SHIELD_THEMES: Record<CardTheme, ShieldTheme> = {
  greenOrange: {
    bg: classicShieldBg,
    aspectRatio: '499 / 792',
    layout: 'bottomBadges',
    ovr: 'text-[#3d2a05]',
    pos: 'text-[#5c4210]',
    name: 'text-[#2e1f03]',
    statValue: 'text-[#2e1f03]',
    statLabel: 'text-[#6b4f14]',
    divider: '',
    notRated: 'text-[#6b4f14]/60',
    shadow: 'drop-shadow-[0_1px_0_rgba(255,244,200,0.7)]',
    placeholderIcon: 'text-[#6b4f14]/30',
    shine: 'rgba(255,255,255,0.5)',
  },
  whiteGold: {
    bg: goldShieldBg,
    aspectRatio: '1022 / 1517',
    layout: 'sideBadges',
    ovr: 'text-amber-900',
    pos: 'text-amber-700/90',
    name: 'text-gray-900',
    statValue: 'text-gray-900',
    statLabel: 'text-amber-700/90',
    divider: 'divide-amber-600/30',
    notRated: 'text-amber-600/60',
    shadow: 'drop-shadow-[0_1px_1px_rgba(255,255,255,0.6)]',
    placeholderIcon: 'text-gray-400/40',
    shine: 'rgba(255,255,255,0.45)',
  },
  blackPurple: {
    bg: purpleShieldBg,
    aspectRatio: '741 / 1186',
    layout: 'sideBadges',
    ovr: 'text-fuchsia-100',
    pos: 'text-fuchsia-200/90',
    name: 'text-white',
    statValue: 'text-fuchsia-100',
    statLabel: 'text-fuchsia-200/80',
    divider: 'divide-fuchsia-400/25',
    notRated: 'text-fuchsia-300/50',
    shadow: 'drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]',
    placeholderIcon: 'text-white/20',
    shine: 'rgba(255,255,255,0.45)',
  },
};

export interface FifaCardData {
  id: string;
  name: string;
  profilePicUrl: string | null;
  /** Position label shown below OVR (e.g. ST, CAM) */
  position?: string;
  /** Country / nationality */
  nationality?: string;
  /** Flag icon URL for the nationality */
  nationalityFlagUrl?: string | null;
  /** Club or team name */
  club?: string;
  /** Badge icon URL for the club */
  clubLogoUrl?: string | null;
  /** Weak foot rating 1-5 */
  weakFoot?: number;
  /** Skill moves rating 1-5 */
  skillMoves?: number;
}

export interface PeerRating {
  /** 0-5 in half-star steps: percentage of total possible stars voters gave, mapped back to a 5-star scale */
  average: number;
  count: number;
}

type Attribute = GroupAttribute;

/**
 * On a read-only card, hovering (or focusing) a stat shows what it means. Edit
 * mode skips this so the tooltip never fights the name input / value scrubber.
 */
function AttrHint({ attr, edit, children }: { attr: Attribute; edit?: FifaCardEditHandlers; children: ReactElement }) {
  const description = describeAttribute(attr);
  if (edit || !description) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top" sideOffset={6} className="card-export-exclude max-w-[14rem]">
        <p className="font-bold uppercase tracking-wide">{attr.name}</p>
        <p className="opacity-90">{description}</p>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Turns the card itself into the form: pass this to render every field as a
 * tap/scroll target in place instead of showing plain read-only text. Any
 * handler left out keeps that field read-only.
 */
export interface FifaCardEditHandlers {
  /** Tap the photo to open the file picker */
  onPhotoTap?: () => void;
  /** Tap the flag to open the nationality picker */
  onNationTap?: () => void;
  /** Tap the club badge to open the club picker */
  onClubTap?: () => void;
  onNameChange?: (value: string) => void;
  onPositionChange?: (value: string) => void;
  onAttrNameChange?: (id: string, name: string) => void;
  onAttrValueChange?: (id: string, value: number) => void;
  onAttrRemove?: (id: string) => void;
  onAttrAdd?: () => void;
  highlightedAttributeId?: string | null;
  canAddAttr?: boolean;
}

interface FifaCardProps {
  user: FifaCardData;
  attributes: Attribute[];
  ratings: { [attributeId: string]: number };
  overallRating?: number;
  cardTheme?: CardTheme;
  /** Community star rating from the group's rate game, if any */
  peerRating?: PeerRating | null;
  /** Show the download-as-PNG button beneath the card */
  showDownload?: boolean;
  /** Render the peer star rating under the card instead of under the name on the card face */
  starsBelow?: boolean;
  /** Make the card directly editable in place — see FifaCardEditHandlers */
  edit?: FifaCardEditHandlers;
}

/**
 * A tiny value that you scroll (mouse wheel) or drag (touch) up/down to change,
 * instead of typing a number — used for stat values on an editable card.
 */
function AttrValueScrubber({
  value,
  onChange,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  className?: string;
}) {
  const drag = useRef<{ startY: number; startValue: number } | null>(null);
  const clamp = (v: number) => Math.max(1, Math.min(99, Math.round(v)));

  return (
    <span
      role="slider"
      aria-valuemin={1}
      aria-valuemax={99}
      aria-valuenow={value}
      tabIndex={0}
      onWheel={(e) => {
        e.preventDefault();
        onChange(clamp(value + (e.deltaY < 0 ? 1 : -1)));
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); onChange(clamp(value + 1)); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); onChange(clamp(value - 1)); }
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startY: e.clientY, startValue: value };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const deltaPoints = (drag.current.startY - e.clientY) / 6; // 6px of drag ≈ 1 point, up = higher
        onChange(clamp(drag.current.startValue + deltaPoints));
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      title="Scroll or drag up/down to change"
      className={`cursor-ns-resize select-none touch-none outline-none ${className || ''}`}
    >
      {value}
    </span>
  );
}

interface AttrEditRowProps {
  attr: Attribute;
  ratings: { [attributeId: string]: number };
  hasRatings: boolean;
  shield: ShieldTheme;
  edit?: FifaCardEditHandlers;
}

/** One stat, laid out value-then-label — used by the two-column `sideBadges` themes. */
function AttrRow({ attr, ratings, hasRatings, shield, edit }: AttrEditRowProps) {
  const value = ratings[attr.id] ?? 50;
  const highlightClass =
    edit?.highlightedAttributeId === attr.id
      ? 'rounded-md bg-yellow-300/15 ring-2 ring-yellow-300/80 shadow-[0_0_14px_rgba(250,204,21,0.75)] px-1 py-1'
      : '';

  return (
    <AttrHint attr={attr} edit={edit}>
    <div tabIndex={edit ? undefined : 0} className={`relative flex items-baseline gap-1.5 group cursor-help outline-none ${highlightClass}`}>
      {edit?.onAttrValueChange ? (
        <AttrValueScrubber
          value={value}
          onChange={(v) => edit.onAttrValueChange!(attr.id, v)}
          className={`text-base font-black ${shield.statValue} ${shield.shadow}`}
        />
      ) : (
        <span className={`text-base font-black ${shield.statValue} ${shield.shadow}`}>
          {hasRatings && ratings[attr.id] ? Math.round(ratings[attr.id]) : '-'}
        </span>
      )}
      {edit?.onAttrNameChange ? (
        <input
          value={attr.name}
          onChange={(e) => edit.onAttrNameChange!(attr.id, e.target.value.toUpperCase().slice(0, 5))}
          maxLength={5}
          className={`w-12 bg-transparent border-0 p-0 m-0 outline-none text-[10px] font-bold uppercase tracking-wide ${shield.statLabel}`}
        />
      ) : (
        <span className={`text-[10px] font-bold uppercase tracking-wide ${shield.statLabel}`}>
          {attr.name.slice(0, 3)}
        </span>
      )}
      {edit?.onAttrRemove && (
        <button
          type="button"
          onClick={() => edit.onAttrRemove!(attr.id)}
          className="card-export-exclude absolute -right-3 -top-1.5 text-red-400 opacity-0 group-hover:opacity-100"
          aria-label={`Remove ${attr.name}`}
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </div>
    </AttrHint>
  );
}

/** One stat, laid out label-over-value — used by the single-row `bottomBadges` theme. */
function AttrColumn({ attr, ratings, hasRatings, shield, edit }: AttrEditRowProps) {
  const value = ratings[attr.id] ?? 50;
  const highlightClass =
    edit?.highlightedAttributeId === attr.id
      ? 'rounded-md bg-yellow-300/15 ring-2 ring-yellow-300/80 shadow-[0_0_14px_rgba(250,204,21,0.75)] px-1 py-1'
      : '';

  return (
    <AttrHint attr={attr} edit={edit}>
    <div tabIndex={edit ? undefined : 0} className={`relative flex flex-col items-center justify-center gap-0.5 group cursor-help outline-none ${highlightClass}`}>
      {edit?.onAttrRemove && (
        <button
          type="button"
          onClick={() => edit.onAttrRemove!(attr.id)}
          className="card-export-exclude absolute -top-1.5 right-0 text-red-300 opacity-0 group-hover:opacity-100"
          aria-label={`Remove ${attr.name}`}
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
      {edit?.onAttrNameChange ? (
        <input
          value={attr.name}
          onChange={(e) => edit.onAttrNameChange!(attr.id, e.target.value.toUpperCase().slice(0, 5))}
          maxLength={5}
          className={`w-12 bg-transparent border-0 p-0 m-0 outline-none text-center text-[9px] font-bold uppercase tracking-wide ${shield.statLabel}`}
        />
      ) : (
        <span className={`text-[9px] font-bold uppercase tracking-wide ${shield.statLabel}`}>
          {attr.name.slice(0, 3)}
        </span>
      )}
      {edit?.onAttrValueChange ? (
        <AttrValueScrubber
          value={value}
          onChange={(v) => edit.onAttrValueChange!(attr.id, v)}
          className={`text-sm font-black ${shield.statValue} ${shield.shadow}`}
        />
      ) : (
        <span className={`text-sm font-black ${shield.statValue} ${shield.shadow}`}>
          {hasRatings && ratings[attr.id] ? Math.round(ratings[attr.id]) : '-'}
        </span>
      )}
    </div>
    </AttrHint>
  );
}

export default function FifaCard({
  user,
  attributes,
  ratings,
  overallRating,
  cardTheme = 'greenOrange',
  peerRating,
  showDownload = false,
  starsBelow = false,
  edit,
}: FifaCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const hasRatings = Object.keys(ratings).length > 0;
  const overall =
    overallRating ||
    (hasRatings
      ? Math.round(
          Object.values(ratings).reduce((a, b) => a + b, 0) /
            Object.values(ratings).length
        )
      : 0);

  const slug = (user.name || 'card').replace(/\s+/g, '-').toLowerCase();

  const handleDownloadPng = async () => {
    if (!cardRef.current || downloading) return;
    setDownloading(true);
    try {
      await downloadAsPng(cardRef.current, `${slug}.png`);
      toast.success('Card saved as PNG');
    } catch {
      toast.error('Download failed');
    } finally {
      setDownloading(false);
    }
  };

  // Split attributes into two columns (sideBadges layout only)
  const leftAttrs = attributes.filter((_, i) => i % 2 === 0);
  const rightAttrs = attributes.filter((_, i) => i % 2 === 1);

  const shield = SHIELD_THEMES[cardTheme];

  // Saved icon URLs are build-hashed asset paths that can go stale after a
  // redeploy, so look the image up by name first and keep the saved URL as backup.
  const flagSources = [NATIONS.find((n) => n.name === user.nationality)?.iconUrl, user.nationalityFlagUrl];
  const clubSources = [CLUBS.find((c) => c.name === user.club)?.iconUrl, user.clubLogoUrl];

  const shineSweep = (
    <motion.div
      aria-hidden
      className="card-export-exclude absolute inset-y-0 w-16 pointer-events-none"
      style={{
        left: -96,
        background: `linear-gradient(115deg, transparent 15%, ${shield.shine} 50%, transparent 85%)`,
      }}
      animate={{ x: [0, 420] }}
      transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 2.4, ease: 'easeInOut' }}
    />
  );

  const notRatedBanner = !hasRatings && attributes.length === 0 && (
    <div
      className={`absolute text-center text-[10px] italic ${shield.notRated}`}
      style={{ top: shield.layout === 'bottomBadges' ? '68%' : '70%', left: 0, width: '100%' }}
    >
      Not yet rated
    </div>
  );

  const positionLabel = edit?.onPositionChange ? (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`inline-flex items-center justify-center bg-transparent border border-current/50 rounded px-1 py-0.5 m-0 leading-none text-xs font-black uppercase tracking-wide mt-0.5 ${shield.pos} ${shield.shadow} underline decoration-dotted underline-offset-4 decoration-1`}
        >
          {user.position || 'POS'}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-52 p-2">
        <div className="grid grid-cols-4 gap-1">
          {POSITIONS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => edit.onPositionChange!(p)}
              className={`text-xs font-bold py-1.5 rounded transition-colors ${
                p === user.position ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  ) : user.position ? (
    <span className={`inline-flex items-center justify-center border border-current/50 rounded px-1 py-0.5 text-xs font-black uppercase tracking-wide mt-0.5 ${shield.pos} ${shield.shadow}`}>
      {user.position}
    </span>
  ) : null;

  const cardFront = (
    <div
      ref={cardRef}
      className="relative w-64 select-none overflow-hidden"
      style={{
        aspectRatio: shield.aspectRatio,
        // overflow-hidden above stops the sliding shine sweep from ever widening the
        // page's scrollable area; the mask below then clips it to the shield's own
        // silhouette, so nothing is ever visible in the transparent margins either.
        WebkitMaskImage: `url(${shield.bg})`,
        maskImage: `url(${shield.bg})`,
        WebkitMaskSize: '100% 100%',
        maskSize: '100% 100%',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
      }}
    >
      <img
        src={shield.bg}
        alt=""
        aria-hidden
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
      />

      {/* OVR + position */}
      <div
        className="absolute flex flex-col items-center text-center"
        style={{ top: '16%', left: shield.layout === 'bottomBadges' ? '12%' : '11%', width: '24%' }}
      >
        <span className={`text-5xl font-black leading-none ${shield.ovr} ${shield.shadow}`}>
          {overall || '-'}
        </span>
        {shield.layout === 'bottomBadges' && positionLabel}
      </div>

      {shield.layout === 'sideBadges' ? (
        <>
          {/* Nationality flag */}
          {(user.nationalityFlagUrl || edit?.onNationTap) && (
            <div className="absolute" style={{ top: '31%', left: '15%', width: '10%' }}>
              {edit?.onNationTap ? (
                <button
                  type="button"
                  onClick={edit.onNationTap}
                  className="bg-transparent border-0 p-0 m-0 block w-full"
                  aria-label="Change nationality"
                >
                  <CardIcon sources={flagSources} kind="flag" />
                </button>
              ) : (
                <CardIcon sources={flagSources} kind="flag" />
              )}
            </div>
          )}

          {positionLabel && (
            <div
              className="absolute flex justify-center text-center"
              style={{
                top: (user.nationalityFlagUrl || edit?.onNationTap) ? '36%' : '31%',
                left: '12%',
                width: '16%',
              }}
            >
              {positionLabel}
            </div>
          )}

          {/* Club badge */}
          {(user.clubLogoUrl || edit?.onClubTap) && (
            <div
              className="absolute"
              style={{
                top:
                  (user.nationalityFlagUrl || edit?.onNationTap)
                    ? positionLabel ? '44%' : '38%'
                    : positionLabel ? '38%' : '31%',
                left: '15%',
                width: '10%',
              }}
            >
              {edit?.onClubTap ? (
                <button
                  type="button"
                  onClick={edit.onClubTap}
                  className="bg-transparent border-0 p-0 m-0 block w-full"
                  aria-label="Change club"
                >
                  <CardIcon sources={clubSources} kind="club" />
                </button>
              ) : (
                <CardIcon sources={clubSources} kind="club" />
              )}
            </div>
          )}

          {/* Photo — bottom fades into the shield instead of a hard rectangle edge */}
          <div
            className="absolute overflow-hidden"
            style={{
              top: '17%',
              left: '40%',
              width: '53%',
              height: '40%',
              WebkitMaskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)',
              maskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)',
            }}
          >
            {edit?.onPhotoTap ? (
              <button
                type="button"
                onClick={edit.onPhotoTap}
                className="group relative bg-transparent border-0 p-0 m-0 block w-full h-full"
                aria-label="Change photo"
              >
                {user.profilePicUrl ? (
                  <img
                    src={user.profilePicUrl}
                    alt={user.name}
                    crossOrigin="anonymous"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <UserIcon className={`w-16 h-16 ${shield.placeholderIcon}`} />
                  </div>
                )}
                <span className="card-export-exclude absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 group-active:bg-black/30 transition-colors opacity-0 group-hover:opacity-100 group-active:opacity-100">
                  <Camera className="w-6 h-6 text-white drop-shadow" />
                </span>
              </button>
            ) : user.profilePicUrl ? (
              <img
                src={user.profilePicUrl}
                alt={user.name}
                crossOrigin="anonymous"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <UserIcon className={`w-16 h-16 ${shield.placeholderIcon}`} />
              </div>
            )}
          </div>

          {/* Name */}
          <div className="absolute text-center" style={{ top: '57%', left: '7%', width: '86%' }}>
            {edit?.onNameChange ? (
              <input
                value={user.name}
                onChange={(e) => edit.onNameChange!(e.target.value.toUpperCase().slice(0, 20))}
                placeholder="YOUR NAME"
                className={`w-full bg-transparent border-0 p-0 m-0 outline-none text-center text-lg font-black uppercase tracking-widest ${shield.name} leading-tight ${shield.shadow} placeholder:opacity-40`}
              />
            ) : (
              <h3
                className={`text-lg font-black uppercase tracking-widest ${shield.name} leading-tight truncate ${shield.shadow}`}
              >
                {user.name}
              </h3>
            )}
            {!starsBelow && peerRating && peerRating.count > 0 && (
              <div className="flex items-center justify-center gap-1.5 mt-1">
                <StarRatingDisplay value={peerRating.average} size={11} color={shield.pos} />
                <span className={`text-[9px] font-semibold ${shield.statLabel}`}>({peerRating.count})</span>
              </div>
            )}
          </div>

          {/* Stats — two columns split by a vertical divider, matching the reference layout */}
          {(leftAttrs.length > 0 || rightAttrs.length > 0 || edit?.onAttrAdd) && (
            <div className="absolute" style={{ top: '65%', left: '12%', width: '76%', height: '27%' }}>
              <div className={`grid grid-cols-2 divide-x h-full ${shield.divider}`}>
                <div className="flex flex-col justify-center gap-1.5 pr-3">
                  {leftAttrs.map((attr) => (
                    <AttrRow key={attr.id} attr={attr} ratings={ratings} hasRatings={hasRatings} shield={shield} edit={edit} />
                  ))}
                </div>
                <div className="flex flex-col justify-center gap-1.5 pl-3">
                  {rightAttrs.map((attr) => (
                    <AttrRow key={attr.id} attr={attr} ratings={ratings} hasRatings={hasRatings} shield={shield} edit={edit} />
                  ))}
                  {edit?.onAttrAdd && edit.canAddAttr !== false && (
                    <button
                      type="button"
                      onClick={edit.onAttrAdd}
                      className={`card-export-exclude flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide ${shield.statLabel} opacity-70 hover:opacity-100`}
                    >
                      <Plus className="w-3 h-3" /> Add
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Photo — large, fading into the shield instead of a hard rectangle edge */}
          <div
            className="absolute overflow-hidden"
            style={{
              top: '12%',
              left: '41%',
              width: '52%',
              height: '43%',
              WebkitMaskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)',
              maskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)',
            }}
          >
            {edit?.onPhotoTap ? (
              <button
                type="button"
                onClick={edit.onPhotoTap}
                className="group relative bg-transparent border-0 p-0 m-0 block w-full h-full"
                aria-label="Change photo"
              >
                {user.profilePicUrl ? (
                  <img
                    src={user.profilePicUrl}
                    alt={user.name}
                    crossOrigin="anonymous"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <UserIcon className={`w-16 h-16 ${shield.placeholderIcon}`} />
                  </div>
                )}
                <span className="card-export-exclude absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 group-active:bg-black/30 transition-colors opacity-0 group-hover:opacity-100 group-active:opacity-100">
                  <Camera className="w-6 h-6 text-white drop-shadow" />
                </span>
              </button>
            ) : user.profilePicUrl ? (
              <img
                src={user.profilePicUrl}
                alt={user.name}
                crossOrigin="anonymous"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <UserIcon className={`w-16 h-16 ${shield.placeholderIcon}`} />
              </div>
            )}
          </div>

          {/* Name */}
          <div className="absolute text-center" style={{ top: '56%', left: '8%', width: '84%' }}>
            {edit?.onNameChange ? (
              <input
                value={user.name}
                onChange={(e) => edit.onNameChange!(e.target.value.toUpperCase().slice(0, 20))}
                placeholder="YOUR NAME"
                className={`w-full bg-transparent border-0 p-0 m-0 outline-none text-center text-xl font-black uppercase tracking-wide ${shield.name} leading-tight ${shield.shadow} placeholder:opacity-40`}
              />
            ) : (
              <h3
                className={`text-xl font-black uppercase tracking-wide ${shield.name} leading-tight truncate ${shield.shadow}`}
              >
                {user.name}
              </h3>
            )}
            {!starsBelow && peerRating && peerRating.count > 0 && (
              <div className="flex items-center justify-center gap-1.5 mt-1">
                <StarRatingDisplay value={peerRating.average} size={11} color={shield.pos} />
                <span className={`text-[9px] font-semibold ${shield.statLabel}`}>({peerRating.count})</span>
              </div>
            )}
          </div>

          {/* Stats — single row, label above value, matching the reference layout */}
          {(attributes.length > 0 || edit?.onAttrAdd) && (
            <div className="absolute" style={{ top: '65%', left: '9%', width: '82%', height: '13%' }}>
              <div
                className="grid h-full"
                style={{ gridTemplateColumns: `repeat(${attributes.length + (edit?.onAttrAdd && edit.canAddAttr !== false ? 1 : 0)}, minmax(0, 1fr))` }}
              >
                {attributes.map((attr) => (
                  <AttrColumn key={attr.id} attr={attr} ratings={ratings} hasRatings={hasRatings} shield={shield} edit={edit} />
                ))}
                {edit?.onAttrAdd && edit.canAddAttr !== false && (
                  <button
                    type="button"
                    onClick={edit.onAttrAdd}
                    className={`card-export-exclude flex flex-col items-center justify-center gap-0.5 ${shield.statLabel} opacity-70 hover:opacity-100`}
                    aria-label="Add stat"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Nationality flag + club badge, centered under the stats */}
          {(user.nationalityFlagUrl || user.clubLogoUrl || edit?.onNationTap || edit?.onClubTap) && (
            <div
              className="absolute flex items-center justify-center gap-3"
              style={{ top: '81%', left: 0, width: '100%' }}
            >
              {(user.nationalityFlagUrl || edit?.onNationTap) && (
                <div style={{ width: '9%' }}>
                  {edit?.onNationTap ? (
                    <button
                      type="button"
                      onClick={edit.onNationTap}
                      className="bg-transparent border-0 p-0 m-0 block w-full"
                      aria-label="Change nationality"
                    >
                      <CardIcon sources={flagSources} kind="flag" />
                    </button>
                  ) : (
                    <CardIcon sources={flagSources} kind="flag" />
                  )}
                </div>
              )}
              {(user.clubLogoUrl || edit?.onClubTap) && (
                <div style={{ width: '9%' }}>
                  {edit?.onClubTap ? (
                    <button
                      type="button"
                      onClick={edit.onClubTap}
                      className="bg-transparent border-0 p-0 m-0 block w-full"
                      aria-label="Change club"
                    >
                      <CardIcon sources={clubSources} kind="club" />
                    </button>
                  ) : (
                    <CardIcon sources={clubSources} kind="club" />
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {notRatedBanner}

      {/* Shine sweep — clipped to the shield shape by the mask above, and excluded
          from PNG exports so it never freezes mid-sweep in the file. */}
      {shineSweep}
    </div>
  );

  // The idle float looks great on a read-only card, but a card you're actively
  // typing/tapping into shouldn't drift under the cursor — hold it still in edit
  // mode. A position-only picker (your own card in the showroom) is a single tap
  // into a popover, so that card keeps floating like everyone else's.
  const holdStill = !!edit && Object.keys(edit).some((k) => k !== 'onPositionChange');

  return (
    <div data-keep-colors className="flex flex-col items-center gap-3">
      <motion.div
        animate={holdStill ? { y: 0 } : { y: [0, -10, 0] }}
        transition={holdStill ? { duration: 0 } : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        {cardFront}
      </motion.div>

      {starsBelow && peerRating && peerRating.count > 0 && (
        <div className="flex items-center justify-center gap-2">
          <StarRatingDisplay value={peerRating.average} size={20} color="text-yellow-400" />
          <span className="text-sm font-semibold text-white/70">
            {peerRating.average.toFixed(1)} · {peerRating.count} rating{peerRating.count !== 1 ? 's' : ''}
          </span>
        </div>
      )}

      {showDownload && (
        createPortal(
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={downloading}
            aria-label="Download card"
            title="Download card"
            className="card-export-exclude fixed right-5 top-24 z-[100] flex h-12 w-12 items-center justify-center rounded-full border border-white/40 bg-white/10 text-white shadow-xl backdrop-blur-md transition-colors hover:bg-white/15 disabled:opacity-50"
          >
            <Download className="h-5 w-5" />
          </button>,
          document.body
        )
      )}
    </div>
  );
}
