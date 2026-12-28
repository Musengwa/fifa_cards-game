-- Seed a finished Secret Wars group with the existing Doomsday members.
-- Safe to re-run: group, membership, ratings, and votes are upserted.
BEGIN;

CREATE TEMP TABLE secret_wars_targets (
  user_id text PRIMARY KEY,
  member_order integer NOT NULL,
  clutch integer NOT NULL,
  aura integer NOT NULL,
  power integer NOT NULL,
  leadership integer NOT NULL,
  strategy integer NOT NULL,
  teamwork integer NOT NULL,
  stars numeric NOT NULL
) ON COMMIT DROP;

-- Estimated Secret Wars performance scores, ordered by average rating.
INSERT INTO secret_wars_targets VALUES
  ('68aede58-1e09-4845-8b1f-e5b26eac7920', 1, 99, 100, 99, 96, 100, 94, 5.0), -- Dr Doom: 98
  ('baf87391-77e4-41ee-93b6-771a651ead19', 2, 96, 94, 99, 91, 86, 92, 4.5), -- Thor: 93
  ('1647fcef-148e-410a-a208-f6298a70291d', 3, 93, 90, 100, 85, 91, 93, 4.5), -- Bob / Sentry: 92
  ('61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', 4, 88, 99, 97, 83, 96, 77, 4.0), -- Magneto: 90
  ('671c8b1d-d6a5-4969-ba4b-ed3e4614a8f8', 5, 89, 92, 86, 95, 90, 82, 4.5), -- Sue Storm: 89
  ('96181ff4-16c0-4b85-b2be-cd4af5ca1085', 6, 88, 91, 96, 84, 83, 86, 4.0), -- Namor: 88
  ('9fd992ed-7164-4206-902e-cc7bd9d702d2', 7, 90, 85, 82, 93, 91, 81, 4.0), -- Cyclops: 87
  ('65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582', 8, 91, 88, 85, 81, 82, 89, 4.0), -- Shang Chi: 86
  ('55796b17-4476-4a72-9ebb-5dcb03c44733', 9, 89, 91, 88, 74, 78, 84, 4.0), -- Gambit: 84
  ('e08788bc-fcf2-4df8-9462-dec49b4cb5a0', 10, 87, 82, 78, 80, 79, 80, 3.5); -- Yelena: 81

DO $$
DECLARE
  expected_members integer;
  present_members integer;
BEGIN
  SELECT count(*) INTO expected_members FROM secret_wars_targets;

  SELECT count(*) INTO present_members
  FROM secret_wars_targets t
  JOIN kv_store_44e0fa0c u ON u.key = 'user:' || t.user_id;

  IF present_members <> expected_members THEN
    RAISE EXCEPTION 'Expected % existing Secret Wars users, found %', expected_members, present_members;
  END IF;
END $$;

INSERT INTO kv_store_44e0fa0c (key, value)
VALUES (
  'group:group_secret_wars_20261228_doom',
  jsonb_build_object(
    'id', 'group_secret_wars_20261228_doom',
    'name', 'Secret Wars',
    'description', 'Final ratings and awards from the Secret Wars.',
    'createdAt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'creatorId', '68aede58-1e09-4845-8b1f-e5b26eac7920',
    'memberIds', (SELECT jsonb_agg(user_id ORDER BY member_order) FROM secret_wars_targets),
    'attributes', jsonb_build_array(
      jsonb_build_object('id', '1798358024260', 'name', 'clutch', 'description', 'Comes through when a Secret War turns against the team.'),
      jsonb_build_object('id', '1798358050099', 'name', 'Aura', 'description', 'Presence, confidence, and the ability to command a room.'),
      jsonb_build_object('id', '1798358160500', 'name', 'power', 'description', 'Raw strength, abilities, and battlefield impact.'),
      jsonb_build_object('id', 'secret_wars_leadership', 'name', 'leadership', 'description', 'Unites allies and makes hard calls under pressure.'),
      jsonb_build_object('id', 'secret_wars_strategy', 'name', 'strategy', 'description', 'Plans ahead, adapts, and anticipates opposing moves.'),
      jsonb_build_object('id', 'secret_wars_teamwork', 'name', 'teamwork', 'description', 'Coordinates with allies and puts the mission before ego.')
    ),
    'awardCategories', jsonb_build_array(
      jsonb_build_object('id', 'secret_wars_award_1', 'name', 'Battle MVP'),
      jsonb_build_object('id', 'secret_wars_award_2', 'name', 'Master Strategist'),
      jsonb_build_object('id', 'secret_wars_award_3', 'name', 'Best Leader'),
      jsonb_build_object('id', 'secret_wars_award_4', 'name', 'Most Formidable'),
      jsonb_build_object('id', 'secret_wars_award_5', 'name', 'Best Wildcard Moment')
    ),
    'sessionEnded', true,
    'cardsReleased', true,
    'groupImageUrl', null,
    'analyticsVisible', true
  )
)
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

INSERT INTO kv_store_44e0fa0c (key, value)
SELECT 'userGroups:' || t.user_id, jsonb_build_array('group_secret_wars_20261228_doom')
FROM secret_wars_targets t
ON CONFLICT (key) DO UPDATE
SET value = CASE
  WHEN kv_store_44e0fa0c.value @> EXCLUDED.value THEN kv_store_44e0fa0c.value
  ELSE kv_store_44e0fa0c.value || EXCLUDED.value
END;

-- Seed one peer rating for every ordered pair of different group members.
INSERT INTO kv_store_44e0fa0c (key, value)
SELECT
  format('rating:%s:%s:%s', 'group_secret_wars_20261228_doom', voter.user_id, target.user_id),
  jsonb_build_object(
    'groupId', 'group_secret_wars_20261228_doom',
    'fromUserId', voter.user_id,
    'toUserId', target.user_id,
    'ratings', jsonb_build_object(
      '1798358024260', target.clutch,
      '1798358050099', target.aura,
      '1798358160500', target.power,
      'secret_wars_leadership', target.leadership,
      'secret_wars_strategy', target.strategy,
      'secret_wars_teamwork', target.teamwork
    ),
    'stars', target.stars,
    'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  )
FROM secret_wars_targets voter
CROSS JOIN secret_wars_targets target
WHERE voter.user_id <> target.user_id
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

CREATE TEMP TABLE secret_wars_votes (
  voter_id text PRIMARY KEY,
  battle_mvp text NOT NULL,
  strategist text NOT NULL,
  leader text NOT NULL,
  formidable text NOT NULL,
  wildcard text NOT NULL
) ON COMMIT DROP;

-- Plausible podiums:
-- MVP: Doom (5), Thor (3), Sentry (2).
-- Strategist: Doom (4), Magneto (3), Cyclops (2), Yelena (1).
-- Leader: Sue (4), Cyclops (3), Doom (2), Thor (1).
-- Formidable: Doom (3), Thor (3), Magneto (2), Sentry (1), Namor (1).
-- Wildcard: Gambit (3), Shang Chi (3), Yelena (2), Sentry (1), Namor (1).
-- Voters do not vote for themselves.
INSERT INTO secret_wars_votes VALUES
  ('65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582', '68aede58-1e09-4845-8b1f-e5b26eac7920', '68aede58-1e09-4845-8b1f-e5b26eac7920', '671c8b1d-d6a5-4969-ba4b-ed3e4614a8f8', '68aede58-1e09-4845-8b1f-e5b26eac7920', '55796b17-4476-4a72-9ebb-5dcb03c44733'), -- Shang Chi
  ('68aede58-1e09-4845-8b1f-e5b26eac7920', 'baf87391-77e4-41ee-93b6-771a651ead19', '61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', '9fd992ed-7164-4206-902e-cc7bd9d702d2', 'baf87391-77e4-41ee-93b6-771a651ead19', '65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582'), -- Dr Doom
  ('baf87391-77e4-41ee-93b6-771a651ead19', '68aede58-1e09-4845-8b1f-e5b26eac7920', '68aede58-1e09-4845-8b1f-e5b26eac7920', '671c8b1d-d6a5-4969-ba4b-ed3e4614a8f8', '68aede58-1e09-4845-8b1f-e5b26eac7920', 'e08788bc-fcf2-4df8-9462-dec49b4cb5a0'), -- Thor
  ('96181ff4-16c0-4b85-b2be-cd4af5ca1085', '1647fcef-148e-410a-a208-f6298a70291d', '9fd992ed-7164-4206-902e-cc7bd9d702d2', '68aede58-1e09-4845-8b1f-e5b26eac7920', '1647fcef-148e-410a-a208-f6298a70291d', '65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582'), -- Namor
  ('61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', '68aede58-1e09-4845-8b1f-e5b26eac7920', '68aede58-1e09-4845-8b1f-e5b26eac7920', '671c8b1d-d6a5-4969-ba4b-ed3e4614a8f8', 'baf87391-77e4-41ee-93b6-771a651ead19', '55796b17-4476-4a72-9ebb-5dcb03c44733'), -- Magneto
  ('671c8b1d-d6a5-4969-ba4b-ed3e4614a8f8', 'baf87391-77e4-41ee-93b6-771a651ead19', '61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', '9fd992ed-7164-4206-902e-cc7bd9d702d2', '68aede58-1e09-4845-8b1f-e5b26eac7920', 'e08788bc-fcf2-4df8-9462-dec49b4cb5a0'), -- Sue Storm
  ('1647fcef-148e-410a-a208-f6298a70291d', '68aede58-1e09-4845-8b1f-e5b26eac7920', '68aede58-1e09-4845-8b1f-e5b26eac7920', '671c8b1d-d6a5-4969-ba4b-ed3e4614a8f8', '61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', '55796b17-4476-4a72-9ebb-5dcb03c44733'), -- Bob / Sentry
  ('e08788bc-fcf2-4df8-9462-dec49b4cb5a0', '1647fcef-148e-410a-a208-f6298a70291d', '9fd992ed-7164-4206-902e-cc7bd9d702d2', '68aede58-1e09-4845-8b1f-e5b26eac7920', '61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', '65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582'), -- Yelena
  ('55796b17-4476-4a72-9ebb-5dcb03c44733', 'baf87391-77e4-41ee-93b6-771a651ead19', '61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', '9fd992ed-7164-4206-902e-cc7bd9d702d2', 'baf87391-77e4-41ee-93b6-771a651ead19', '1647fcef-148e-410a-a208-f6298a70291d'), -- Gambit
  ('9fd992ed-7164-4206-902e-cc7bd9d702d2', '68aede58-1e09-4845-8b1f-e5b26eac7920', 'e08788bc-fcf2-4df8-9462-dec49b4cb5a0', 'baf87391-77e4-41ee-93b6-771a651ead19', '96181ff4-16c0-4b85-b2be-cd4af5ca1085', '96181ff4-16c0-4b85-b2be-cd4af5ca1085'); -- Cyclops

INSERT INTO kv_store_44e0fa0c (key, value)
SELECT
  'vote:group_secret_wars_20261228_doom:' || voter_id,
  jsonb_build_object(
    'groupId', 'group_secret_wars_20261228_doom',
    'voterId', voter_id,
    'votes', jsonb_build_object(
      'secret_wars_award_1', battle_mvp,
      'secret_wars_award_2', strategist,
      'secret_wars_award_3', leader,
      'secret_wars_award_4', formidable,
      'secret_wars_award_5', wildcard
    ),
    'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  )
FROM secret_wars_votes
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

DO $$
DECLARE
  rating_count integer;
  vote_count integer;
BEGIN
  SELECT count(*) INTO rating_count
  FROM kv_store_44e0fa0c
  WHERE key LIKE 'rating:group_secret_wars_20261228_doom:%';

  SELECT count(*) INTO vote_count
  FROM kv_store_44e0fa0c
  WHERE key LIKE 'vote:group_secret_wars_20261228_doom:%';

  IF rating_count <> 90 OR vote_count <> 10 THEN
    RAISE EXCEPTION 'Secret Wars seed incomplete: expected 90 ratings and 10 votes, found % ratings and % votes',
      rating_count, vote_count;
  END IF;
END $$;

COMMIT;
