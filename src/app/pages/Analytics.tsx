import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Lightbulb } from 'lucide-react';
import { API_BASE_URL, getAuthHeaders } from '../lib/supabase';
import { formatAwardName } from '../lib/awards';
import { useAppTheme } from '../lib/theme';
import {
  buildPlayers, formerMembers, judgeRatings, mean, mostOverlooked, squadSkills,
  type Attribute, type Averages, type Person, type RatingRecord, type VoteRecord,
} from '../lib/analysis';
import {
  AwardRace, ChartProvider, GutCheck, HypeChart, JudgeChart, OvrChart, Panel, PlayerRadar,
  SkillGrid, SplitChart, SpotlightBar, StatTile, VoteMap, radarFloor,
} from '../components/AnalysisCharts';
import PageLoader from '../components/PageLoader';
import SessionResultsNav from '../components/SessionResultsNav';
import { toast } from 'sonner';

interface Group {
  id: string;
  name: string;
  sessionEnded?: boolean;
  attributes: Attribute[];
  awardCategories: Array<{ id: string; name: string }>;
}

interface RatingsResponse {
  ratings?: RatingRecord[];
  averages?: Averages;
  starRatings?: Record<string, { percentage: number }>;
}

interface VotesResponse {
  votes?: VoteRecord[];
  results?: Record<string, Record<string, number>>;
}

const get = async (path: string) => {
  const res = await fetch(`${API_BASE_URL}${path}`, { headers: getAuthHeaders() });
  return { ok: res.ok, data: await res.json() };
};

export default function Analytics() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const { tokens } = useAppTheme();
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<Person[]>([]);
  const [ratings, setRatings] = useState<RatingsResponse>({});
  const [votes, setVotes] = useState<VotesResponse>({});
  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => { loadAnalyticsData(); }, [groupId]);

  const loadAnalyticsData = async () => {
    try {
      const groupRes = await get(`/group/${groupId}`);
      if (!groupRes.ok) { toast.error('Failed to load group'); navigate('/dashboard'); return; }
      if (!groupRes.data.group.sessionEnded) {
        setRedirecting(true);
        toast.info('Analytics are available after the session ends.');
        navigate(`/group/${groupId}`, { replace: true });
        return;
      }

      const [membersRes, ratingsRes, votesRes] = await Promise.all([
        get(`/group/${groupId}/members`),
        get(`/group/${groupId}/ratings`),
        get(`/group/${groupId}/votes`),
      ]);
      setGroup(groupRes.data.group);
      if (membersRes.ok) setMembers(membersRes.data.members);
      if (ratingsRes.ok) setRatings(ratingsRes.data);
      if (votesRes.ok) setVotes(votesRes.data);
      if (!membersRes.ok || !ratingsRes.ok || !votesRes.ok) toast.error('Some analysis data failed to load');
    } catch {
      toast.error('Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const stats = useMemo(() => {
    const records = votes.votes ?? [];
    const players = buildPlayers(members, ratings.averages ?? {}, ratings.starRatings ?? {}, records);
    const rated = players.filter(p => p.ovr !== null);
    const skills = squadSkills(players, group?.attributes ?? []);
    return {
      records,
      players,
      rated,
      skills,
      ranked: [...skills].sort((a, b) => b.avg - a.avg),
      squadOvr: mean(rated.map(p => p.ovr!)),
      overlooked: mostOverlooked(players),
      electorate: [...players, ...formerMembers(members, records)] as Person[],
      ...judgeRatings(players, ratings.ratings ?? []),
    };
  }, [group, members, ratings, votes]);

  if (loading || redirecting) {
    return <PageLoader />;
  }

  if (!group) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-white text-xl">Group not found</div>
      </div>
    );
  }

  const { records, players, rated, skills, ranked, squadOvr, overlooked, electorate, judges, splits } = stats;
  const awards = group.awardCategories.map(a => ({ id: a.id, name: formatAwardName(a.name) }));
  const hasRatings = rated.length > 0;
  const hasVotes = records.length > 0;
  const hasStars = players.some(p => p.ovr !== null && p.stars !== null);
  const judgesDiffer = splits.some(s => s.spread >= 1);
  const strongest = ranked[0];
  const weakest = ranked[ranked.length - 1];
  const memberIds = new Set(members.map(m => m.id));
  const ballots = records.filter(r => memberIds.has(r.voterId)).length;
  const top = rated[0];
  const last = rated[rated.length - 1];

  return (
    <div className={`min-h-screen -mt-20 bg-gradient-to-br ${tokens.bgGradient} px-3 sm:px-6 pt-[5.75rem] sm:pt-[6.5rem] pb-28`}>
      <div className="max-w-7xl mx-auto">
        <div className="mb-5">
          <h1 className="text-2xl sm:text-4xl font-bold text-white flex items-center gap-2">
            <Lightbulb className={`w-7 h-7 ${tokens.accentText}`} />
            Analysis
          </h1>
          <p className="text-sm sm:text-base text-white/60 mt-0.5">{group.name}, final results</p>
        </div>

        <ChartProvider>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {hasRatings && squadOvr !== null && (
              <>
                <StatTile label="Squad OVR" value={String(Math.round(squadOvr))} detail={`${rated.length} of ${players.length} rated`} />
                <StatTile label="Top to bottom gap" value={String(Math.round(top.ovr!) - Math.round(last.ovr!))} detail={`${top.name} to ${last.name}`} />
              </>
            )}
            {strongest && weakest && strongest !== weakest && (
              <>
                <StatTile label="Strongest skill" value={capitalise(strongest.name)} detail={`${Math.round(strongest.avg)} average`} />
                <StatTile label="Weakest skill" value={capitalise(weakest.name)} detail={`${Math.round(weakest.avg)} average`} />
              </>
            )}
            {overlooked && (
              <StatTile
                label="Most overlooked"
                value={overlooked.name}
                detail={`${Math.round(overlooked.ovr!)} OVR, ${overlooked.votes} ${overlooked.votes === 1 ? 'vote' : 'votes'}`}
              />
            )}
            {hasVotes && (
              <StatTile label="Turnout" value={`${Math.round((ballots / members.length) * 100)}%`} detail={`${ballots} of ${members.length} voted`} />
            )}
          </div>

          {(hasRatings || hasVotes) && <SpotlightBar people={players} />}

          <div className="space-y-4">
            {hasRatings ? (
              <>
                <Panel title="Overall ratings">
                  <OvrChart players={players} />
                </Panel>

                <Panel title="Skill grid" hint="Brighter or deeper colour means a higher score.">
                  <SkillGrid players={players} skills={skills} />
                </Panel>

                {skills.length >= 3 && (
                  <Panel title="Player shapes" hint={`Filled: the player. Dashed: squad average. Centre is ${radarFloor(players)}, edge is 100.`}>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
                      {players.map(p => <PlayerRadar key={p.id} player={p} skills={skills} floor={radarFloor(players)} />)}
                    </div>
                  </Panel>
                )}
              </>
            ) : (
              <Panel title="Ratings" hint="No ratings to analyse." children={null} />
            )}

            {hasVotes ? (
              <>
                <Panel title="Award races" hint="Percentage is the winner's share of the vote.">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {awards.map(a => (
                      <AwardRace key={a.id} title={a.name} people={electorate} counts={votes.results?.[a.id] ?? {}} />
                    ))}
                  </div>
                </Panel>

                <Panel title="Vote map" hint="Highlighted lines went to the leader. Thicker lines mean more awards.">
                  <VoteMap people={electorate} records={records} awards={awards} />
                </Panel>
              </>
            ) : (
              <Panel title="Votes" hint="No votes to analyse." children={null} />
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              {hasRatings && hasVotes && (
                <Panel title="Hype check" hint="Do the votes match the ratings? Lines mark the averages.">
                  <HypeChart players={players} />
                </Panel>
              )}
              {hasStars && (
                <Panel title="Stars against skills" hint="Plus: stars flatter them. Minus: stars undersell them.">
                  <GutCheck players={players} />
                </Panel>
              )}
              {judgesDiffer && (
                <>
                  <Panel title="Harsh or generous" hint="Points above or below what others gave the same players.">
                    <JudgeChart players={players} judges={judges} />
                  </Panel>
                  <Panel title="Split opinions" hint="One dot per rater. The number is the gap between highest and lowest.">
                    <SplitChart players={players} splits={splits} />
                  </Panel>
                </>
              )}
            </div>
          </div>
        </ChartProvider>
      </div>
      <SessionResultsNav
        activeView="analysis"
        onShowroom={() => navigate(`/group/${groupId}`)}
        onTrophies={() => navigate(`/group/${groupId}?tab=trophies`)}
      />
    </div>
  );
}

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
