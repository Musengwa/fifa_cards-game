-- =====================================================================
-- Test scenario seed for kv_store_44e0fa0c
--
-- Creator: john doe (b655ce9b-8604-48ed-b3e5-cd5b77a5a5da)
--
--  1. group_seed_ended       - session ENDED, cards released, analytics visible
--                              all 11 users, 6 attributes, 3 awards, everyone rated & voted
--  2. group_seed_restricted  - INCOMPLETE, RESTRICTED (cards hidden, analytics hidden)
--                              only 6 members, 6 attributes, 3 awards, partial ratings/votes
--  3. group_seed_open        - INCOMPLETE, NO RESTRICTION (cards released, analytics visible)
--                              all 11 users, 6 attributes (the app max), 3 awards, partial ratings/votes
--
-- Every attribute has a description (shown on hover on the card), and every
-- test user gets a playing position on their profile.
--
-- Values are random, but each user has a "bias" (skill level) and each award has
-- weighted favourites, so there are clear-ish winners every run.
-- Safe to re-run: previous seed data is wiped first.
-- Paste the whole file into the Supabase SQL editor and run it.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0. Clean up any previous seed run
-- ---------------------------------------------------------------------
DELETE FROM kv_store_44e0fa0c
WHERE key LIKE 'group:group_seed_%'
   OR key LIKE 'rating:group_seed_%'
   OR key LIKE 'vote:group_seed_%';

UPDATE kv_store_44e0fa0c
SET value = COALESCE(
  (SELECT jsonb_agg(e) FROM jsonb_array_elements_text(value) AS e WHERE e NOT LIKE 'group_seed_%'),
  '[]'::jsonb)
WHERE key LIKE 'userGroups:%' AND jsonb_typeof(value) = 'array';

-- ---------------------------------------------------------------------
-- 1. Helper tables (temporary, dropped at COMMIT)
-- ---------------------------------------------------------------------
CREATE TEMP TABLE seed_users (uid text PRIMARY KEY, label text, bias numeric) ON COMMIT DROP;
INSERT INTO seed_users VALUES
  ('b655ce9b-8604-48ed-b3e5-cd5b77a5a5da', 'john doe', 88),
  ('767a9e74-8ddf-45f5-858f-9bf8b07b6c83', 'test7',    84),
  ('dd5950c3-7ef6-44da-9872-1f84551dcf45', 'test6',    80),
  ('173cbdd7-04f3-4751-907a-5d11a153a8fa', 'test1',    74),
  ('7ad4e00a-e7d4-460c-a233-67bfdb908382', 'test10',   70),
  ('52372c5c-26b9-4bb3-84ed-5d6261fce480', 'test8',    66),
  ('12b68c6e-9059-44ea-8e10-66b20770f657', 'test3',    62),
  ('c7826a56-7207-4127-b78f-6d2728700a77', 'test2',    57),
  ('c2674bc1-2a05-43ef-aa9b-d57909efe9d2', 'test4',    52),
  ('8a459a2f-f6e0-4a0d-8d0d-a901c9d35507', 'test5',    47),
  ('b1dd66d9-83fc-49db-ba1c-a5ab53e88ca4', 'test9',    42);

-- rate_pct / vote_pct = chance each rating pair / each voter actually submitted
CREATE TEMP TABLE seed_groups (
  gid text PRIMARY KEY, name text, description text, members text[],
  cards_released boolean, analytics_visible boolean, session_ended boolean,
  rate_pct numeric, vote_pct numeric, created_at timestamptz
) ON COMMIT DROP;

INSERT INTO seed_groups VALUES
  ('group_seed_ended', 'Sunday League Legends', 'Season wrapped up - cards and awards are final.',
     (SELECT array_agg(uid ORDER BY bias DESC) FROM seed_users),
     true,  true,  true,  1.00, 1.00, '2026-12-04 15:00:00+00'),
  ('group_seed_restricted', 'Five-a-Side Elite', 'Invite-only squad. Cards and analytics are locked until the creator releases them.',
     ARRAY['b655ce9b-8604-48ed-b3e5-cd5b77a5a5da',   -- john doe (creator)
           '173cbdd7-04f3-4751-907a-5d11a153a8fa',   -- test1
           'dd5950c3-7ef6-44da-9872-1f84551dcf45',   -- test6
           '767a9e74-8ddf-45f5-858f-9bf8b07b6c83',   -- test7
           '52372c5c-26b9-4bb3-84ed-5d6261fce480',   -- test8
           '7ad4e00a-e7d4-460c-a233-67bfdb908382'],  -- test10
     false, false, false, 0.65, 0.50, '2026-12-04 15:10:00+00'),
  ('group_seed_open', 'Office Cup 2026', 'Open to everyone - still rating and voting.',
     (SELECT array_agg(uid ORDER BY bias DESC) FROM seed_users),
     true,  true,  false, 0.55, 0.55, '2026-12-04 15:20:00+00');

CREATE TEMP TABLE seed_attrs (gid text, attr_id text, name text, description text, ord int) ON COMMIT DROP;
INSERT INTO seed_attrs VALUES
  -- ended: 6 attributes
  ('group_seed_ended','1','Pace','Speed and acceleration, how quickly they get around the pitch.',1),
  ('group_seed_ended','2','Shooting','Finishing, shot power and accuracy in front of goal.',2),
  ('group_seed_ended','3','Passing','Short and long passing accuracy, crossing and vision.',3),
  ('group_seed_ended','4','Dribbling','Ball control, agility and beating players one-on-one.',4),
  ('group_seed_ended','5','Defending','Tackling, marking, interceptions and positioning without the ball.',5),
  ('group_seed_ended','6','Physical','Strength, stamina and aggression in duels.',6),
  -- restricted: 6 attributes
  ('group_seed_restricted','1','Vision','Reading the game and spotting the pass others miss.',1),
  ('group_seed_restricted','2','Finishing','How reliably they convert chances into goals.',2),
  ('group_seed_restricted','3','Stamina','How long they can keep going at full intensity.',3),
  ('group_seed_restricted','4','Heading','Winning aerial duels and accuracy with the head.',4),
  ('group_seed_restricted','5','Tackling','Winning the ball cleanly in challenges.',5),
  ('group_seed_restricted','6','Composure','Staying calm and making good decisions under pressure.',6),
  -- open (no restriction): 6 attributes (app maximum)
  ('group_seed_open','1','Pace','Speed and acceleration, how quickly they get around the pitch.',1),
  ('group_seed_open','2','Shooting','Finishing, shot power and accuracy in front of goal.',2),
  ('group_seed_open','3','Passing','Short and long passing accuracy, crossing and vision.',3),
  ('group_seed_open','4','Dribbling','Ball control, agility and beating players one-on-one.',4),
  ('group_seed_open','5','Vision','Reading the game and spotting the pass others miss.',5),
  ('group_seed_open','6','Banter','Dressing-room energy: jokes, chirps and keeping morale up.',6);

CREATE TEMP TABLE seed_awards (gid text, award_id text, name text, ord int) ON COMMIT DROP;
INSERT INTO seed_awards VALUES
  ('group_seed_ended','1','Ballon d''Or (main)',1), ('group_seed_ended','2','Golden Boot',2), ('group_seed_ended','3','Best Teammate',3),
  ('group_seed_restricted','1','Player of the Season (main)',1), ('group_seed_restricted','2','Best Dribbler',2), ('group_seed_restricted','3','Brick Wall',3),
  ('group_seed_open','1','MVP (main)',1), ('group_seed_open','2','Playmaker',2), ('group_seed_open','3','Best Dressed',3);

-- Vote weights: anyone not listed has weight 1
CREATE TEMP TABLE seed_weights (gid text, award_id text, uid text, weight numeric) ON COMMIT DROP;
INSERT INTO seed_weights VALUES
  -- Sunday League Legends
  ('group_seed_ended','1','b655ce9b-8604-48ed-b3e5-cd5b77a5a5da',8),  -- john doe favourite for Ballon d'Or
  ('group_seed_ended','1','767a9e74-8ddf-45f5-858f-9bf8b07b6c83',5),  -- test7
  ('group_seed_ended','1','dd5950c3-7ef6-44da-9872-1f84551dcf45',3),  -- test6
  ('group_seed_ended','2','767a9e74-8ddf-45f5-858f-9bf8b07b6c83',7),  -- test7 favourite for Golden Boot
  ('group_seed_ended','2','173cbdd7-04f3-4751-907a-5d11a153a8fa',4),  -- test1
  ('group_seed_ended','3','52372c5c-26b9-4bb3-84ed-5d6261fce480',6),  -- test8 favourite for Best Teammate
  ('group_seed_ended','3','7ad4e00a-e7d4-460c-a233-67bfdb908382',4),  -- test10
  -- Five-a-Side Elite
  ('group_seed_restricted','1','dd5950c3-7ef6-44da-9872-1f84551dcf45',7), -- test6
  ('group_seed_restricted','1','b655ce9b-8604-48ed-b3e5-cd5b77a5a5da',5), -- john doe
  ('group_seed_restricted','2','7ad4e00a-e7d4-460c-a233-67bfdb908382',6), -- test10
  ('group_seed_restricted','2','767a9e74-8ddf-45f5-858f-9bf8b07b6c83',3), -- test7
  ('group_seed_restricted','3','52372c5c-26b9-4bb3-84ed-5d6261fce480',6), -- test8
  ('group_seed_restricted','3','173cbdd7-04f3-4751-907a-5d11a153a8fa',3), -- test1
  -- Office Cup 2026
  ('group_seed_open','1','b655ce9b-8604-48ed-b3e5-cd5b77a5a5da',6),  -- john doe
  ('group_seed_open','1','12b68c6e-9059-44ea-8e10-66b20770f657',5),  -- test3
  ('group_seed_open','1','dd5950c3-7ef6-44da-9872-1f84551dcf45',3),  -- test6
  ('group_seed_open','2','c7826a56-7207-4127-b78f-6d2728700a77',6),  -- test2
  ('group_seed_open','2','c2674bc1-2a05-43ef-aa9b-d57909efe9d2',4),  -- test4
  ('group_seed_open','3','8a459a2f-f6e0-4a0d-8d0d-a901c9d35507',7),  -- test5
  ('group_seed_open','3','b1dd66d9-83fc-49db-ba1c-a5ab53e88ca4',4);  -- test9

-- Each user's "true" level per attribute = bias +/- 12, so cards aren't flat
CREATE TEMP TABLE seed_base ON COMMIT DROP AS
SELECT g.gid, u.uid, a.attr_id,
       LEAST(97, GREATEST(20, u.bias + (random() - 0.5) * 24)) AS base
FROM seed_groups g
JOIN seed_attrs a ON a.gid = g.gid
JOIN seed_users u ON u.uid = ANY (g.members);

-- ---------------------------------------------------------------------
-- 2. Groups
-- ---------------------------------------------------------------------
INSERT INTO kv_store_44e0fa0c (key, value)
SELECT 'group:' || g.gid,
       jsonb_build_object(
         'id', g.gid,
         'name', g.name,
         'description', g.description,
         'groupImageUrl', NULL,
         'creatorId', 'b655ce9b-8604-48ed-b3e5-cd5b77a5a5da',
         'attributes', (SELECT jsonb_agg(jsonb_build_object('id', a.attr_id, 'name', a.name, 'description', a.description) ORDER BY a.ord)
                        FROM seed_attrs a WHERE a.gid = g.gid),
         'awardCategories', (SELECT jsonb_agg(jsonb_build_object('id', w.award_id, 'name', w.name) ORDER BY w.ord)
                             FROM seed_awards w WHERE w.gid = g.gid),
         'cardsReleased', g.cards_released,
         'analyticsVisible', g.analytics_visible,
         'sessionEnded', g.session_ended,
         'memberIds', to_jsonb(g.members),
         'createdAt', to_char(g.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
       )
FROM seed_groups g
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- ---------------------------------------------------------------------
-- 2b. Give every test user a playing position
-- ---------------------------------------------------------------------
UPDATE kv_store_44e0fa0c u
SET value = u.value || jsonb_build_object('position', p.pos)
FROM (VALUES
  ('b655ce9b-8604-48ed-b3e5-cd5b77a5a5da', 'ST'),   -- john doe
  ('767a9e74-8ddf-45f5-858f-9bf8b07b6c83', 'LW'),   -- test7
  ('dd5950c3-7ef6-44da-9872-1f84551dcf45', 'CAM'),  -- test6
  ('173cbdd7-04f3-4751-907a-5d11a153a8fa', 'RW'),   -- test1
  ('7ad4e00a-e7d4-460c-a233-67bfdb908382', 'CM'),   -- test10
  ('52372c5c-26b9-4bb3-84ed-5d6261fce480', 'CB'),   -- test8
  ('12b68c6e-9059-44ea-8e10-66b20770f657', 'CDM'),  -- test3
  ('c7826a56-7207-4127-b78f-6d2728700a77', 'LB'),   -- test2
  ('c2674bc1-2a05-43ef-aa9b-d57909efe9d2', 'RB'),   -- test4
  ('8a459a2f-f6e0-4a0d-8d0d-a901c9d35507', 'GK'),   -- test5
  ('b1dd66d9-83fc-49db-ba1c-a5ab53e88ca4', 'CF')    -- test9
) AS p(uid, pos)
WHERE u.key = 'user:' || p.uid;

-- ---------------------------------------------------------------------
-- 3. Link groups to every member's userGroups list
-- ---------------------------------------------------------------------
INSERT INTO kv_store_44e0fa0c (key, value)
SELECT 'userGroups:' || m, jsonb_agg(g.gid ORDER BY g.created_at)
FROM seed_groups g, unnest(g.members) AS m
GROUP BY m
ON CONFLICT (key) DO UPDATE
SET value = kv_store_44e0fa0c.value || (
  SELECT COALESCE(jsonb_agg(e), '[]'::jsonb)
  FROM jsonb_array_elements(EXCLUDED.value) AS e
  WHERE NOT kv_store_44e0fa0c.value @> jsonb_build_array(e)
);

-- ---------------------------------------------------------------------
-- 4. Ratings and votes (random, weighted)
-- ---------------------------------------------------------------------
DO $$
DECLARE
  g        record;
  aw       record;
  rater    text;
  target   text;
  ratings  jsonb;
  votes    jsonb;
  tbias    numeric;
  r        double precision;
  pick     text;
  ts       text;
BEGIN
  FOR g IN SELECT * FROM seed_groups LOOP

    -- Ratings: every member rates every other member (skipped randomly for incomplete groups)
    FOREACH rater IN ARRAY g.members LOOP
      FOREACH target IN ARRAY g.members LOOP
        CONTINUE WHEN rater = target;
        CONTINUE WHEN random() > g.rate_pct;

        SELECT jsonb_object_agg(b.attr_id,
                 LEAST(99, GREATEST(1, round(b.base + (random() - 0.5) * 20)))::int)
          INTO ratings
          FROM seed_base b
         WHERE b.gid = g.gid AND b.uid = target;

        SELECT bias INTO tbias FROM seed_users WHERE uid = target;
        ts := to_char((g.created_at + random() * interval '3 hours') AT TIME ZONE 'UTC',
                      'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

        INSERT INTO kv_store_44e0fa0c (key, value) VALUES (
          format('rating:%s:%s:%s', g.gid, rater, target),
          jsonb_build_object(
            'groupId',    g.gid,
            'fromUserId', rater,
            'toUserId',   target,
            'ratings',    ratings,
            'stars',      (LEAST(5, GREATEST(0.5,
                            round(((tbias / 20.0) + (random()::numeric - 0.5) * 1.5) * 2) / 2)))::float8,
            'timestamp',  ts
          ))
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
      END LOOP;
    END LOOP;

    -- Votes: weighted random pick per award, never yourself
    FOREACH rater IN ARRAY g.members LOOP
      CONTINUE WHEN random() > g.vote_pct;
      votes := '{}'::jsonb;

      FOR aw IN SELECT award_id FROM seed_awards WHERE gid = g.gid ORDER BY ord LOOP
        r := random();
        SELECT y.m INTO pick
          FROM (
            SELECT x.m,
                   SUM(x.w) OVER (ORDER BY x.m) AS cum,
                   SUM(x.w) OVER ()             AS tot
              FROM (
                SELECT mm AS m, COALESCE(sw.weight, 1) AS w
                  FROM unnest(g.members) AS mm
                  LEFT JOIN seed_weights sw
                    ON sw.gid = g.gid AND sw.award_id = aw.award_id AND sw.uid = mm
                 WHERE mm <> rater
              ) x
          ) y
         WHERE y.cum >= r * y.tot
         ORDER BY y.cum
         LIMIT 1;

        votes := votes || jsonb_build_object(aw.award_id, pick);
      END LOOP;

      ts := to_char((g.created_at + random() * interval '3 hours') AT TIME ZONE 'UTC',
                    'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

      INSERT INTO kv_store_44e0fa0c (key, value) VALUES (
        format('vote:%s:%s', g.gid, rater),
        jsonb_build_object('groupId', g.gid, 'voterId', rater, 'votes', votes, 'timestamp', ts))
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
    END LOOP;

  END LOOP;
END $$;

COMMIT;

-- ---------------------------------------------------------------------
-- 5. Sanity checks (optional - run after the seed)
-- ---------------------------------------------------------------------
-- Counts per group
-- SELECT split_part(key, ':', 2) AS gid, split_part(key, ':', 1) AS kind, count(*)
-- FROM kv_store_44e0fa0c
-- WHERE key LIKE 'rating:group_seed_%' OR key LIKE 'vote:group_seed_%'
-- GROUP BY 1, 2 ORDER BY 1, 2;

-- Award results (who is winning)
-- SELECT split_part(v.key, ':', 2) AS gid, a.key AS award_id,
--        u.value->>'name' AS winner, count(*) AS votes
-- FROM kv_store_44e0fa0c v
-- CROSS JOIN LATERAL jsonb_each_text(v.value->'votes') a
-- LEFT JOIN kv_store_44e0fa0c u ON u.key = 'user:' || a.value
-- WHERE v.key LIKE 'vote:group_seed_%'
-- GROUP BY 1, 2, 3 ORDER BY 1, 2, 4 DESC;
