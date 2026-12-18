# Turning on sign-in and sync

Saves always live on each device first. Once this is set up, signing in (email + 6-digit code, no password) also keeps them in your own private Supabase project, so a save on your phone appears on your computer and the other way round.

## 1. Create the project (free)

1. Go to https://supabase.com and sign up.
2. **New project** → give it a name (e.g. `healthy-life`), set a database password (keep it somewhere safe; the app never needs it), pick the region closest to you (Singapore), **Create**.

## 2. Create the tables

1. In the project, open **SQL Editor** → **New query**.
2. Paste everything from [`supabase/setup.sql`](supabase/setup.sql) and press **Run**. It should say "Success".

## 3. Put the code in the sign-in email

By default Supabase emails a link; the app uses a 6-digit code instead, which works inside the home-screen app.

1. **Authentication** → **Emails** (Templates).
2. Open **Magic Link**, and add this line to the message body: `Your code: {{ .Token }}` → **Save**.
3. Do the same for **Confirm signup** (used the first time you sign in).

## 4. Connect the app

1. **Project Settings** → **API** (or the **Connect** button at the top).
2. Copy the **Project URL** and the **publishable** key (starts with `sb_publishable_`, older projects call it `anon`).
   - Never use the **secret** / `service_role` key in the app.
3. Put both in `app/.env.production` (replace the placeholders), then rebuild and push.

Both values are designed to be public in a web app; your data is protected by the row-level security rules in `setup.sql`, so each account can only read and change its own saves and photos.

## 5. Sign in on each device

Open the app → **Settings** (the P avatar on Today) → **Account** → enter your email → type the 6-digit code from the email. Do this once on your phone and once on your computer. Everything already saved on a device uploads on first sign-in.

The Claude API key is not synced; paste it in Settings on each device.
