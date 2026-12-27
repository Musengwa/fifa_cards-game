-- Set profile image URLs for the Avengers Doomsday group members.
-- These are external hotlinks; image files are not copied into this repository.
BEGIN;

DO $$
DECLARE
  updated_count integer;
BEGIN
  UPDATE kv_store_44e0fa0c AS users
  SET value = jsonb_set(users.value, '{profilePicUrl}', to_jsonb(image_seed.image_url), true)
  FROM (VALUES
    ('68aede58-1e09-4845-8b1f-e5b26eac7920', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/1/10/Doctor_Doom_Avengers_Doomsday_Character_Poster.jpg/revision/latest/scale-to-width-down/400?cb=20261212135630'),
    ('baf87391-77e4-41ee-93b6-771a651ead19', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/3/33/Thor_Avengers_Doomsday_Character_Poster.jpg/revision/latest/scale-to-width-down/400?cb=20261212135617'),
    ('65f6e4eb-d6fb-47fe-a0f9-bd5e609ec582', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/4/4f/Shang-Chi_Avengers_Doomsday_Character_Poster.jpg/revision/latest/scale-to-width-down/400?cb=20261212135619'),
    ('96181ff4-16c0-4b85-b2be-cd4af5ca1085', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/d/d3/Namor_Doomsday.png/revision/latest/scale-to-width-down/400?cb=20261202225605'),
    ('61431b5f-89c0-4a38-9af9-0e1cb9eb71c2', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/4/4f/Magneto_Avengers_Doomsday_Character_Poster.jpg/revision/latest/scale-to-width-down/400?cb=20261212135626'),
    ('671c8b1d-d6a5-4969-ba4b-ed3e4614a8f8', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/a/ab/Invisible_Woman_Avengers_Doomsday_Character_Poster.jpg/revision/latest/scale-to-width-down/400?cb=20261212135618'),
    -- Bob uses the MCU Sentry image; no separate Doomsday character poster was listed.
    ('1647fcef-148e-410a-a208-f6298a70291d', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/7/70/Sentry_Infobox.png/revision/latest/scale-to-width-down/295?cb=20261214220225'),
    ('e08788bc-fcf2-4df8-9462-dec49b4cb5a0', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/a/a7/Black_Widow_Avengers_Doomsday_Character_Poster.jpg/revision/latest/scale-to-width-down/400?cb=20261212135625'),
    ('55796b17-4476-4a72-9ebb-5dcb03c44733', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/c/cf/Gambit_Avengers_Doomsday_Character_Poster.jpg/revision/latest/scale-to-width-down/400?cb=20261212135622'),
    ('9fd992ed-7164-4206-902e-cc7bd9d702d2', 'https://static.wikia.nocookie.net/marvelcinematicuniverse/images/2/22/Cyclops_Avengers_Doomsday_Character_Poster.jpg/revision/latest/scale-to-width-down/400?cb=20261212135628')
  ) AS image_seed(user_id, image_url)
  WHERE users.key = 'user:' || image_seed.user_id;

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  IF updated_count <> 10 THEN
    RAISE EXCEPTION 'Expected to update 10 Doomsday profiles, updated %', updated_count;
  END IF;
END $$;

COMMIT;
