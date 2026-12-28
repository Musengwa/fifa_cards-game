import { useId } from 'react';
import { motion } from 'motion/react';

/** Width / height of the crest artwork, so callers can reserve the right box. */
export const CREST_RATIO = 300 / 320;

const SHIELD = 'M68 58 Q112 58 150 40 Q188 58 232 58 V160 Q232 232 150 278 Q68 232 68 160 Z';
const FIELD = 'M77 67 Q115 66 150 50 Q185 66 223 67 V160 Q223 226 150 268 Q77 226 77 160 Z';
const LEAF = 'M0 0 C9 -7 9 -21 0 -30 C-9 -21 -9 -7 0 0 Z';

/** Leaf pairs climbing the left-hand branch; the right-hand one is its mirror. */
const LEAVES = Array.from({ length: 10 }, (_, i) => {
  const degrees = 108 + i * 12.5;
  const angle = (degrees * Math.PI) / 180;
  return {
    x: 150 + Math.cos(angle) * 114,
    y: 162 + Math.sin(angle) * 114,
    heading: degrees + 180,
    size: 1 - i * 0.035,
  };
});

function Branch({ fill, grow, animated }: { fill: string; grow: boolean; animated: boolean }) {
  return (
    <>
      {LEAVES.map((leaf, i) =>
        [-34, 30].map(splay => (
          <g key={`${i}${splay}`} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.heading + splay}) scale(${leaf.size})`}>
            <motion.path
              d={LEAF}
              fill={fill}
              stroke="#78350f"
              strokeWidth={0.8}
              style={{ originX: 0.5, originY: 1 }}
              initial={animated ? { scale: 0 } : false}
              animate={{ scale: grow ? 1 : 0 }}
              transition={{ delay: 0.75 + i * 0.07, type: 'spring', stiffness: 260, damping: 16 }}
            />
          </g>
        )),
      )}
    </>
  );
}

/** Shrinks long names to fit the ribbon instead of clipping them. */
function ribbonText(text: string) {
  const label = text.length > 28 ? `${text.slice(0, 27)}…` : text;
  return { label, size: Math.min(20, 188 / (label.length * 0.62)) };
}

interface AwardCrestProps {
  /** Ribbon text: the award before the reveal, the winner after it. */
  ribbon: string;
  main: boolean;
  /** Winner side: photo in the shield. Omit for the mystery side. */
  winner?: { name: string; profilePicUrl: string | null };
  /** Shown in the shield when there is no winner. */
  mark?: string;
  revealed: boolean;
  /** False when looking back at a finished award: draw the end state at once. */
  animated: boolean;
}

/** A gold shield with a name ribbon, and a laurel wreath that grows in around a winner. */
export default function AwardCrest({ ribbon, main, winner, mark = '?', revealed, animated }: AwardCrestProps) {
  const id = useId().replace(/:/g, '');
  const gold = `url(#gold-${id})`;
  const { label, size } = ribbonText(ribbon);

  return (
    <svg
      viewBox="0 0 300 320"
      className="h-full w-full overflow-visible"
      role="img"
      aria-label={winner ? `Winner: ${winner.name}` : ribbon}
    >
      <defs>
        <linearGradient id={`gold-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="0.35" stopColor="#facc15" />
          <stop offset="0.65" stopColor="#b45309" />
          <stop offset="1" stopColor="#fde68a" />
        </linearGradient>
        <radialGradient id={`field-${id}`} cx="0.5" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#57430f" />
          <stop offset="1" stopColor="#0a0a0a" />
        </radialGradient>
        <linearGradient id={`shade-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id={`shine-${id}`}>
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`clip-${id}`}><path d={FIELD} /></clipPath>
      </defs>

      {winner && (
        <>
          <Branch fill={gold} grow={revealed} animated={animated} />
          <g transform="translate(300 0) scale(-1 1)">
            <Branch fill={gold} grow={revealed} animated={animated} />
          </g>
        </>
      )}

      {/* Shield */}
      <path d={SHIELD} fill={gold} />
      <path d={FIELD} fill={`url(#field-${id})`} stroke="#451a03" strokeWidth={1.5} />
      <g clipPath={`url(#clip-${id})`}>
        {winner?.profilePicUrl ? (
          <image href={winner.profilePicUrl} x={70} y={44} width={160} height={226} preserveAspectRatio="xMidYMid slice" />
        ) : (
          <text
            x={150} y={158} textAnchor="middle" dominantBaseline="central"
            fontSize={winner ? 76 : mark.length > 1 ? 26 : 110} fontWeight={900} fill={gold}
          >
            {winner ? winner.name.trim().slice(0, 1).toUpperCase() : mark}
          </text>
        )}
        {winner && (
          <>
            <rect x={70} y={44} width={160} height={226} fill={`url(#shade-${id})`} />
            {animated && revealed && (
              <motion.g initial={{ x: -140 }} animate={{ x: 260 }} transition={{ delay: 1.3, duration: 1.1, ease: 'easeInOut' }}>
                <rect x={50} y={20} width={60} height={280} fill={`url(#shine-${id})`} transform="skewX(-18)" />
              </motion.g>
            )}
          </>
        )}
      </g>

      {/* Crown for the headline award, a star for the rest */}
      {main ? (
        <g fill={gold} stroke="#78350f" strokeWidth={1}>
          <path d="M124 42 L118 12 L136 25 L150 3 L164 25 L182 12 L176 42 Q150 33 124 42 Z" />
          {[[118, 11], [150, 3], [182, 11]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={4} />)}
        </g>
      ) : (
        <path
          d="M150 16 L155.3 28.7 L169 29.8 L158.6 38.8 L161.8 52.2 L150 45 L138.2 52.2 L141.4 38.8 L131 29.8 L144.7 28.7 Z"
          fill={gold} stroke="#78350f" strokeWidth={1}
        />
      )}

      {/* Ribbon */}
      <path d="M22 262 L58 254 V288 L22 298 L34 279 Z M278 262 L242 254 V288 L278 298 L266 279 Z" fill="#92400e" />
      <path d="M40 246 Q150 268 260 246 V282 Q150 304 40 282 Z" fill={gold} stroke="#78350f" strokeWidth={1} />
      <path id={`arc-${id}`} d="M40 271 Q150 293 260 271" fill="none" />
      <text fontSize={size} fontWeight={900} fill="#1c1003" textAnchor="middle">
        <textPath href={`#arc-${id}`} startOffset="50%">{label}</textPath>
      </text>
    </svg>
  );
}
