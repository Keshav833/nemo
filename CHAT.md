# Nemo Chat — Feature Doc

How the AI chat works end-to-end, what we learned, and what's left to improve.

## Architecture

```
Phone (Expo app)                    Your PC / server
┌─────────────────────┐             ┌──────────────────────────┐
│ nemo.tsx (chat UI)  │──POST /chat─▶│ server/ (Express + tsx)  │
│ src/lib/api.ts      │  Bearer JWT │  ├─ validate (zod)        │
│ src/lib/data/chat.ts│              │  ├─ load conversation     │
└─────────────────────┘              │  ├─ build context (Supabase)
        ▲                            │  ├─ Gemini call           │
        │ Supabase (direct, RLS)     │  └─ insert messages       │
        └────────────────────────────┴──────────────────────────┘
```

Two processes must run for chat:

- `npx expo start -c` (repo root) — the app
- `npm run dev` in `server/` — the API (`EXPO_PUBLIC_API_URL` in `.env` points the phone at the PC's LAN IP, e.g. `http://192.168.1.10:3000`)

## Request flow (`POST /chat`)

1. **Auth** — app sends the Supabase access token; server builds a per-request Supabase client *with that JWT*, so Row Level Security applies exactly as if the user queried directly. No service-role key is used.
2. **Validate** — zod schema checks `conversationId?` + `message`.
3. **Conversation** — reuse the given `conversationId`, or create a new row in `conversations`.
4. **Persist user message** — insert into `messages` (`role: 'user'`).
5. **Build context** — `server/src/context.ts` fetches the user's financial data (profiles, transactions, budgets, savings goals, incomes, expense estimates) plus the last ~20 messages for history, all RLS-scoped.
6. **AI call** — `server/src/ai.ts` calls Gemini (`@google/genai`, model from `GEMINI_MODEL`, default `gemini-3.5-flash-lite`) with a finance-coach system prompt (`prompt.ts`). Returns `{ reply, mood, suggestions }`.
7. **Persist assistant message** — insert into `messages` (`role: 'assistant'`, `mood`, `suggestions`). If the `mood` column is missing it retries without it.
8. **Update conversation** — `updated_at` (+ `title` on first message).
9. **Respond** — JSON back to the app, which appends the bubble, sets Nemo's mood, and shows suggestion chips.

Failures are logged server-side with a step label (`[validate]`, `[context]`, `[ai]`, `[assistant-message]`, …) — never tokens, keys, or message contents. The client gets a friendly error and the failed message is restored to the input for retry.

## App-side flow (`nemo.tsx`)

- On mount: `latestConversation()` + `recentMessages(conv.id, 10)` restore the last thread, so chats survive app restarts (server keeps full history regardless).
- Send: optimistic user bubble → `POST /chat` → assistant bubble with mood + suggestion chips. Typing indicator ("…" bubble) while waiting; Nemo's header avatar animates `thinking`/`happy`/`worried`/`celebrating`.
- Composer: WhatsApp-style pill input + circular mic/send button (mic → "coming soon"), primary-green focus ring.

## The keyboard saga (the hard part)

**Symptom:** tapping the input opened the keyboard, then it closed ~0.3s later — repeatedly.

**What we tried, in order, and what each taught us:**

| Attempt | Result |
|---|---|
| `KeyboardAvoidingView` (resizes whole screen) | ❌ blur before `keyboardDidShow` — the relayout stole focus from the `TextInput` mid-animation |
| `KeyboardStickyView` alone | ❌ same blur |
| Tab bar `return null` on keyboard open | ❌ unmounting native views during the IME animation dropped focus — switched to opacity fade instead |
| Focus ring with `elevation`/shadow | ❌ re-layered the input's parent → instant blur, *no keyboard events at all* |
| `paddingBottom` change on `keyboardDidShow` | ❌ shifting the focused input's layout dropped focus — this was the final culprit in the KAV era |
| Plain `View`, no keyboard libs | ✅ focus held — proved it was never the OS/IME |

**Rules that came out of it:**

1. **Never change layout metrics on keyboard events for any ancestor of the focused `TextInput`.** Transforms (`translateY`) are safe; `padding`/`margin`/`height` changes are not.
2. Unmounting sibling views mid-keyboard-animation can drop IME focus — hide with opacity, keep mounted.
3. `elevation`/shadow on an input's parent can re-layer and blur it on Android.
4. Debug technique that cracked it: `onFocus`/`onBlur` logs + `keyboardDidShow`/`DidHide` listeners. The ordering (`focus → blur → didShow`) pinpointed a JS-side relayout, not an OS bug.

**Final architecture:**

- `KeyboardStickyView` wraps the composer — transform-only slide above the keyboard, no layout resize.
- Composer is `position: absolute; bottom: 0` with constant `marginBottom` (tab-bar clearance) + `offset.opened` for the ~5px keyboard gap.
- `FlatList` → **`KeyboardChatScrollView`** (from `react-native-keyboard-controller`) — lifts content *in sync with the keyboard animation* and pins the latest message above the composer.
- Bottom padding is measured (`onLayout` on the composer block) so the last message always lands just above it — `tabBarClearance + composerH` closed, `5 + composerH` open.

## What went well

- Server design: per-request Supabase client means RLS is enforced for free; step-labelled logging made the 500 debuggable in minutes.
- Schema fix (`profiles.id` vs `user_id`) was a one-line-per-file change once identified — it was the actual cause of the `/chat` 500.
- `KeyboardChatScrollView` eliminated an entire class of scroll-timing bugs we were patching one by one.
- Greyscale mascot generation + focus-ring polish were quick wins.

## Known gaps / what could be better

- **Voice input** — mic button is a stub ("coming soon"). Needs recording + transcription.
- **Multiple conversations** — only one ongoing thread; no "new chat" or history list (Stitch Settings has a conversation-history section waiting for this).
- **Message actions** — no copy/retry/regenerate on bubbles; retry only works via the input restore on hard failure.
- **Streaming** — replies arrive whole; Gemini streaming would feel much faster.
- **Offline/queued sends** — no queue if the server or network is down.
- **`messages.mood`/`suggestions` columns** — assumed schema; the assistant insert retries without `mood` if missing. Worth verifying against the real `schema.sql` (not in repo).
- **ESLint** — ~13 pre-existing errors (`react-hooks/set-state-in-effect` in `use-dashboard.ts`, money views, forms) unrelated to chat; not blocking but worth a cleanup pass.
- **API URL** — LAN IP in `.env` breaks when the PC's IP changes or off-Wi-Fi; a tunnel (ngrok/cloudflared) or deployed URL (Render/Railway) is the real fix for testing outside home.
- **Rate limiting** is per-user+IP but there's no auth on `/chat` beyond the JWT — fine for now, revisit before any public launch.

## Testing checklist

1. `cd server && npm run dev` → expect `Nemo API listening on http://localhost:3000`
2. `npx expo start -c` (root) — required after `.env` changes
3. Phone on same Wi-Fi; allow port 3000 in Windows Firewall if requests time out
4. Nemo tab → send "How much did I spend this month?"
5. Keyboard closed: input above tab bar, latest message ~5–8px above input
6. Keyboard open: input ~5px above keyboard, tab bar hidden, latest message visible without scrolling
7. Close/reopen app → last ~10 messages restored
8. On error: check server terminal for `POST /chat failed [step]: …`
