# Turning on sign-in and sync

Saves always live on each device first. Once this is set up, signing in (email + 6-digit code, no password) also keeps them in your own private Supabase project, so a save on your phone appears on your computer and the other way round.

## 1. Create the project (free)

1. Go to https://supabase.com and sign up.
2. **New project** → give it a name (e.g. `healthy-life`), set a database password (keep it somewhere safe; the app never needs it), pick the region closest to you (Singapore), **Create**.

## 2. Create the tables

1. In the project, open **SQL Editor** → **New query**.
2. Paste everything from [`supabase/setup.sql`](supabase/setup.sql) and press **Run**. It should say "Success".

## 3. Point confirm emails at the app

Sign-in uses email + password (free projects can't add a code to emails).

1. **Authentication** → **URL Configuration** → **Site URL**: `https://phoebegrace.github.io/healthy-life-tracker/` → **Save**.
2. Optional: **Authentication** → **Sign In / Providers** → **Email** → turn off **Confirm email**, so a new account works straight away without the email link.

If you already ran an older `setup.sql`, run the current one again: it is safe to re-run and adds the checklist table.

## 4. Connect the app

1. **Project Settings** → **API** (or the **Connect** button at the top).
2. Copy the **Project URL** and the **publishable** key (starts with `sb_publishable_`, older projects call it `anon`).
   - Never use the **secret** / `service_role` key in the app.
3. Put both in `app/.env.production` (replace the placeholders), then rebuild and push.

Both values are designed to be public in a web app; your data is protected by the row-level security rules in `setup.sql`, so each account can only read and change its own saves and photos.

## 5. Sign in on each device

Open the app → tap **Sign In** on Today (or Settings → **Account**) → **New here? Create an account** → email + password. If you kept Confirm email on, tap the link in the email, then sign in in the app. Do this first on the phone that has today's saves, then on your computer. Everything already saved on a device (food, photos, water, checklist) uploads on first sign-in.

## 6. Turn on Claude food reading (the key lives in Supabase, not in the app)

1. **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Name it exactly `read-food`.
3. Replace the sample code with everything from [`supabase/functions/read-food/index.ts`](supabase/functions/read-food/index.ts) → **Deploy**. Leave "Verify JWT" on.
4. **Edge Functions** → **Secrets** → add two:
   - `ANTHROPIC_API_KEY` = your Claude API key (from console.anthropic.com). Paste it only here.
   - `ALLOWED_EMAILS` = the email you sign in with. Only these accounts can use Claude, so nobody else can spend your credits. Separate several with commas.
5. On console.anthropic.com, set a monthly spend limit for the key.

Then snap a photo while signed in: Claude names the food and gives a tip.

## 7. Turn on reminders (phone notifications)

1. Run the current [`supabase/setup.sql`](supabase/setup.sql) again in the SQL Editor (adds the reminder tables; safe to re-run).
2. **Edge Functions** → **Deploy a new function** → **Via Editor** → name it `send-reminders`. It has two files:
   - `index.ts`: paste [`supabase/functions/send-reminders/index.ts`](supabase/functions/send-reminders/index.ts)
   - add a file `plan.ts`: paste [`supabase/functions/send-reminders/plan.ts`](supabase/functions/send-reminders/plan.ts)
   Turn **Verify JWT off** for this one (Supabase's own timer calls it), then **Deploy**.
3. **Edge Functions** → **Secrets** → add `VAPID_PRIVATE_KEY` = the key in `VAPID-PRIVATE-KEY.txt` (on the computer, not on GitHub).
4. SQL Editor → paste [`supabase/reminders.sql`](supabase/reminders.sql) → **Run**. This runs the sender every 15 minutes.
5. On your iPhone, open Healthy Life **from the home screen**, sign in, **Settings** → **Reminders** → turn on **Notifications** → **Allow**. Pick your times there.

Reminders skip anything already done today (water goal reached, probiotics ticked, meal logged).

## 8. Lock the door (after your own account exists)

**Authentication** → **Sign In / Providers** → turn off **Allow new users to sign up**. Your account keeps working; nobody else can create one.
