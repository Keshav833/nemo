# Nemo API

Node.js + TypeScript Express backend that powers Nemo's AI chat. It verifies the user's Supabase session, loads their financial data (with Row Level Security), computes all figures in code, and asks Gemini for a grounded reply.

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | — | `{ ok: true }` |
| POST | `/chat` | `Authorization: Bearer <supabase access token>` | Body: `{ conversationId?, message }` → `{ conversationId, reply, mood, suggestions }` |
| POST | `/statements/process` | Bearer token | Body: `{ statementId }` → `202 { status: 'processing' }`; extraction runs async, poll the `statements` row until `review`/`failed` |
| POST | `/statements/:id/confirm` | Bearer token | Marks the statement's unconfirmed rows `is_confirmed=true`, sets status `confirmed` → `{ confirmed: n }` |

`POST /chat` is rate-limited to 20 requests/minute per user; statement endpoints are limited to 5/minute. Bodies are capped at 10 KB.

## Setup

```bash
cd server
npm install
cp .env.example .env   # then fill in the values
npm run dev            # tsx watch — http://localhost:3000
```

### Environment variables (`server/.env`)

| Var | Description |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL (same as the app's `EXPO_PUBLIC_SUPABASE_URL`) |
| `SUPABASE_ANON_KEY` | Supabase anon/publishable key — **no service-role key needed**; every query runs as the user so RLS applies |
| `GEMINI_API_KEY` | Google Gemini API key (from Google AI Studio) |
| `GEMINI_MODEL` | Model name, default `gemini-3.5-flash-lite` |
| `PORT` | Listen port, default `3000` |

The app sends the signed-in user's Supabase access token in the `Authorization` header; the server verifies it with `auth.getUser(token)` and creates a per-request Supabase client scoped by RLS.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Dev server with hot reload (tsx watch) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server |
| `npm test` | Run vitest unit tests (money calculations in `context.ts`) |
| `npm run typecheck` | `tsc --noEmit` |

## Deploy on Render

1. Push the repo to GitHub (the `server/` folder is included).
2. In Render: **New → Web Service** → connect the repo.
3. Settings:
   - **Root Directory:** `server`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
4. **Environment** tab — add:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `PORT` (Render sets `PORT` automatically — you can leave the env var unset).
5. Deploy. Render gives you a URL like `https://nemo-api.onrender.com` — point the mobile app's chat client at `https://<your-app>.onrender.com/chat`.

> Free-tier Render services sleep when idle; the first request after a sleep takes a few seconds.

## How a chat request flows

1. App sends `{ message }` (+ optional `conversationId`) with the user's Supabase JWT.
2. Server verifies the JWT, resolves/creates the `conversations` row, stores the user `messages` row.
3. `src/context.ts` computes `FINANCIAL_DATA` in code: normalised monthly income, this month's confirmed spending by category, budgets vs spent vs remaining, subscriptions, top categories, recent transactions, savings goals, savings/debt — plus a `missing` list flagging absent data. Each value is marked ACTUAL vs ESTIMATED.
4. `src/prompt.ts` wraps that JSON in Nemo's system prompt (never invent figures, ₹ formatting, JSON-only reply with `mood` + `suggestions`).
5. `src/ai.ts` calls Gemini, parses the JSON defensively, stores the assistant message, and returns the reply.

## Bank-statement import (`src/statements.ts`)

`POST /statements/process` downloads the PDF from the private `statements` storage bucket (path `{user_id}/{file}`, max 10 MB), sends it to Gemini as inline PDF data (works for scanned statements), validates the JSON with zod row-by-row, drops invalid rows, dedupes exact repeats, and inserts transactions with `source='statement'`, `is_confirmed=false`. Rows matching an existing transaction are still inserted but their ids are recorded in `summary.possibleDuplicateIds` so the app can badge them for review. Totals/byCategory/period are computed **in code**, never by the model. The `statements` row ends at `status='review'` with the `summary` jsonb, or `status='failed'` with a friendly `error_message` (password-protected PDF, no transactions, AI outage). Reprocessing is idempotent — previous unconfirmed rows are cleared first.

Unconfirmed rows never appear in dashboard totals, budgets, or chat context — every query filters `is_confirmed = true`.
