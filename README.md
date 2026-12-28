# FIFA Card Rank

FIFA Card Rank is a group-based character rating app. Create a group, invite
people, rate each member across custom attributes, and turn the final ratings
into shareable player-style cards. Groups can also run award polls and review
their results in analytics.

## Features

- Create groups with custom rating attributes and award categories.
- Invite members and manage group participation.
- Rate group members and view their overall rankings.
- Vote for award candidates and view group analytics.
- Create and display custom player-style cards.
- Choose from the app's visual themes.

## Tech stack

- React 18 and TypeScript
- Vite
- Supabase Auth, Database, Storage, and Edge Functions
- Tailwind CSS and Radix UI

## Requirements

- Node.js 18 or newer
- npm
- A Supabase project configured for this app

## Run locally

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Create a `.env.local` file in the project root:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   ```

   The frontend also accepts `VITE_SUPABASE_ANON_KEY` in place of
   `VITE_SUPABASE_PUBLISHABLE_KEY`.

3. Start the development server:

   ```sh
   npm run dev
   ```

4. Open the local URL printed by Vite.

The app's backend requests use the Supabase Edge Function at
`/functions/v1/server/make-server-44e0fa0c`. Configure and deploy the `server`
function for the Supabase project before using features that require the
backend.

## Supabase backend

The Edge Function expects these server-side environment variables:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Set them as Edge Function secrets in Supabase; do not put server secrets in
frontend environment variables. The service role key bypasses database access
controls and must never be exposed in browser code, committed files, or public
logs.

The backend stores app records in the `kv_store_44e0fa0c` table. Its expected
schema is:

```sql
CREATE TABLE kv_store_44e0fa0c (
  key TEXT NOT NULL PRIMARY KEY,
  value JSONB NOT NULL
);
```

Deploy the function with the Supabase CLI after linking it to your project:

```sh
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy server
```

The function initializes the profile-picture and group-image Storage buckets
when it starts.

## Optional Doomsday demo data

The `supabase` directory contains two SQL scripts for the existing Doomsday
group and a separate Secret Wars demo group:

- `seed_doomsday.sql` sets up the example ratings and award votes.
- `seed_doomsday_profile_images.sql` adds external profile image URLs.
- `seed_secret_wars.sql` creates a finished Secret Wars group with the same
  members, estimated ratings, and five award votes.

These are optional, project-specific data scripts; they are not run by the
application or its build. Review each script and run it manually in the
intended Supabase project's SQL Editor only if that project contains the
matching users (and the Doomsday group for the Doomsday scripts). The profile
images depend on third-party URLs.

## Production build

Build the frontend bundle with:

```sh
npm run build
```

## Project structure

```text
src/
  app/
    components/       Shared UI components
    lib/              Supabase client, auth, and theme utilities
    pages/            App routes and page components
supabase/
  functions/server/   Supabase Edge Function
  seed_*.sql          Optional demo data scripts
```

## Troubleshooting

- **Missing Supabase environment variable:** Check the names and values in
  `.env.local`, then restart the Vite server.
- **Backend requests fail:** Confirm the Edge Function is deployed to the same
  Supabase project as `VITE_SUPABASE_URL`, its secrets are configured, and the
  `kv_store_44e0fa0c` table exists.
- **Images do not load:** External profile image URLs can change or become
  unavailable; try another image URL or use an uploaded profile image.
