# Nemo — Screen-by-Screen Design Spec (for Stitch redesign)

Nemo is an AI personal finance companion (mobile app, INR currency). Friendly, calm, trustworthy aesthetic — think a helpful fish character guiding you through your money. All money displays use ₹ with Indian digit grouping (₹1,23,456).

## Global design tokens

- **Colors**: bg `#F6F8F7` (soft mint-grey), card `#FFFFFF`, text `#0F1B2D` (deep navy), muted `#6B7A90`, primary `#12B886` (teal-green), primaryDark `#0B8F69`, danger `#E5484D`, border `#E3E8E6`
- **Radii**: md 14, lg 22, pill 999
- **Typography**: bold heavy headings (weight 700–800), friendly rounded sans
- **Mascot**: "Nemo" — a teal cartoon fish/blob character with moods: `happy` (waving), `thinking` (looking up), `worried` (sweat drop), `celebrating` (closed happy eyes + sparkles). Used on auth, empty states, dashboard greeting, and celebrations.
- **Feedback**: haptic ticks on tab press / chip select / save; loading spinners; skeleton screens; empty states always include a small Nemo; errors show Nemo `worried` + Retry button.
- **Forms**: bottom-sheet modals (slide up, drag handle, dimmed backdrop, tap-outside to close). Amount fields use numeric keypad, amounts validate > 0, errors show inline under fields. Buttons disable + spinner while saving.

---

## 1. Welcome / Splash (logged out)

Route: `/` — shown when no session.

- Centered Nemo mascot (~190px, mood `happy`, animated wave + blink)
- Title "Hi, I'm Nemo" (large, bold)
- Subtitle: "Your personal finance companion. I help you see where your money goes and what to do next."
- Primary pill button "Get started" (teal) → signup
- Text link "I already have an account" → login
- Background: soft `bg` color

## 2. Login

- Centered Nemo (~96px, `happy`; switches to `worried` on error)
- Title "Welcome back", subtitle "Log in to see your finances."
- Inputs: Email, Password (masked)
- Error text (red) on failure; inline validation messages
- Primary button "Log in" (spinner while loading)
- Link "New here? Create an account" → signup

## 3. Signup

Same layout as login:
- Title "Create your account", subtitle "Nemo will help you understand your money."
- Inputs: Your name, Email, Password
- Primary button "Sign up"
- Link "Already have an account? Log in"
- Note: name is stored in signup metadata

## 4. Home tab (dashboard) — the showcase screen

### 4a. Greeting header
- Row: Nemo (~76px, **mood reflects financial status**) + greeting
- "Hi, {first name}!" + one-line Nemo message, e.g. "You've spent 62% of your budget, nicely on track."
- **Mood logic**: `celebrating` = under budget AND a goal reached this month · `worried` = over overall budget OR spending > income · `thinking` = while loading · else `happy`

### 4b. Month summary card
2×2 grid of stats for current month, each with a small source pill (tap pill → explanation alert):
- **Income** — pill "Estimated" (normalised from income sources)
- **Spent** — pill "Actual" (confirmed transactions)
- **Available** — pill "Calculated" (income − spent)
- **Savings** — pill "Actual" (profile balance); shows "—" if missing
- Numbers count up animated on load

### 4c. Spending breakdown
- Card containing an **animated donut chart** (SVG, slices sweep in staggered) + center total + legend (color dot, category, ₹ amount, %)
- Top 6 categories + "Others" bucket
- If no real transactions: chart shows **onboarding expense estimates** instead, amber note "Estimated from your setup — add real expenses to see actual spending" + prompt
- Empty: "No spending recorded this month yet."

### 4d. Budget section
- Header "Budget" + "Manage" link → Money › Budgets
- Card: "Overall" — spent/budget amounts, animated progress bar, "₹X left" or red "₹X over budget"
- Up to 3 category cards (nearest/over limit): label, spent/budget, bar (green <80%, amber ≥80%, red ≥100%)
- No budget: card prompting "tap to set one"

### 4e. Savings goals
- Header "Savings goals" + "See all" → Money › Goals
- Up to 3 goal cards: title (+trophy icon if achieved), saved/target ₹, animated progress bar
- Empty: "No goals yet — tap to create one."

### 4f. Recent transactions
- Header "Recent" + "See all" → Money › Expenses
- Up to 5 rows: category icon chip, description (fallback = category label), date, amount — income green with `+`, expense normal with `-`
- Empty: "No transactions yet — they will show up here."

### 4g. Insights
- 2–3 computed insight cards (lightbulb icon, cream/amber card): rules only, hidden when not applicable
  - "You're spending more than you earn" (overspend amount)
  - "{Category} is over budget" (overage)
  - "{Category} is your biggest expense" (₹ + % of spend)
  - "N subscriptions this month" (count + total)
  - "Money left this month" (remaining after expenses)

### 4h. Floating "Ask Nemo" button
- Bottom-right pill button (chat icon + "Ask Nemo") → Nemo tab

### 4i. States
- Pull-to-refresh on the whole screen
- Skeleton loading (pulsing grey blocks matching layout)
- Brand-new account: welcome EmptyState with Nemo `thinking` — "Welcome to Nemo! Add your income and first expense…"
- Error: Nemo `worried` + message + Retry button

## 5. Money tab

Segmented pill control at top: **Expenses | Income | Budgets | Goals** (4 equal pills, active = teal). Month navigator "‹ December 2026 ›" shared by Expenses & Budgets. Deep links: `/money?section=goals` etc.

### 5a. Expenses
- Month nav + horizontal scrollable **category filter chips** (All + 10 categories)
- Total row: "₹X this month"
- List **grouped by date** ("Today", "Yesterday", "Mon, 15 Dec" headers); each row: description (or category), category subtitle, `-₹amount`
- **Tap row → edit sheet** · **long-press → delete confirmation** ("Delete expense? … cannot be undone" — Cancel/Delete)
- Floating `+` button (bottom-right, teal circle) → Add expense sheet
- **Expense sheet fields**: Amount (₹, numeric), Category chips (single-select: Housing, Groceries, Transport, Utilities, Shopping, Entertainment, Subscriptions, Healthcare, Debt, Other), Date (YYYY-MM-DD, default today), Description (optional). Inline errors. Save disabled while saving.
- States: spinner / EmptyState (Nemo: "No expenses yet…") / error+Retry

### 5b. Income
- Total row: "≈ ₹X per month" (normalised: weekly×52/12, biweekly×26/12, annual/12, monthly/irregular as-is)
- Rows: source name, "₹amount · Frequency", "Primary" teal badge if primary, right side "≈ ₹X/mo"
- Tap → edit · long-press → delete confirm · `+` FAB → Add income sheet
- **Income sheet**: Source, Amount, frequency chips (Weekly/Every 2 weeks/Monthly/Yearly/Irregular), Primary toggle chip

### 5c. Budgets
- Month nav; one card per row: **Overall** + all 10 categories
- Each card: label, "spent / budget" amounts (or "₹X spent" if unset), progress bar (same colour rules), "₹X left"/"₹X over budget" or "Tap to set a budget"
- Tap any card → Budget sheet: amount input prefilled if exists, "Current: ₹X", Save (upsert), "Remove this budget" if set
- Spent = sum of that month's confirmed expense transactions per category

### 5d. Goals
- Cards: title, "Target: date" if set, saved/target ₹, progress bar, "Done" trophy badge when achieved
- Actions per card: "Add money" (sheet: amount input → increases saved; auto-marks achieved + celebrate), Edit (pencil), Delete (trash → confirm)
- `+` FAB → New goal sheet: Goal name, Target amount, Target date (optional)
- **Celebration**: when saved ≥ target → modal with Nemo `celebrating`, "Goal reached!", "Yay!" button

## 6. Nemo tab (chat placeholder)

- Centered Nemo (~170px, `happy`)
- "Hi, I'm Nemo!" + explainer text about asking questions on your money
- Pill badge "Chat coming soon"

## 7. Settings tab

- Title "Settings" + signed-in email
- Placeholder cards: Profile, Notifications, Privacy & data (each "Coming soon")
- Red pill "Log out" button → signs out, returns to welcome screen

## 8. Navigation chrome

- Bottom tab bar (4 tabs): Home (house icon), Money (wallet), Nemo (fish), Settings (gear)
- Active tab teal, inactive grey; subtle haptic on every tab press; header hidden (each screen draws its own)
- Auth guard: signed-out users only see welcome/login/signup; signed-in users only see tabs
