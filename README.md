# DIVAE

An AI companion that talks like a best friend to working women (35 to 58+). It listens, remembers what matters (until she says forget), and never interrupts while she types or speaks.

**Stack:** Next.js (Vercel) · Supabase (Google sign-in + database) · Claude (chat) · Mixpanel (analytics)

## Environment variables (set in Vercel)

| Name | Where to get it | Secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (anon / publishable key) | No |
| `NEXT_PUBLIC_MIXPANEL_TOKEN` | Mixpanel → Project Settings → Project Token | No |
| `ANTHROPIC_API_KEY` | console.anthropic.com → API keys | **Yes, never commit** |
| `ANTHROPIC_MODEL` | optional, default `claude-haiku-5-5` | No |

## Database

Run `supabase/schema.sql` once in the Supabase SQL Editor. It creates the tables, privacy rules (each person sees only their own data) and the trial / daily-limit logic.

## Run on your own computer (optional)

```
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Checks: `npm run typecheck` and `npm test`.

## How it works

- `components/` – screens (Welcome, Onboarding, Chat, History, Memory & privacy, Settings, Plans, Checkout)
- `app/api/chat/route.ts` – the server step that checks safety, applies the trial limits, asks the AI, and saves memories
- `lib/safety.ts` – detects high-risk messages and shows helplines instead of an AI reply
- `lib/prompt.ts` – DIVAE's personality and rules
- `lib/analytics.ts` – Mixpanel events (never sends what she writes)

## Important notes

- Subscription is in **test mode**: no card fields, no money taken.
- Trial and daily limits are enforced in the database, not the browser.
- The safety messages and helpline numbers should be reviewed by a qualified person before any wide public launch.
- Use only made-up (synthetic) details while testing.
