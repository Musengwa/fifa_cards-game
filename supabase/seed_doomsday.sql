-- Seed final ratings and award votes for the existing Avengers Doomsday group.
-- Safe to re-run: group links, ratings, and votes are upserted.
BEGIN;

CREATE TEMP TABLE doomsday_targets (
  user_id text PRIMARY KEY,
  member_order integer NOT NULL,
  clutch integer NOT NULL,
  aura integer NOT NULL,
  power integer NOT NULL,
  big_brain integer NOT NULL,
  comedic integer NOT NULL,
  drip integer NOT NULL,
  stars numeric NOT NULL
) ON COMMIT DROP;

-- Each stat row averages to the requested overall score. Magneto's Aura and
-- costume (Drip) are deliberately among the highest scores.
INSERT INTO doomsday_targets VALUES
  ('65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582', 1, 90, 84, 86, 83, 84, 83, 4.0), -- Shang Chi: 85
  ('68aede58-1e09-4845-8b1f-e5b26eac7920', 2, 99, 99, 99, 99, 99, 99, 5.0), -- Dr Doom: 99
  ('baf87391-77e4-41ee-93b6-771a651ead19', 3, 94, 92, 97, 90, 91, 94, 4.5), -- Thor: 93
  ('96181ff4-16c0-4b85-b2be-cd4af5ca1085', 4, 88, 86, 94, 87, 78, 83, 4.0), -- Namor: 86
  ('61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', 5, 77, 99, 91, 76, 68, 93, 4.0), -- Magneto: 84
  ('671c8b1d-d6a5-4969-ba4b-ed3e4614a8f8', 6, 90, 88, 85, 90, 77, 92, 4.0), -- Sue Storm: 87
  ('1647fcef-148e-410a-a208-f6298a70291d', 7, 91, 91, 99, 85, 95, 91, 4.5), -- Bob: 92
  ('e08788bc-fcf2-4df8-9462-dec49b4cb5a0', 8, 79, 83, 70, 78, 78, 74, 3.5), -- Yelena: 77
  ('55796b17-4476-4a72-9ebb-5dcb03c44733', 9, 86, 85, 79, 78, 91, 61, 4.0), -- Gambit: 80
  ('9fd992ed-7164-4206-902e-cc7bd9d702d2', 10, 82, 82, 84, 80, 90, 68, 4.0); -- Cyclops: 81

DO $$
DECLARE
  expected_members integer;
  present_members integer;
BEGIN
  SELECT count(*) INTO expected_members FROM doomsday_targets;

  IF NOT EXISTS (
    SELECT 1 FROM kv_store_44e0fa0c
    WHERE key = 'group:group_1798358376258_oonit0b6h'
  ) THEN
    RAISE EXCEPTION 'Doomsday group group_1798358376258_oonit0b6h was not found';
  END IF;

  SELECT count(*) INTO present_members
  FROM doomsday_targets t
  JOIN kv_store_44e0fa0c u ON u.key = 'user:' || t.user_id;

  IF present_members <> expected_members THEN
    RAISE EXCEPTION 'Expected % existing Doomsday users, found %', expected_members, present_members;
  END IF;
END $$;

UPDATE kv_store_44e0fa0c
SET value = value || jsonb_build_object(
  'memberIds', (
    SELECT jsonb_agg(user_id ORDER BY member_order)
    FROM doomsday_targets
  ),
  'cardsReleased', true,
  'analyticsVisible', true
)
WHERE key = 'group:group_1798358376258_oonit0b6h';

INSERT INTO kv_store_44e0fa0c (key, value)
SELECT 'userGroups:' || t.user_id, jsonb_build_array('group_1798358376258_oonit0b6h')
FROM doomsday_targets t
ON CONFLICT (key) DO UPDATE
SET value = CASE
  WHEN kv_store_44e0fa0c.value @> EXCLUDED.value THEN kv_store_44e0fa0c.value
  ELSE kv_store_44e0fa0c.value || EXCLUDED.value
END;

-- Seed one peer rating for every ordered pair of different group members.
INSERT INTO kv_store_44e0fa0c (key, value)
SELECT
  format('rating:%s:%s:%s', 'group_1798358376258_oonit0b6h', voter.user_id, target.user_id),
  jsonb_build_object(
    'groupId', 'group_1798358376258_oonit0b6h',
    'fromUserId', voter.user_id,
    'toUserId', target.user_id,
    'ratings', jsonb_build_object(
      '1798358024260', target.clutch,
      '1798358050099', target.aura,
      '1798358160500', target.power,
      '1798358216265', target.big_brain,
      '1798358283483', target.comedic,
      '1798358303478', target.drip
    ),
    'stars', target.stars,
    'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  )
FROM doomsday_targets voter
CROSS JOIN doomsday_targets target
WHERE voter.user_id <> target.user_id
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

CREATE TEMP TABLE doomsday_votes (
  voter_id text PRIMARY KEY,
  bum_vote text NOT NULL,
  rookie_vote text NOT NULL
) ON COMMIT DROP;

-- Vote counts: Bum = Doom (5), Thor (3), Magneto (1); Rookie = Shang Chi (5),
-- Gambit (3), Bob (2). Every voter votes for someone else.
INSERT INTO doomsday_votes VALUES
  ('65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582', '68aede58-1e09-4845-8b1f-e5b26eac7920', '55796b17-4476-4a72-9ebb-5dcb03c44733'), -- Shang Chi
  ('68aede58-1e09-4845-8b1f-e5b26eac7920', 'baf87391-77e4-41ee-93b6-771a651ead19', '65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582'), -- Dr Doom
  ('baf87391-77e4-41ee-93b6-771a651ead19', '61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', '65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582'), -- Thor
  ('96181ff4-16c0-4b85-b2be-cd4af5ca1085', '68aede58-1e09-4845-8b1f-e5b26eac7920', '55796b17-4476-4a72-9ebb-5dcb03c44733'), -- Namor
  ('61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', 'baf87391-77e4-41ee-93b6-771a651ead19', '65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582'), -- Magneto
  ('671c8b1d-d6a5-4969-ba4b-ed3e4614a8f8', '68aede58-1e09-4845-8b1f-e5b26eac7920', '55796b17-4476-4a72-9ebb-5dcb03c44733'), -- Sue Storm
  ('1647fcef-148e-410a-a208-f6298a70291d', '68aede58-1e09-4845-8b1f-e5b26eac7920', '65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582'), -- Bob
  ('e08788bc-fcf2-4df8-9462-dec49b4cb5a0', '68aede58-1e09-4845-8b1f-e5b26eac7920', '1647fcef-148e-410a-a208-f6298a70291d'), -- Yelena
  ('55796b17-4476-4a72-9ebb-5dcb03c44733', '9fd992ed-7164-4206-902e-cc7bd9d702d2', '65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582'), -- Gambit
  ('9fd992ed-7164-4206-902e-cc7bd9d702d2', 'baf87391-77e4-41ee-93b6-771a651ead19', '1647fcef-148e-410a-a208-f6298a70291d'); -- Cyclops

INSERT INTO kv_store_44e0fa0c (key, value)
SELECT
  'vote:group_1798358376258_oonit0b6h:' || voter_id,
  jsonb_build_object(
    'groupId', 'group_1798358376258_oonit0b6h',
    'voterId', voter_id,
    'votes', jsonb_build_object(
      '1798358326699', bum_vote,
      '1798358341684', rookie_vote
    ),
    'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  )
FROM doomsday_votes
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

DO $$
DECLARE
  rating_count integer;
  vote_count integer;
BEGIN
  SELECT count(*) INTO rating_count
  FROM kv_store_44e0fa0c
  WHERE key LIKE 'rating:group_1798358376258_oonit0b6h:%';

  SELECT count(*) INTO vote_count
  FROM kv_store_44e0fa0c
  WHERE key LIKE 'vote:group_1798358376258_oonit0b6h:%';

  IF rating_count <> 90 OR vote_count <> 10 THEN
    RAISE EXCEPTION 'Doomsday seed incomplete: expected 90 ratings and 10 votes, found % ratings and % votes',
      rating_count, vote_count;
  END IF;
END $$;

COMMIT;
