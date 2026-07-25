# huntr

Open-source job-hunting automation. huntr replaces the tedious weekly loop of
searching job boards, tracking listings, tailoring resumes, and filling out
applications:

- **Automated search** across free sources — company ATS boards (Greenhouse,
  Lever, Ashby, SmartRecruiters, Workable) plus aggregators (Adzuna, JSearch) —
  scheduled with pg_cron, with dedup and configurable matching (keywords,
  locations, work type, salary floor). No AI credits are spent on scraping.
- **Tracker** with statuses (new / saved / applied / dismissed). Applied and
  dismissed jobs are permanently excluded from future runs.
- **Resume tailoring** from your base resume against a specific job description,
  streamed from Claude using **your own API key**, exported to PDF.
- **Application kit** per job: copy-ready profile fields, AI-drafted answers to
  application questions, and your tailored resume in one place.

Everything is bring-your-own-key: each user's Anthropic / Adzuna / JSearch keys
are stored encrypted (AES-256-GCM) and used server-side only.

## Stack

- [Next.js](https://nextjs.org) (App Router, TypeScript, Tailwind, shadcn/ui)
- [Supabase](https://supabase.com) — Postgres + RLS, Auth, Storage, Edge
  Functions, pg_cron (scraping runs here, not in the web app)
- Deployable to [Vercel](https://vercel.com) free tier

## Self-hosting

1. **Create a Supabase project** (free tier is fine).
2. **Apply the schema**: run the SQL in `supabase/migrations/` against your
   project (SQL editor or `supabase db push`).
3. **Configure env** — copy `.env.example` to `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from your
     project's API settings (use the publishable key).
   - `SUPABASE_SERVICE_ROLE_KEY` — from API settings; server-only, used for
     company discovery and ops. Never expose it client-side.
   - `ENCRYPTION_KEY` — generate with `openssl rand -base64 32`; encrypts
     users' API keys at rest.
4. **Run**: `npm install && npm run dev`, then sign up at
   `http://localhost:3000`.
5. **Deploy** (optional): push to GitHub and import into Vercel; set the same
   env vars. Edge Functions in `supabase/functions/` are deployed with
   `supabase functions deploy`.

## Development

```bash
npm run dev     # start the app
npm run build   # production build
npm run lint    # lint
```

Database schema lives in `supabase/migrations/`; scraping code lives in
`supabase/functions/` (Deno) and is deliberately isolated from the Next.js app.

## License

MIT — see [LICENSE](LICENSE).
