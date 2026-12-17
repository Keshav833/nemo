# Nemo

**An AI-powered personal finance companion for your phone.**

Nemo helps people understand where their money goes, plan their monthly budget and make better everyday financial decisions. Users set up a financial profile through a short guided conversation (or by uploading a bank statement), see their finances at a glance, and talk to **Nemo**, a friendly animated AI character that answers questions using the user's own financial data.

<p align="center">
  <img src="assets/nemo-mascot.png" alt="Nemo, the mint blob mascot" width="280" />
</p>

---

## Features

### Onboarding and profile
- Conversational onboarding, one question at a time, with manual input (voice input as an alternative mode)
- Collects personal details, income, monthly expense estimates, savings, debt, financial goals and current challenges
- Edit any answer later and resume unfinished sections
- Optional **bank statement upload** (PDF): transactions are extracted, categorised, and shown for review and correction before they are saved

### Money management
- **Income:** add, edit and remove income sources with amount and pay frequency
- **Expenses:** add, edit and remove expenses with category, date and description; filter by category and time period
- **Budgets:** an overall monthly budget plus per-category budgets, showing spent and remaining
- **Savings goals:** set targets and track progress

### Dashboard
- Monthly income, expenses, available balance and savings
- Expense breakdown by category and recent transactions
- Budget and savings-goal progress
- AI-generated insights
- Clear labelling of **actual figures vs. estimates or calculated amounts**

### Nemo, the AI companion
- Animated character with expressions that react to the app (thinking, happy, worried, celebrating)
- Natural-language chat grounded in the user's real profile, budgets and transactions
- Keeps conversation context and supports follow-up questions
- Never invents figures: when data is missing, it asks
- Conversation history: view, continue, start new and delete conversations

### Reminders and settings
- Budget reminders, savings-goal reminders, spending-limit alerts and monthly summaries
- Per-type notification preferences; tapping a notification opens the relevant screen
- Settings for profile, financial information, notifications, conversation history, privacy and account

---

## Tech stack

| Layer | Technology |
|---|---|
| Mobile app | React Native, Expo, Expo Router, TypeScript |
| Animation and feedback | React Native Reanimated, Lottie / Rive, Expo Haptics |
| Auth, database, file storage | Supabase (Postgres, Row Level Security, Storage) |
| Backend API | Node.js, Express |
| AI | Claude API (chat, insights, statement extraction) |
| Notifications | Expo Notifications |

## Architecture

```
┌──────────────────┐        ┌───────────────────────────┐
│  Expo mobile app │───────▶│ Supabase                  │
│  (React Native)  │  auth, │ Auth · Postgres · Storage │
└────────┬─────────┘  CRUD  └─────────────▲─────────────┘
         │                                 │ verifies JWT,
         │ chat, statement processing      │ reads user data
         ▼                                 │
┌──────────────────┐                       │
│  Node.js API     │───────────────────────┘
│  (Express)       │───────▶ Claude API
└──────────────────┘
```

- The app talks to Supabase directly for sign-in and simple data (income, expenses, budgets, goals). Row Level Security ensures users can only access their own rows.
- The Node.js API handles AI chat and statement parsing. It verifies the user's Supabase session token, loads that user's financial data, computes figures in code, and sends them to Claude as context, so answers are based on real numbers.
- API keys for Claude and Supabase's service role live **only** on the server.

## Project structure

```
nemo-app/
├── src/
│   ├── app/                  # Screens (Expo Router, file-based routing)
│   │   ├── index.tsx         # Splash / introduction
│   │   ├── (auth)/           # Login and signup
│   │   └── (app)/            # Signed-in screens (onboarding, dashboard, chat, settings)
│   ├── components/           # Shared UI (Nemo mascot, forms, charts)
│   └── lib/                  # Supabase client, auth context, theme
├── server/                   # Node.js API (chat, statement processing)
├── schema.sql                # Database schema, security policies, storage bucket
├── .env.example              # App environment variable template
└── README.md
```

## Database

`schema.sql` creates:

- `profiles`, `incomes`, `expense_estimates`, `transactions`, `budgets`, `savings_goals`
- `statements` (upload records and processing status)
- `conversations` and `messages` (chat history)
- `notification_prefs` (preferences and push token)
- Row Level Security policies on every table
- A trigger that creates a profile and notification preferences on sign-up
- A private `statements` storage bucket

## Getting started

### Prerequisites

- Node.js 20 or later
- A [Supabase](https://supabase.com) project
- An [Anthropic API key](https://console.anthropic.com) (for the server)
- The **Expo Go** app on your phone, or an Android/iOS emulator

### 1. Set up the database

1. Open your Supabase project, then **SQL Editor**.
2. Paste the contents of `schema.sql` and run it.
3. Under **Authentication → Providers → Email**, disable "Confirm email" for local development.

### 2. Configure environment variables

Copy `.env.example` to `.env` in the project root:

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-ID.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-OR-PUBLISHABLE-KEY
```

For the server, create `server/.env`:

```
SUPABASE_URL=https://YOUR-PROJECT-ID.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR-SERVICE-ROLE-KEY
ANTHROPIC_API_KEY=YOUR-ANTHROPIC-KEY
```

> **Security:** never put the service-role key or the Anthropic key in the mobile app or in any variable starting with `EXPO_PUBLIC_`. Never commit `.env` files.

### 3. Run the app

```bash
npm install
npx expo start -c
```

Scan the QR code with Expo Go. The `-c` flag clears the cache, which is needed whenever `.env` changes.

### 4. Run the server

```bash
cd server
npm install
npm run dev
```

## Building an APK

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

## Scripts

| Command | Description |
|---|---|
| `npx expo start -c` | Start the app with a clean cache |
| `npx tsc --noEmit` | Type-check the project |
| `npx expo install --check` | Check that dependency versions match the Expo SDK |

## Privacy and security

- Financial data is stored per user and protected by Row Level Security.
- Bank statements are kept in a private storage bucket, scoped to the owning user.
- Nemo only uses data from the signed-in user's own profile and transactions, and is instructed not to state figures it doesn't have.
- Users can delete their conversation history from Settings.

## License

Add a license of your choice before publishing.