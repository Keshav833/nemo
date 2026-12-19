// Presentational step screens for onboarding, styled after the Stitch
// screens (stitch-screens/screens/onboarding-*). Each receives the shared
// OnboardingForm draft + a patch() updater; saving/navigation lives in
// the parent screen (src/app/(app)/onboarding.tsx).
import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Nemo } from '../Nemo';
import { ChoiceCard, type IconTone } from './ui';
import {
  AGE_RANGES,
  CHALLENGE_OPTIONS,
  EMPLOYMENTS,
  GOAL_OPTIONS,
  amountOrNull,
  type OnboardingForm,
} from '../../lib/data/onboarding';
import { EXPENSE_CATEGORIES } from '../../lib/categories';
import { formatINR, monthlyFromFrequency, type Frequency } from '../../lib/money';
import { colors, fonts, radius, space } from '../../lib/theme';

export type Patch = (p: Partial<OnboardingForm>) => void;

// ---------- shared small pieces ----------
function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

function FieldLabel({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <Text style={[styles.fieldLabel, muted && styles.fieldLabelMuted]}>{children}</Text>;
}

// Boxed numeric input used across the form (₹ prefix + right-aligned value).
function NumInput({
  value,
  onChange,
  placeholder = '0',
  big,
}: {
  value: string;
  onChange: (t: string) => void;
  placeholder?: string;
  big?: boolean;
}) {
  return (
    <View style={[styles.numBox, big && styles.numBoxBig]}>
      <Text style={styles.rupee}>₹</Text>
      <TextInput
        style={[styles.numInput, big && styles.numInputBig]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType="decimal-pad"
        selectTextOnFocus
      />
    </View>
  );
}

function NumField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  hint?: string;
}) {
  return (
    <View style={{ gap: space.xs }}>
      <FieldLabel muted>{label}</FieldLabel>
      <NumInput value={value} onChange={onChange} />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  housing: 'home-outline',
  groceries: 'cart-outline',
  transport: 'car-outline',
  utilities: 'flash-outline',
  shopping: 'bag-outline',
  entertainment: 'film-outline',
  subscriptions: 'repeat-outline',
  healthcare: 'medkit-outline',
  debt: 'card-outline',
  other: 'ellipsis-horizontal-outline',
};

const CATEGORY_LABELS_ONBOARDING: Record<string, string> = {
  housing: 'Housing',
  groceries: 'Groceries',
  transport: 'Transport',
  utilities: 'Utilities',
  shopping: 'Shopping',
  entertainment: 'Entertainment',
  subscriptions: 'Subscriptions',
  healthcare: 'Healthcare',
  debt: 'Loan / EMI',
  other: 'Other',
};

const FREQ_OPTIONS: { label: string; value: Frequency }[] = [
  { label: 'Weekly', value: 'weekly' },
  { label: 'Every 2 weeks', value: 'biweekly' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Yearly', value: 'annual' },
  { label: 'Varies', value: 'irregular' },
];

// 2-col frequency grid like the Stitch income screen; the odd one out
// (Varies) stretches full-width.
function FrequencyGrid({
  value,
  onChange,
}: {
  value: Frequency;
  onChange: (f: Frequency) => void;
}) {
  return (
    <View style={styles.freqGrid}>
      {FREQ_OPTIONS.map((f, idx) => {
        const sel = value === f.value;
        const last = idx === FREQ_OPTIONS.length - 1;
        return (
          <Pressable
            key={f.value}
            style={({ pressed }) => [
              styles.freqBtn,
              last && styles.freqBtnFull,
              sel ? styles.freqBtnSel : styles.freqBtnIdle,
              pressed && { opacity: 0.85 },
            ]}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(f.value);
            }}
          >
            <Text style={[styles.freqBtnText, sel && styles.freqBtnTextSel]}>{f.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- 0. WELCOME ----------
export function WelcomeStep({
  firstName,
  hasStatementScreen,
  onQuestions,
  onStatement,
}: {
  firstName: string;
  hasStatementScreen: boolean;
  onQuestions: () => void;
  onStatement: () => void;
}) {
  return (
    <View style={{ gap: space.xl, paddingTop: space.sm }}>
      <Animated.View entering={FadeInDown.duration(600)} style={{ alignItems: 'center', gap: space.md }}>
        <Nemo size={150} mood="happy" />
        <Text style={styles.welcomeTitle}>Hi {firstName}! Let&apos;s build your money picture.</Text>
        <Text style={styles.welcomeSub}>
          It takes about 2 minutes. You can skip anything and change it later.
        </Text>
      </Animated.View>

      <View style={{ gap: space.md }}>
        <Pressable style={({ pressed }) => [styles.bigCard, pressed && { opacity: 0.85 }]} onPress={onQuestions}>
          <View style={styles.bigCardIcon}>
            <Ionicons name="chatbubbles-outline" size={24} color={colors.primaryText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.bigCardTitle}>Answer a few questions</Text>
            <Text style={styles.bigCardSub}>Recommended — about 2 minutes</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Pressable>

        {hasStatementScreen ? (
          <Pressable style={({ pressed }) => [styles.bigCard, pressed && { opacity: 0.85 }]} onPress={onStatement}>
            <View style={styles.bigCardIcon}>
              <Ionicons name="document-text-outline" size={24} color={colors.primaryText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.bigCardTitle}>Upload a bank statement instead</Text>
              <Text style={styles.bigCardSub}>Fast path — Nemo reads the PDF for you</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.privacy}>Your data stays private to you.</Text>
    </View>
  );
}

// ---------- 1. ABOUT YOU ----------
export function AboutStep({ form, patch }: { form: OnboardingForm; patch: Patch }) {
  return (
    <View style={{ gap: space.lg }}>
      <Card>
        <FieldLabel muted>What should I call you?</FieldLabel>
        <TextInput
          style={styles.textInput}
          value={form.name}
          onChangeText={(t) => patch({ name: t })}
          placeholder="Your name"
          placeholderTextColor={colors.muted}
          autoCapitalize="words"
        />
      </Card>
      <View style={{ gap: space.sm }}>
        {AGE_RANGES.map((r) => (
          <ChoiceCard
            key={r}
            icon="person-outline"
            title={r}
            selected={form.ageRange === r}
            onPress={() => patch({ ageRange: form.ageRange === r ? null : r })}
            tone="primary"
          />
        ))}
      </View>
    </View>
  );
}

// ---------- 2. WORK ----------
// Icon tones follow the Stitch work screen: employed=primary,
// self-employed=neutral, student=warning, between-roles=danger.
const EMPLOYMENT_OPTIONS: {
  key: (typeof EMPLOYMENTS)[number];
  title: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: IconTone;
}[] = [
  { key: 'employed', title: 'Employed', sub: 'I get a regular paycheck', icon: 'briefcase-outline', tone: 'primary' },
  { key: 'self_employed', title: 'Self-employed', sub: 'Income changes month to month', icon: 'laptop-outline', tone: 'neutral' },
  { key: 'student', title: 'Student', sub: "I'm studying, maybe with some income", icon: 'school-outline', tone: 'warning' },
  { key: 'between_roles', title: 'Between roles', sub: "I'm figuring out the next step", icon: 'compass-outline', tone: 'danger' },
];

export function WorkStep({ form, patch }: { form: OnboardingForm; patch: Patch }) {
  const showOccupation = form.employment === 'employed' || form.employment === 'self_employed';
  return (
    <View style={{ gap: space.md }}>
      {EMPLOYMENT_OPTIONS.map((o) => (
        <ChoiceCard
          key={o.key}
          icon={o.icon}
          title={o.title}
          subtitle={o.sub}
          selected={form.employment === o.key}
          onPress={() => patch({ employment: form.employment === o.key ? null : o.key })}
          tone={o.tone}
        />
      ))}
      {showOccupation ? (
        <Card>
          <FieldLabel muted>What do you do? (optional)</FieldLabel>
          <TextInput
            style={styles.textInput}
            value={form.occupation}
            onChangeText={(t) => patch({ occupation: t })}
            placeholder="e.g. Product designer, Tutor, Freelancer"
            placeholderTextColor={colors.muted}
          />
        </Card>
      ) : null}
    </View>
  );
}

// ---------- 3. INCOME ----------
export function IncomeStep({ form, patch }: { form: OnboardingForm; patch: Patch }) {
  const incomes = form.incomes;
  const monthlyTotal = useMemo(
    () =>
      incomes.reduce((s, i) => {
        const amt = amountOrNull(i.amount);
        return s + (amt != null ? monthlyFromFrequency(amt, i.frequency) : 0);
      }, 0),
    [incomes]
  );

  const setIncome = (idx: number, p: Partial<(typeof incomes)[number]>) =>
    patch({ incomes: incomes.map((i, j) => (j === idx ? { ...i, ...p } : i)) });

  return (
    <View style={{ gap: space.lg }}>
      {incomes.map((inc, idx) =>
        idx === 0 ? (
          // Primary income — the big Stitch-style card.
          <Card key={idx}>
            <FieldLabel muted>TAKE-HOME PAY</FieldLabel>
            <View style={styles.bigAmountRow}>
              <Text style={styles.rupeeBig}>₹</Text>
              <TextInput
                style={styles.bigAmountInput}
                value={inc.amount}
                onChangeText={(t) => setIncome(idx, { amount: t })}
                placeholder="0"
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
                selectTextOnFocus
              />
            </View>
            <FrequencyGrid value={inc.frequency} onChange={(f) => setIncome(idx, { frequency: f })} />
            {monthlyTotal > 0 ? (
              <View style={styles.monthlyRow}>
                <Text style={styles.monthlyLine}>
                  About {formatINR(monthlyTotal)} in a typical month
                </Text>
                <View style={styles.estimatePill}>
                  <Text style={styles.estimatePillText}>Estimated</Text>
                </View>
              </View>
            ) : null}
          </Card>
        ) : (
          // Extra income sources — same idea, compact.
          <Card key={idx}>
            <View style={styles.extraHeader}>
              <TextInput
                style={[styles.textInput, { flex: 1, marginBottom: 0 }]}
                value={inc.source}
                onChangeText={(t) => setIncome(idx, { source: t })}
                placeholder="Source name (e.g. Freelance, Rent)"
                placeholderTextColor={colors.muted}
              />
              <Pressable
                onPress={() => patch({ incomes: incomes.filter((_, j) => j !== idx) })}
                hitSlop={8}
              >
                <Ionicons name="close-circle" size={22} color={colors.muted} />
              </Pressable>
            </View>
            <FieldLabel muted>How much does it bring in?</FieldLabel>
            <NumInput value={inc.amount} onChange={(t) => setIncome(idx, { amount: t })} />
            <FrequencyGrid value={inc.frequency} onChange={(f) => setIncome(idx, { frequency: f })} />
          </Card>
        )
      )}

      {/* Mint-tint disclaimer, like the Stitch income screen. */}
      <View style={styles.disclaimer}>
        <Text style={styles.disclaimerText}>
          Nemo uses this to sketch a month. It is your entry, not a connection to payroll.
        </Text>
      </View>

      <Pressable
        style={({ pressed }) => [styles.addRow, pressed && { opacity: 0.8 }]}
        onPress={() => {
          Haptics.selectionAsync();
          patch({ incomes: [...incomes, { source: '', amount: '', frequency: 'monthly' }] });
        }}
      >
        <Ionicons name="add-circle-outline" size={18} color={colors.primaryText} />
        <Text style={styles.addRowText}>Add another income source</Text>
      </Pressable>
    </View>
  );
}

// ---------- 4. MONTHLY SPENDING ----------
export function SpendingStep({ form, patch }: { form: OnboardingForm; patch: Patch }) {
  const total = useMemo(
    () =>
      EXPENSE_CATEGORIES.reduce((s, c) => {
        const amt = amountOrNull(form.expenses[c] ?? '');
        return s + (amt ?? 0);
      }, 0),
    [form.expenses]
  );

  return (
    <View style={{ gap: space.md }}>
      {/* Running total stays on top per the spec. */}
      <Card style={styles.totalCard}>
        <FieldLabel muted>MONTHLY ESTIMATE</FieldLabel>
        <Text style={styles.totalValue}>{formatINR(total)}</Text>
      </Card>

      {EXPENSE_CATEGORIES.map((cat) => (
        <Card key={cat} style={styles.expCard}>
          <View style={styles.expLeft}>
            <View style={styles.expIcon}>
              <Ionicons name={CATEGORY_ICONS[cat]} size={22} color={colors.primaryText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.expTitle}>{CATEGORY_LABELS_ONBOARDING[cat]}</Text>
              <Text style={styles.expSub}>Monthly estimate</Text>
            </View>
          </View>
          <View style={styles.expInputBox}>
            <Text style={styles.rupeeSmall}>₹</Text>
            <TextInput
              style={styles.expInput}
              value={form.expenses[cat] ?? ''}
              onChangeText={(t) => patch({ expenses: { ...form.expenses, [cat]: t } })}
              placeholder="0"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              selectTextOnFocus
            />
          </View>
        </Card>
      ))}
    </View>
  );
}

// ---------- 5. SAVINGS & DEBT ----------
export function SavingsStep({ form, patch }: { form: OnboardingForm; patch: Patch }) {
  return (
    <View style={{ gap: space.lg }}>
      <Card>
        <NumField
          label="Savings so far"
          value={form.savings}
          onChange={(t) => patch({ savings: t })}
          hint="Everything you've managed to set aside"
        />
      </Card>
      <Card>
        <NumField
          label="Total debt"
          value={form.totalDebt}
          onChange={(t) => patch({ totalDebt: t })}
          hint="Loans, cards, anything outstanding"
        />
      </Card>
      <Card>
        <NumField
          label="Monthly debt payment"
          value={form.monthlyDebt}
          onChange={(t) => patch({ monthlyDebt: t })}
          hint="EMIs and minimum payments each month"
        />
      </Card>
    </View>
  );
}

// ---------- 6. GOALS ----------
// Icon tones follow the Stitch goals grid.
const GOAL_TONES: Record<string, IconTone> = {
  build_savings: 'primary',
  manage_spending: 'warning',
  reduce_debt: 'danger',
  big_purchase: 'neutral',
  cut_spending: 'warning',
  wellness: 'neutral',
};

export function GoalsStep({ form, patch }: { form: OnboardingForm; patch: Patch }) {
  const toggle = (key: string) =>
    patch({ goals: form.goals.includes(key) ? form.goals.filter((g) => g !== key) : [...form.goals, key] });
  return (
    <View style={styles.goalGrid}>
      {GOAL_OPTIONS.map((g) => (
        <View key={g.key} style={styles.goalCell}>
          <ChoiceCard
            icon={g.icon}
            title={g.label}
            subtitle={g.sub}
            selected={form.goals.includes(g.key)}
            onPress={() => toggle(g.key)}
            variant="tile"
            tone={GOAL_TONES[g.key] ?? 'primary'}
          />
        </View>
      ))}
    </View>
  );
}

// ---------- 7. THE HARD PART ----------
export function HardPartStep({ form, patch }: { form: OnboardingForm; patch: Patch }) {
  const toggle = (key: string) =>
    patch({ challenges: form.challenges.includes(key) ? form.challenges.filter((c) => c !== key) : [...form.challenges, key] });
  return (
    <View style={{ gap: space.md }}>
      {CHALLENGE_OPTIONS.map((c) => (
        <ChoiceCard
          key={c.key}
          icon="help-circle-outline"
          title={c.label}
          selected={form.challenges.includes(c.key)}
          onPress={() => toggle(c.key)}
          variant="pill"
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  welcomeTitle: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.4, color: colors.text, textAlign: 'center' },
  welcomeSub: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.mutedText, textAlign: 'center' },
  privacy: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, textAlign: 'center' },
  bigCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  bigCardIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigCardTitle: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.text },
  bigCardSub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.mutedText, marginTop: 2 },
  fieldLabel: {
    fontFamily: fonts.label,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
    color: colors.text,
  },
  fieldLabelMuted: { color: colors.mutedText },
  fieldHint: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.mutedText },
  textInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
  },
  numBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  numBoxBig: { paddingVertical: space.md },
  rupee: { fontFamily: fonts.headline, fontSize: 16, color: colors.mutedText, marginRight: space.xs },
  rupeeBig: { fontFamily: fonts.headline, fontSize: 22, color: colors.mutedText },
  rupeeSmall: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText, marginRight: 2 },
  numInput: {
    flex: 1,
    paddingVertical: space.xs,
    fontFamily: fonts.label,
    fontSize: 15,
    color: colors.text,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  numInputBig: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.primaryText },
  bigAmountRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  bigAmountInput: {
    flex: 1,
    paddingVertical: 0,
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.4,
    color: colors.primaryText,
    fontVariant: ['tabular-nums'],
  },
  freqGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  freqBtn: {
    width: '48%',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    alignItems: 'center',
  },
  freqBtnFull: { width: '100%' },
  freqBtnIdle: { backgroundColor: colors.card, borderColor: colors.border },
  freqBtnSel: { backgroundColor: colors.primaryTint, borderColor: colors.primary },
  freqBtnText: { fontFamily: fonts.label, fontSize: 14, color: colors.text },
  freqBtnTextSel: { color: colors.primaryTintText },
  monthlyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  monthlyLine: { flex: 1, fontFamily: fonts.label, fontSize: 14, color: colors.primaryText, fontVariant: ['tabular-nums'] },
  estimatePill: {
    backgroundColor: colors.subtle,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
  },
  estimatePillText: { fontFamily: fonts.label, fontSize: 11, color: colors.subtleText },
  disclaimer: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.md,
    padding: space.md,
  },
  disclaimerText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.primaryTintText },
  extraHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.xs },
  addRowText: { fontFamily: fonts.label, fontSize: 14, color: colors.primaryText },
  totalCard: { alignItems: 'flex-start' },
  totalValue: { fontFamily: fonts.headline, fontSize: 24, color: colors.text, fontVariant: ['tabular-nums'] },
  expCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  expLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  expIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expTitle: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.text },
  expSub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.mutedText },
  expInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    minWidth: 104,
  },
  expInput: {
    flex: 1,
    paddingVertical: 0,
    fontFamily: fonts.label,
    fontSize: 15,
    color: colors.text,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  goalCell: { width: '48%' },
});
