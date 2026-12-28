import {
  createContext, useContext, useEffect, useMemo, useState,
  type CSSProperties, type ReactNode,
} from 'react';
import { ArrowLeftRight, ChevronDown, ChevronUp } from 'lucide-react';
import { useAppTheme, type AppTheme } from '../lib/theme';
import {
  mean, signed, voteFlows,
  type Attribute, type Judge, type Person, type Player, type Split, type VoteRecord,
} from '../lib/analysis';

/* ---------------------------------------------------------------- colours */

/** One hue per theme. `mark` draws data; `low` is the quiet end of the heatmap. */
const CHART_COLORS: Record<AppTheme, { mark: string; low: string }> = {
  greenOrange: { mark: '#eab308', low: '#14532d' },
  whiteGold: { mark: '#a16207', low: '#fef3c7' },
  blackPurple: { mark: '#c084fc', low: '#3b0764' },
};

const useChartColors = () => CHART_COLORS[useAppTheme().theme];

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

function heat(low: string, high: string, t: number): CSSProperties {
  const to = channels(high);
  const rgb = channels(low).map((c, i) => Math.round(c + (to[i] - c) * t));
  const [r, g, b] = rgb.map(c => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return { backgroundColor: `rgb(${rgb.join(' ')})`, color: luminance > 0.18 ? '#111827' : '#ffffff' };
}

/* ------------------------------------------------- spotlight and tooltip */

interface Chart {
  /** The player spotlighted across every chart, if any. */
  focus: string | null;
  toggle: (id: string) => void;
  tip: (el: Element | null, title?: string, detail?: string) => void;
}

const ChartContext = createContext<Chart>({ focus: null, toggle: () => {}, tip: () => {} });

export function ChartProvider({ children }: { children: ReactNode }) {
  const [focus, setFocus] = useState<string | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; title: string; detail?: string } | null>(null);

  useEffect(() => {
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, []);

  const value = useMemo<Chart>(() => ({
    focus,
    toggle: id => setFocus(cur => (cur === id ? null : id)),
    tip: (el, title, detail) => {
      if (!el || !title) return setTip(null);
      const box = el.getBoundingClientRect();
      const x = Math.min(Math.max(box.left + box.width / 2, 90), window.innerWidth - 90);
      setTip({ x, y: box.top - 6, title, detail });
    },
  }), [focus]);

  return (
    <ChartContext.Provider value={value}>
      {children}
      {tip && (
        <div
          role="tooltip"
          data-keep-colors
          className="fixed z-50 max-w-44 -translate-x-1/2 -translate-y-full pointer-events-none rounded-lg border border-white/20 bg-black/90 px-3 py-1.5 text-center text-xs text-white shadow-lg"
          style={{ left: tip.x, top: tip.y }}
        >
          <div className="font-bold">{tip.title}</div>
          {tip.detail && <div className="text-white/70">{tip.detail}</div>}
        </div>
      )}
    </ChartContext.Provider>
  );
}

function useSpotlight() {
  const { focus } = useContext(ChartContext);
  return (id: string) => (focus && focus !== id ? 'opacity-20' : '');
}

const initials = (name: string) => {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : name.slice(0, 2)).toUpperCase();
};

function Avatar({ person, className = 'size-6' }: { person: Person; className?: string }) {
  return person.profilePicUrl ? (
    <img src={person.profilePicUrl} alt="" className={`${className} shrink-0 rounded-full object-cover`} />
  ) : (
    <span className={`${className} shrink-0 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-bold text-white`}>
      {initials(person.name)}
    </span>
  );
}

/** A player's face: hover for the numbers, tap to spotlight them everywhere. */
function Face({ person, detail, className }: { person: Person; detail?: string; className?: string }) {
  const { focus, toggle, tip } = useContext(ChartContext);
  const show = (e: { currentTarget: Element }) => tip(e.currentTarget, person.name, detail);
  return (
    <button
      type="button"
      onClick={() => toggle(person.id)}
      onPointerEnter={show}
      onPointerLeave={() => tip(null)}
      onFocus={show}
      onBlur={() => tip(null)}
      aria-pressed={focus === person.id}
      aria-label={detail ? `${person.name}: ${detail}` : person.name}
      className={`block shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        focus === person.id ? 'ring-2 ring-primary' : ''
      }`}
    >
      <Avatar person={person} className={className} />
    </button>
  );
}

export function SpotlightBar({ people }: { people: Person[] }) {
  const { focus } = useContext(ChartContext);
  const current = people.find(p => p.id === focus);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {people.map(p => <Face key={p.id} person={p} className="size-8" />)}
      <span className="ml-1 text-xs text-white/60">{current ? current.name : 'Tap a player to spotlight'}</span>
    </div>
  );
}

/* ----------------------------------------------------------------- layout */

export function Panel({ title, hint, children, className = '' }: {
  title: string; hint?: string; children: ReactNode; className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-5 ${className}`}>
      <h2 className="text-lg font-bold leading-tight text-white">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-white/60">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function StatTile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/10 bg-white/5 p-3 sm:p-4">
      <div className="text-xs text-white/60">{label}</div>
      <div className="truncate text-xl font-bold text-white sm:text-2xl" title={value}>{value}</div>
      {detail && <div className="truncate text-xs text-white/60" title={detail}>{detail}</div>}
    </div>
  );
}

function PlayerRow({ person, value, children }: { person: Person; value: string; children: ReactNode }) {
  const dim = useSpotlight();
  return (
    <div className={`flex items-center gap-2 transition-opacity ${dim(person.id)}`}>
      <Face person={person} />
      <span className="w-20 shrink-0 truncate text-xs text-white sm:w-24" title={person.name}>{person.name}</span>
      <div className="relative h-7 min-w-0 flex-1">{children}</div>
      <span className="w-8 shrink-0 text-right text-xs font-bold tabular-nums text-white">{value}</span>
    </div>
  );
}

/** Tick labels lined up with the track inside PlayerRow. */
function RowAxis({ labels }: { labels: string[] }) {
  return (
    <div className="ml-[120px] mr-10 mt-1 flex justify-between text-[11px] text-white/60 sm:ml-[136px]">
      {labels.map((label, i) => <span key={i}>{label}</span>)}
    </div>
  );
}

/* ---------------------------------------------------------------- columns */

interface Column { person: Person; value: number | null; label: string; detail: string; strong?: boolean }

function Columns({ columns, max, height, average, names }: {
  columns: Column[]; max: number; height: number; average?: number; names?: boolean;
}) {
  const { mark } = useChartColors();
  const dim = useSpotlight();
  return (
    <div className="flex">
      <div className="min-w-0 flex-1 overflow-x-auto pb-1">
        <div className={`relative flex min-w-fit ${names ? 'pl-8' : ''}`}>
          {columns.map(({ person, value, label, detail, strong }) => (
            <div key={person.id} className={`flex min-w-7 flex-1 flex-col items-center transition-opacity ${dim(person.id)}`}>
              <div className="flex w-full items-end justify-center border-b border-white/20" style={{ height }}>
                <div
                  className={`w-3/4 max-w-6 rounded-t ${strong ? '' : 'bg-white/30'}`}
                  style={{ height: `${((value ?? 0) / max) * 100}%`, backgroundColor: strong ? mark : undefined }}
                />
              </div>
              <span className={`my-1 text-xs tabular-nums ${value ? 'font-bold text-white' : 'text-white/50'}`}>{label}</span>
              <Face person={person} detail={detail} />
              {names && (
                <div className="relative h-16 w-full">
                  <span className="absolute right-1/2 top-1 max-w-20 origin-top-right -rotate-45 truncate text-[11px] text-white/70">
                    {person.name}
                  </span>
                </div>
              )}
            </div>
          ))}
          {average !== undefined && (
            <div
              className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-white/70 text-white/70"
              style={{ top: height * (1 - average / max), borderColor: 'currentColor' }}
            />
          )}
        </div>
      </div>
      {average !== undefined && (
        <div className="relative w-12 shrink-0">
          <span
            className="absolute left-1.5 -translate-y-1/2 text-xs leading-tight text-white/70"
            style={{ top: height * (1 - average / max) }}
          >
            Avg<br /><b className="text-white">{Math.round(average)}</b>
          </span>
        </div>
      )}
    </div>
  );
}

export function OvrChart({ players }: { players: Player[] }) {
  const average = mean(players.flatMap(p => (p.ovr === null ? [] : [p.ovr]))) ?? undefined;
  return (
    <Columns
      names
      max={100}
      height={220}
      average={average}
      columns={players.map(p => ({
        person: p,
        value: p.ovr,
        label: p.ovr === null ? '–' : String(Math.round(p.ovr)),
        detail: p.ovr === null || average === undefined ? 'Not rated' : `${signed(p.ovr - average)} against the average`,
        strong: true,
      }))}
    />
  );
}

export function AwardRace({ title, people, counts }: {
  title: string; people: Person[]; counts: Record<string, number>;
}) {
  const sorted = people.map(p => counts[p.id] ?? 0).sort((a, b) => b - a);
  const total = sorted.reduce((sum, n) => sum + n, 0);
  const [first = 0, second = 0] = sorted;
  const share = total ? first / total : 0;
  const verdict = !total ? 'No votes'
    : first === second ? 'Tie'
    : share >= 0.6 ? 'Landslide'
    : first - second === 1 ? 'By one vote'
    : 'Clear win';

  return (
    <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 p-3">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="truncate text-sm font-bold text-white" title={title}>{title}</h3>
        <span className="shrink-0 text-xs text-white/70">
          {verdict}{total > 0 && ` · ${Math.round(share * 100)}%`}
        </span>
      </div>
      <Columns
        max={Math.max(first, 1)}
        height={72}
        columns={people.map(p => {
          const n = counts[p.id] ?? 0;
          return { person: p, value: n, label: String(n), detail: `${n} of ${total} votes`, strong: n > 0 && n === first };
        })}
      />
    </div>
  );
}

/* ----------------------------------------------------------------- skills */

export function SkillGrid({ players, skills }: { players: Player[]; skills: Array<Attribute & { avg: number }> }) {
  const { mark, low } = useChartColors();
  const dim = useSpotlight();
  const values = players.flatMap(p => skills.flatMap(s => p.skills[s.id] ?? []));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const shade = (v: number) => heat(low, mark, max > min ? (v - min) / (max - min) : 1);

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full sm:table-fixed border-separate border-spacing-0.5 text-xs tabular-nums">
          <thead>
            <tr className="text-white/70">
              <th className="text-left font-normal sm:w-44">Player</th>
              {skills.map(s => (
                <th key={s.id} className="px-1 pb-1 font-normal" title={s.name}>
                  <span className="uppercase sm:hidden">{s.name.slice(0, 3)}</span>
                  <span className="hidden capitalize sm:inline">{s.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map(p => (
              <tr key={p.id} className={`transition-opacity ${dim(p.id)}`}>
                <th scope="row" className="pr-2 text-left font-normal text-white">
                  <span className="flex items-center gap-2">
                    <Face person={p} />
                    <span className="max-w-16 truncate sm:max-w-36" title={p.name}>{p.name}</span>
                  </span>
                </th>
                {skills.map(s => {
                  const v = p.skills[s.id];
                  return v === undefined
                    ? <td key={s.id} className="h-8 rounded bg-white/5 text-center text-white/50">–</td>
                    : <td key={s.id} className="h-8 min-w-8 rounded text-center font-bold" style={shade(v)}>{Math.round(v)}</td>;
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-white">
              <th scope="row" className="pt-1 text-left font-normal text-white/70">Squad average</th>
              {skills.map(s => <td key={s.id} className="pt-1 text-center font-bold">{Math.round(s.avg)}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2 text-xs text-white/60">
        {Math.round(min)}
        <span className="h-2 w-28 rounded-full" style={{ background: `linear-gradient(to right, ${low}, ${mark})` }} />
        {Math.round(max)}
      </div>
    </>
  );
}

/** Shared radar centre: a step below the lowest score, so shapes are comparable and distinct. */
export function radarFloor(players: Player[]) {
  const values = players.flatMap(p => Object.values(p.skills));
  return values.length ? Math.max(0, Math.floor(Math.min(...values) / 10) * 10 - 10) : 0;
}

export function PlayerRadar({ player, skills, floor }: {
  player: Player; skills: Array<Attribute & { avg: number }>; floor: number;
}) {
  const { mark } = useChartColors();
  const dim = useSpotlight();
  const R = 60;
  const at = (i: number, r: number) => {
    const angle = (i / skills.length) * 2 * Math.PI - Math.PI / 2;
    return [100 + Math.cos(angle) * r, 84 + Math.sin(angle) * r];
  };
  const radius = (v: number) => (Math.max(0, v - floor) / (100 - floor)) * R;
  const shape = (value: (s: Attribute & { avg: number }) => number) =>
    skills.map((s, i) => at(i, radius(value(s))).join(',')).join(' ');

  const rated = skills.filter(s => player.skills[s.id] !== undefined)
    .sort((a, b) => player.skills[b.id] - player.skills[a.id]);
  const best = rated[0];
  const worst = rated[rated.length - 1];

  return (
    <div className={`min-w-0 rounded-xl border border-white/10 bg-white/5 p-3 transition-opacity ${dim(player.id)}`}>
      <div className="flex items-center gap-2">
        <Face person={player} />
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-white" title={player.name}>{player.name}</span>
        <span className="text-sm font-bold text-white">{player.ovr === null ? '–' : Math.round(player.ovr)}</span>
      </div>
      <svg
        viewBox="0 0 200 168"
        className="w-full text-white/70"
        role="img"
        aria-label={`${player.name}: ${rated.map(s => `${s.name} ${Math.round(player.skills[s.id])}`).join(', ') || 'not rated'}`}
      >
        {[1 / 3, 2 / 3, 1].map(f => (
          <polygon key={f} points={skills.map((_, i) => at(i, R * f).join(',')).join(' ')} fill="none" stroke="currentColor" strokeOpacity={0.25} />
        ))}
        {rated.length > 0 && (
          <polygon points={shape(s => player.skills[s.id] ?? floor)} fill={mark} fillOpacity={0.25} stroke={mark} strokeWidth={2} strokeLinejoin="round" />
        )}
        <polygon points={shape(s => s.avg)} fill="none" stroke="currentColor" strokeWidth={1.5} strokeDasharray="4 3" />
        {skills.map((s, i) => {
          const [x, y] = at(i, R + 13);
          return (
            <text key={s.id} x={x} y={y} fill="currentColor" fontSize={11} textAnchor="middle" dominantBaseline="middle">
              {s.name.slice(0, 3).toUpperCase()}
            </text>
          );
        })}
      </svg>
      {best && worst && best !== worst && (
        <div className="grid grid-cols-2 gap-1 text-xs capitalize text-white/80">
          <span className="flex min-w-0 items-center" title={`Best: ${best.name}`}>
            <ChevronUp className="size-3.5 shrink-0" aria-label="Best" /><span className="truncate">{best.name}</span>
          </span>
          <span className="flex min-w-0 items-center justify-end" title={`Weakest: ${worst.name}`}>
            <ChevronDown className="size-3.5 shrink-0" aria-label="Weakest" /><span className="truncate">{worst.name}</span>
          </span>
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- voting */

const ROW = 40;

/** Voters on the left, nominees on the right, one line per vote (thicker = more awards). */
export function VoteMap({ people, records, awards }: {
  people: Person[]; records: VoteRecord[]; awards: Array<{ id: string; name: string }>;
}) {
  const { mark } = useChartColors();
  const { focus } = useContext(ChartContext);
  const [award, setAward] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const active = hover ?? focus;

  const all = useMemo(() => voteFlows(records, null), [records]);
  const flows = award ? voteFlows(records, award) : all;
  const received = (list: typeof all, id: string) =>
    list.reduce((sum, f) => sum + (f.to === id ? f.count : 0), 0);

  // Ordered by total votes whatever the filter, so nobody jumps around.
  const nominees = useMemo(
    () => [...people].sort((a, b) => received(all, b.id) - received(all, a.id)),
    [people, all],
  );
  const top = Math.max(0, ...people.map(p => received(flows, p.id)));
  const voters = new Set(flows.map(f => f.from));
  const lit = (from: string, to: string) => (active ? from === active || to === active : received(flows, to) === top);
  const touches = (id: string) =>
    !active || id === active || flows.some(f => (f.from === active && f.to === id) || (f.to === active && f.from === id));

  const byId = new Map(people.map(p => [p.id, p]));
  const mutual = all.filter(f => f.from < f.to && all.some(o => o.from === f.to && o.to === f.from));

  const y = (index: number) => index * ROW + ROW / 2;
  const height = people.length * ROW;
  const hoverProps = (id: string) => ({ onPointerEnter: () => setHover(id), onPointerLeave: () => setHover(null) });

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {[{ id: null, name: 'All awards' }, ...awards].map(a => (
          <button
            key={a.id ?? 'all'}
            type="button"
            aria-pressed={award === a.id}
            onClick={() => setAward(a.id)}
            className={`rounded-full border px-3 py-1 text-xs text-white transition-colors ${
              award === a.id ? 'border-primary bg-primary/20 font-bold' : 'border-white/20 hover:bg-white/10'
            }`}
          >
            {a.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)_minmax(0,8rem)] gap-x-2 text-xs text-white sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_minmax(0,12rem)]">
        <div className="pb-1 text-white/60">Voter</div>
        <div />
        <div className="pb-1 text-white/60">Voted for</div>

        <div>
          {people.map(p => (
            <div
              key={p.id}
              {...hoverProps(p.id)}
              className={`flex items-center gap-2 transition-opacity ${touches(p.id) && voters.has(p.id) ? '' : 'opacity-30'}`}
              style={{ height: ROW }}
            >
              <Face person={p} detail={voters.has(p.id) ? undefined : 'Did not vote'} />
              <span className="truncate" title={p.name}>{p.name}</span>
            </div>
          ))}
        </div>

        <div className="relative overflow-hidden" style={{ height }}>
          {/* Pitch markings */}
          <div className="absolute inset-0 rounded border border-white/10" />
          <div className="absolute inset-y-0 left-1/2 border-l border-white/10" />
          <div className="absolute left-1/2 top-1/2 size-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
          <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="absolute inset-0 size-full text-white" aria-hidden="true">
            {[...flows]
              .sort((a, b) => Number(lit(a.from, a.to)) - Number(lit(b.from, b.to)))
              .map(f => {
                const y1 = y(people.findIndex(p => p.id === f.from));
                const y2 = y(nominees.findIndex(p => p.id === f.to));
                const on = lit(f.from, f.to);
                return (
                  <path
                    key={`${f.from}>${f.to}`}
                    d={`M0,${y1} C50,${y1} 50,${y2} 100,${y2}`}
                    fill="none"
                    stroke={on ? mark : 'currentColor'}
                    strokeOpacity={on ? 0.9 : active ? 0.08 : 0.3}
                    strokeWidth={0.5 + f.count * 1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
          </svg>
        </div>

        <div>
          {nominees.map(p => {
            const n = received(flows, p.id);
            return (
              <div
                key={p.id}
                {...hoverProps(p.id)}
                className={`flex items-center gap-2 transition-opacity ${touches(p.id) ? '' : 'opacity-30'}`}
                style={{ height: ROW }}
              >
                <Face person={p} detail={`${n} ${n === 1 ? 'vote' : 'votes'}`} />
                <span className="min-w-0 flex-1 truncate" title={p.name}>{p.name}</span>
                <span className={`tabular-nums ${n ? 'font-bold' : 'text-white/50'}`}>{n}</span>
              </div>
            );
          })}
        </div>
      </div>

      {mutual.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-white/60">
          Voted for each other
          {mutual.map(f => (
            <span key={`${f.from}${f.to}`} className="flex items-center gap-1 rounded-full border border-white/20 p-1">
              <Face person={byId.get(f.from)!} />
              <ArrowLeftRight className="size-3" />
              <Face person={byId.get(f.to)!} />
            </span>
          ))}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------- the verdict */

/** OVR against award votes, split into quadrants at the squad averages. */
export function HypeChart({ players }: { players: Player[] }) {
  const dim = useSpotlight();
  const rated = players.filter(p => p.ovr !== null);
  const ovrs = rated.map(p => p.ovr!);
  const pad = Math.max(1, (Math.max(...ovrs) - Math.min(...ovrs)) * 0.1);
  const x0 = Math.min(...ovrs) - pad;
  const x1 = Math.max(...ovrs) + pad;
  const yMax = Math.max(1, ...rated.map(p => p.votes));
  const left = (v: number) => ((v - x0) / (x1 - x0)) * 100;
  const bottom = (v: number) => 14 + (v / yMax) * 72;
  const midX = left(mean(ovrs)!);
  const midY = bottom(mean(rated.map(p => p.votes))!);

  return (
    <>
      <div className="relative h-80 overflow-hidden rounded-lg border border-white/20">
        <div className="absolute inset-y-0 border-l border-white/20" style={{ left: `${midX}%` }} />
        <div className="absolute inset-x-0 border-t border-white/20" style={{ bottom: `${midY}%` }} />
        <span className="absolute left-2 top-1.5 text-xs font-bold text-white/60">Overhyped</span>
        <span className="absolute right-2 top-1.5 text-xs font-bold text-white/60">Proven</span>
        <span className="absolute bottom-1 left-2 text-xs font-bold text-white/60">Off the radar</span>
        <span className="absolute bottom-1 right-2 text-xs font-bold text-white/60">Overlooked</span>
        {rated.map(p => (
          <div
            key={p.id}
            className={`absolute -translate-x-1/2 translate-y-1/2 transition-opacity hover:z-10 ${dim(p.id)}`}
            style={{ left: `${left(p.ovr!)}%`, bottom: `${bottom(p.votes)}%` }}
          >
            <Face person={p} detail={`${Math.round(p.ovr!)} OVR, ${p.votes} ${p.votes === 1 ? 'vote' : 'votes'}`} className="size-8" />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-white/60">
        <span>{Math.round(Math.min(...ovrs))} OVR</span>
        <span>Up: more votes. Right: higher OVR.</span>
        <span>{Math.round(Math.max(...ovrs))} OVR</span>
      </div>
    </>
  );
}

/** Stars are a gut call, skills are itemised. The gap shows where they disagree. */
export function GutCheck({ players }: { players: Player[] }) {
  const { mark } = useChartColors();
  const rows = players
    .map(p => ({ p, gap: p.ovr !== null && p.stars !== null ? p.stars - p.ovr : null }))
    .sort((a, b) => Math.abs(b.gap ?? -1) - Math.abs(a.gap ?? -1));
  const values = players.flatMap(p => [p.ovr, p.stars]).filter((v): v is number => v !== null);
  const floor = Math.max(0, Math.floor(Math.min(...values) / 10) * 10 - 10);
  const at = (v: number) => ((v - floor) / (100 - floor)) * 100;

  return (
    <>
      <div className="mb-2 flex gap-4 text-xs text-white/70">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ backgroundColor: mark }} />Skills</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full border-2" style={{ borderColor: mark }} />Stars</span>
      </div>
      {rows.map(({ p, gap }) => (
        <PlayerRow key={p.id} person={p} value={gap === null ? '–' : signed(gap)}>
          <div className="absolute inset-x-0 top-1/2 border-t border-white/10" />
          {gap !== null && (
            <>
              <div
                className="absolute top-1/2 h-0.5 -translate-y-1/2 opacity-60"
                style={{ left: `${at(Math.min(p.ovr!, p.stars!))}%`, width: `${Math.abs(at(p.stars!) - at(p.ovr!))}%`, backgroundColor: mark }}
              />
              <i className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${at(p.ovr!)}%`, backgroundColor: mark }} />
              <i className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2" style={{ left: `${at(p.stars!)}%`, borderColor: mark }} />
            </>
          )}
        </PlayerRow>
      ))}
      <RowAxis labels={[String(floor), '100']} />
    </>
  );
}

export function JudgeChart({ players, judges }: { players: Player[]; judges: Judge[] }) {
  const { mark } = useChartColors();
  const byId = new Map(players.map(p => [p.id, p]));
  const max = Math.max(1, ...judges.map(j => Math.abs(j.bias ?? 0)));
  return (
    <>
      {[...judges].sort((a, b) => (a.bias ?? Infinity) - (b.bias ?? Infinity)).map(({ id, bias }) => (
        <PlayerRow key={id} person={byId.get(id)!} value={bias === null ? '–' : signed(bias)}>
          <div className="absolute inset-y-0 left-1/2 border-l border-white/30" />
          {bias !== null && (
            <div
              className={`absolute top-1/2 h-3.5 -translate-y-1/2 ${bias < 0 ? 'right-1/2 rounded-l' : 'left-1/2 rounded-r'}`}
              style={{ width: `${(Math.abs(bias) / max) * 50}%`, backgroundColor: mark }}
            />
          )}
        </PlayerRow>
      ))}
      <RowAxis labels={['Harsh', 'Generous']} />
    </>
  );
}

export function SplitChart({ players, splits }: { players: Player[]; splits: Split[] }) {
  const { mark } = useChartColors();
  const byId = new Map(players.map(p => [p.id, p]));
  const all = splits.flatMap(s => s.scores.map(x => x.score));
  const floor = Math.floor(Math.min(...all) / 10) * 10;
  const ceiling = Math.max(floor + 10, Math.ceil(Math.max(...all) / 10) * 10);
  const at = (v: number) => ((v - floor) / (ceiling - floor)) * 100;
  return (
    <>
      {[...splits].sort((a, b) => b.spread - a.spread).map(({ id, scores, spread }) => (
        <PlayerRow key={id} person={byId.get(id)!} value={scores.length ? String(Math.round(spread)) : '–'}>
          <div className="absolute inset-x-0 top-1/2 border-t border-white/10" />
          {scores.map(s => (
            <i
              key={s.from}
              className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60"
              style={{ left: `${at(s.score)}%`, backgroundColor: mark }}
            />
          ))}
        </PlayerRow>
      ))}
      <RowAxis labels={[String(floor), String(ceiling)]} />
    </>
  );
}
