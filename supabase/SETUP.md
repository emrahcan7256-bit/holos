# HOLOS Supabase setup

Supabase's free tier provides the hosted authentication and database needed by the static GitHub Pages app. The browser uses only the project URL and public publishable (or legacy anon) key; never put a `service_role` or secret key in this repository.

1. Create a free Supabase project and open its SQL Editor.
2. Run `schema.sql`.
3. In **Realtime → Settings**, disable **Allow public access** so the app's private, authenticated Presence and signaling channels are enforced.
4. In Supabase **Authentication → URL Configuration**, set the site URL to `https://emrahcan7256-bit.github.io/holos/` and add that URL to the allowed redirect URLs.
5. Copy the project's URL and **publishable** key (or legacy **anon** key) from **Project Settings → API** into `supabase-config.js`.
6. Publish the site, then create your account from HOLOS using an email address you control. Confirm the email if Supabase requests it.
7. In the SQL Editor, assign the owner role to that verified email. Replace the example address before running:

   ```sql
   update public.profiles as p
   set role = 'owner'
   from auth.users as u
   where p.id = u.id
     and lower(u.email) = lower('OWNER_EMAIL@example.com');
   ```

8. Sign out and back in. The owner panel and room-editing controls are then authorized by the database role and row-level security (RLS), not by a browser username or local-storage flag.

Each new account needs a unique username and verified/valid email according to the project's Auth settings. Existing local-only accounts are not migrated; create a Supabase account for each person. Room names and the site title are shared through the database; microphone preferences and key bindings stay on the individual device.

Voice uses WebRTC peer-to-peer audio with Supabase Realtime for authenticated room presence and signaling. The included public STUN server works on many home networks, but some restrictive or symmetric-NAT networks require a TURN relay; no TURN secret is bundled in this public client. Peer-to-peer rooms are intended for small groups, not large-scale broadcasts.

If the account does not become an owner, check that the email in the SQL statement matches the confirmed Supabase Auth account and that the profile row exists. Do not expose or add a Supabase secret or `service_role` key to client files.
