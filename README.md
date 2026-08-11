- Phone number:   +1 (209) 435 8014
- API base URL: https://care2cloud.vercel.app

# Voice AI Agent — Patient Registration

A voice-based AI agent, reachable via a real phone number, that conversationally
collects U.S. patient demographic information, persists it to a database, and
exposes it through a REST API. Built for the Voice AI Agent take-home
assessment (see `docs/`).

## Architecture

```
Phone Call → Vapi (telephony + LLM + STT/TTS)
                 │
                 │  custom tool calls (webhook, JSON over HTTPS)
                 ▼
        Next.js API routes (Vercel)
                 │
                 │  service-role client
                 ▼
        Supabase (Postgres, persistent)
```

- **Telephony + voice agent**: [Vapi](https://vapi.ai). The assistant and its
  custom tools are configured in the Vapi dashboard (not in this repo) — see
  "Vapi wiring" below for how they connect to this backend.
- **Backend**: Next.js (App Router, TypeScript) deployed on Vercel. Two
  concerns live here:
  1. A public REST API for patient CRUD (`/api/patients`).
  2. A webhook (`/api/vapi/tools`) that Vapi's custom tools call mid-conversation
     to look up, create, and update patient records.
- **Database**: Supabase (Postgres). Schema lives in
  `supabase/migrations/001_patients.sql`.

Both the voice agent and any external caller go through the same validation
layer (`src/lib/patient.ts`) — the REST API never trusts the voice agent (or
any client) to have already validated input.

## Tech stack justification

- **Vapi** abstracts STT/TTS/telephony and turns the "LLM decides when to call
  your backend" problem into a tool-calling contract, which is the fastest
  path to a working, natural-sounding agent within the time constraint.
- **Supabase** gives a real persistent Postgres database with zero
  infrastructure to manage, plus a dashboard for eyeballing rows while
  testing.
- **Next.js on Vercel** lets the REST API and the Vapi webhook live in one
  deployable unit, with serverless functions that scale to zero.
- **ngrok** is used only for local development, to expose `localhost:3000` to
  Vapi's servers before there's a Vercel deployment to point at.

## Data model

See `supabase/migrations/001_patients.sql` for the full schema (constraints,
indexes, `updated_at` trigger, seed rows). Field list and validation rules
mirror the spec in `docs/Voice AI Agent Coding Challenge (1) (1).docx`.

## REST API

All responses use the envelope `{ "data": ..., "error": ... }`.

| Method | Endpoint             | Notes                                                              |
| ------ | --------------------- | ------------------------------------------------------------------- |
| GET    | `/api/patients`       | List patients. Query params: `last_name`, `date_of_birth`, `phone_number` |
| GET    | `/api/patients/:id`   | Fetch one patient by `patient_id`                                   |
| POST   | `/api/patients`       | Create a patient (all required fields validated server-side)        |
| PUT    | `/api/patients/:id`   | Partial update                                                      |
| DELETE | `/api/patients/:id`   | Soft delete (sets `deleted_at`; row is never hard-deleted)          |

Validation lives in `src/lib/patient.ts` and returns field-level error
messages (e.g. `{ "date_of_birth": "..." }`) so both the API (422 responses)
and the voice agent (via the tools webhook) can re-prompt for the exact field
that failed.

## Vapi wiring

The assistant and its custom tools are built in the Vapi dashboard. The
system prompt used for the assistant is in
[`docs/vapi-system-prompt.md`](docs/vapi-system-prompt.md) — it covers the
conversation flow, confirmation step, per-field re-prompting on invalid
input, and the optional-fields opt-in.

Point every tool's server URL at:

```
https://<your-domain>/api/vapi/tools
```

This one endpoint dispatches by tool `name` — see `TOOL_HANDLERS` in
`src/app/api/vapi/tools/route.ts`. Three handlers are pre-wired and ready to
be attached to dashboard tools of the same name:

| Tool name                 | Arguments                                  | Purpose                                                        |
| -------------------------- | ------------------------------------------- | ---------------------------------------------------------------- |
| `lookup_patient_by_phone`  | `phone_number`                              | Returning-caller detection before starting a fresh registration |
| `create_patient`           | all patient fields                          | Persist a new patient after the caller confirms their info      |
| `update_patient`           | `patient_id` or `phone_number`, plus fields | Partial update for an existing patient                          |

If you name a tool differently in the dashboard, either rename it to match or
add an entry to `TOOL_HANDLERS` pointing at the same handler function.

Set `VAPI_TOOLS_SECRET` in this app's env and configure the same value as a
custom header (`x-vapi-secret`) on each tool in the dashboard, so the webhook
rejects calls that don't come from Vapi.

## Setup

1. **Supabase**
   - Create a project at [supabase.com](https://supabase.com).
   - In the SQL editor, run `supabase/migrations/001_patients.sql`.
   - Copy the Project URL and `service_role` key from Project Settings → API.

2. **Environment variables** — copy `.env.example` to `.env.local` and fill in:
   ```
   SUPABASE_URL=
   SUPABASE_SERVICE_ROLE_KEY=
   VAPI_TOOLS_SECRET=
   ```

3. **Install and run**
   ```bash
   npm install
   npm run dev
   ```
   The API is now live at `http://localhost:3000/api/patients`.

4. **Expose it to Vapi during local development**
   ```bash
   ngrok http 3000
   ```
   Use the resulting `https://<subdomain>.ngrok-free.app/api/vapi/tools` URL
   as the server URL for each custom tool in the Vapi dashboard.

5. **Deploy to Vercel** for the live review:
   ```bash
   vercel deploy --prod
   ```
   Add the same env vars in the Vercel project settings, then update the
   tool server URLs in the Vapi dashboard to the Vercel domain.

## Security

- No API keys are hardcoded — `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and
  `VAPI_TOOLS_SECRET` are all read from environment variables (see
  `.env.example`).
- The `service_role` key is used server-side only (`src/lib/patient.ts` /
  `src/lib/supabase.ts`, never a `NEXT_PUBLIC_`-prefixed var), so it's never
  bundled into client-side JS.
- Row Level Security is enabled on `patients` with **zero policies** (see the
  migration). Supabase exposes every table over its public PostgREST API by
  default, so without this, the table would be reachable directly from the
  internet — RLS-with-no-policies closes that off entirely for the anon/public
  key while leaving the service-role key (used only by this backend)
  unaffected, since it bypasses RLS by design.
- All input is validated server-side in `src/lib/patient.ts` — both the REST
  API and the Vapi tools webhook run through it, so neither the voice agent
  nor any other caller can skip validation.

## Observability

Every tool call and its outcome is logged to stdout from
`src/app/api/vapi/tools/route.ts` (`[vapi:create_patient] saved patient ...`,
etc.), and every REST write goes through the same Supabase client so failures
surface as structured `{ error }` responses rather than silent failures.

## Known limitations / trade-offs

- Duplicate detection (`lookup_patient_by_phone`) is available as a tool but
  the actual "would you like to update instead?" branching logic lives in the
  Vapi assistant's prompt/flow, not in this repo — worth documenting the exact
  prompt here once finalized.
- No automated tests yet.
- `first_name`/`last_name` are restricted to letters, hyphens, and apostrophes
  per the spec (enforced both in `src/lib/patient.ts` and as a DB check
  constraint) — compound names with spaces (e.g. "Mary Jane") are rejected.
  Revisit if real multi-word names need support.
- No appointment scheduling, multi-language switching, or transcript storage
  (bonus items) implemented yet.

## Next steps

- Wire up the finalized Vapi assistant ID and confirm tool names match
  `TOOL_HANDLERS`.
- Add duplicate-detection prompt logic to the assistant flow.
- Consider a minimal dashboard UI for browsing registered patients.
