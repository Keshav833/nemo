// Conversational onboarding: welcome -> 7 one-question screens -> summary.
// Every step saves to Supabase on Continue; profiles.onboarding_step makes
// the flow resumable. The statement fast-path jumps straight to the last
// two questions (goals + hard part) after /statement?mode=onboarding.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorState, Loading } from '../../components/feedback';
import { monthlyFromFrequency } from '../../lib/money';
import {
  ContinueButton,
  FooterError,
  SkipLink,
  StepShell,
} from '../../components/onboarding/ui';
import {
  AboutStep,
  GoalsStep,
  HardPartStep,
  IncomeStep,
  SavingsStep,
  SpendingStep,
  WelcomeStep,
  WorkStep,
  type Patch,
} from '../../components/onboarding/steps';
import { SummaryStep } from '../../components/onboarding/Summary';
import {
  EMPTY_FORM,
  amountOrNull,
  completeOnboarding,
  formIsValid,
  loadOnboarding,
  saveAboutStep,
  saveGoalsStep,
  saveHardPartStep,
  saveIncomeStep,
  saveSavingsStep,
  saveSpendingStep,
  saveWorkStep,
  setOnboardingMode,
  setOnboardingStep,
  type OnboardingForm,
  type OnboardingStepId,
} from '../../lib/data/onboarding';
import { colors, space } from '../../lib/theme';

type Phase = 'loading' | 'error' | 'ready';

// Full question order; the statement path keeps only the last two.
const QUESTIONS_ORDER: OnboardingStepId[] = ['about', 'work', 'income', 'spending', 'savings', 'goals', 'hardpart'];
const STATEMENT_ORDER: OnboardingStepId[] = ['goals', 'hardpart'];

const STEP_NOTES: Partial<Record<OnboardingStepId, string>> = {
  about: 'I only use this to tailor suggestions.',
  work: "This only changes the questions that follow. It doesn't put a label on you.",
  income: "After tax is enough. If you clear the number, I won't treat it as zero.",
  spending: "Blank means you haven't added it. I won't count a blank line as ₹0.",
  savings: 'All optional — skip whatever does not apply.',
  goals: 'Choose any that fit. You can change them when your month changes.',
  hardpart: 'Choose any that fit — and you can skip this completely.',
};

const STEP_META: Record<OnboardingStepId, { title: string; subtitle?: string }> = {
  welcome: { title: '' },
  about: { title: 'First, a little about you' },
  work: { title: 'What does work look like for you?' },
  income: { title: 'What do you usually take home?' },
  spending: { title: 'What does a normal month need?' },
  savings: { title: 'Savings and debt — all optional' },
  goals: { title: 'What do you want this to help with?' },
  hardpart: { title: "What's the hard part right now?" },
  summary: { title: '' },
};

// Contextual button labels like the Stitch screens ("That's my income").
const STEP_BUTTON_LABELS: Partial<Record<OnboardingStepId, string>> = {
  income: "That's my income",
  spending: "That's my spending",
};

const SAVE_FNS: Partial<Record<OnboardingStepId, (f: OnboardingForm) => Promise<void>>> = {
  about: saveAboutStep,
  work: saveWorkStep,
  income: saveIncomeStep,
  spending: saveSpendingStep,
  savings: saveSavingsStep,
  goals: saveGoalsStep,
  hardpart: saveHardPartStep,
};

export default function OnboardingScreen() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<OnboardingForm>(EMPTY_FORM);
  const [step, setStep] = useState<OnboardingStepId>('welcome');
  const [mode, setMode] = useState<'questions' | 'statement' | null>(null);
  const [firstName, setFirstName] = useState('there');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<OnboardingStepId | null>(null); // summary -> question -> back
  const [finishing, setFinishing] = useState(false);
  const awaitingStatement = useRef(false);

  const patch: Patch = useCallback((p) => setForm((f) => ({ ...f, ...p })), []);

  // All setState calls happen after the first await, so calling load() from
  // an effect never triggers a synchronous cascading render.
  const load = useCallback(async () => {
    try {
      const data = await loadOnboarding();
      if (data.completed) {
        router.replace('/(app)/(tabs)/home');
        return;
      }
      setForm(data.form);
      setFirstName(data.firstName);
      setMode(data.mode);
      // Resume at the saved step; welcome/summary are handled below.
      setStep(data.step);
      setPhase('ready');
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load your progress');
      setPhase('error');
    }
  }, [router]);

  useEffect(() => {
    // Defer to the next tick so the fetch never sets state synchronously
    // inside the effect body.
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  // Returning from /statement?mode=onboarding continues at the first
  // statement-path question (Goals).
  useFocusEffect(
    useCallback(() => {
      if (awaitingStatement.current) {
        awaitingStatement.current = false;
        setEditTarget(null);
        setStep('goals');
        setOnboardingStep('goals').catch(() => {});
      }
    }, [])
  );

  // The statement path only asks the last two questions — but summary edit
  // cards can jump to any question, so fall back to the full order then.
  const order: OnboardingStepId[] = mode === 'statement' ? STATEMENT_ORDER : QUESTIONS_ORDER;
  const viewOrder = order.includes(step) ? order : QUESTIONS_ORDER;
  const qIndex = viewOrder.indexOf(step);
  const isQuestion = qIndex >= 0;

  function nextStep(): OnboardingStepId {
    if (qIndex < 0) return 'summary';
    return qIndex + 1 < viewOrder.length ? viewOrder[qIndex + 1] : 'summary';
  }

  function prevStep(): OnboardingStepId | null {
    if (step === 'welcome') return null;
    if (step === 'summary') return viewOrder[viewOrder.length - 1] ?? 'welcome';
    if (qIndex <= 0) return 'welcome';
    return viewOrder[qIndex - 1];
  }

  // Prefill monthly debt payment from the EMI estimate when first reaching
  // the savings step (only if the user hasn't typed anything there).
  function enterStep(next: OnboardingStepId) {
    if (next === 'savings' && !form.monthlyDebt.trim()) {
      const emi = amountOrNull(form.expenses.debt ?? '');
      if (emi != null && emi > 0) setForm((f) => ({ ...f, monthlyDebt: String(emi) }));
    }
    setStep(next);
  }

  async function advance() {
    if (!isQuestion || saving) return;
    if (!formIsValid(form)) {
      setSaveError('One of the amounts does not look right — check the numbers and try again.');
      return;
    }
    const save = SAVE_FNS[step];
    setSaving(true);
    setSaveError(null);
    try {
      if (save) await save(form);
      if (editTarget) {
        // Came from the summary's edit cards — return there.
        setEditTarget(null);
        await setOnboardingStep('summary').catch(() => {});
        setStep('summary');
      } else {
        enterStep(nextStep());
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save — please try again.');
    } finally {
      setSaving(false);
    }
  }

  function goBack() {
    const prev = prevStep();
    if (prev == null) {
      router.back();
      return;
    }
    setEditTarget(null);
    setStep(prev);
  }

  async function chooseQuestions() {
    setMode('questions');
    await setOnboardingMode('questions').catch(() => {});
    await setOnboardingStep('about').catch(() => {});
    setStep('about');
  }

  async function chooseStatement() {
    setMode('statement');
    awaitingStatement.current = true;
    await setOnboardingMode('statement').catch(() => {});
    router.push('/statement?mode=onboarding');
  }

  function editFromSummary(target: OnboardingStepId) {
    setEditTarget(target);
    setStep(target);
  }

  async function finish() {
    if (finishing) return;
    setFinishing(true);
    try {
      await completeOnboarding();
    } catch {
      // still navigate — the gate will re-check on next launch
    }
    setTimeout(() => router.replace('/(app)/(tabs)/home'), 1500);
  }

  // ---------- render ----------
  if (phase === 'loading') {
    return (
      <View style={styles.center}>
        <Loading label="Getting things ready…" />
      </View>
    );
  }
  if (phase === 'error') {
    return (
      <View style={styles.center}>
        <ErrorState
          message={loadError ?? 'Something went wrong'}
          onRetry={() => {
            setPhase('loading');
            setLoadError(null);
            load();
          }}
        />
      </View>
    );
  }

  // Welcome (no progress shell — it precedes question 1)
  if (step === 'welcome') {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.welcomeScroll} keyboardShouldPersistTaps="handled">
          <WelcomeStep
            firstName={firstName}
            hasStatementScreen // src/app/(app)/statement.tsx exists in this app
            onQuestions={chooseQuestions}
            onStatement={chooseStatement}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Summary (custom layout with its own finish button)
  if (step === 'summary') {
    const negative = (() => {
      const inc = form.incomes.reduce((s, i) => {
        const a = amountOrNull(i.amount);
        return s + (a != null ? monthlyFromFrequency(a, i.frequency) : 0);
      }, 0);
      const exp = Object.values(form.expenses).reduce((s, t) => s + (amountOrNull(t ?? '') ?? 0), 0);
      return inc > 0 || exp > 0 ? inc - exp < 0 : false;
    })();
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.summaryScroll} keyboardShouldPersistTaps="handled">
          <SummaryStep
            form={form}
            name={firstName}
            mood={finishing ? 'celebrating' : negative ? 'worried' : 'happy'}
            message={
              finishing
                ? ' Love it — your dashboard is ready.'
                : negative
                  ? "A little over. Let's look at where it goes."
                  : 'This is a solid start.'
            }
            onEdit={editFromSummary}
          />
        </ScrollView>
        {/* Sticky finish bar — always visible like the other steps' footers. */}
        <View style={styles.summaryFooter}>
          <ContinueButton
            label={finishing ? 'Nemo is celebrating…' : 'See my dashboard'}
            onPress={finish}
            loading={finishing}
          />
        </View>
      </SafeAreaView>
    );
  }

  // Question screens
  const meta = STEP_META[step];
  const skippable = step === 'hardpart' || step === 'savings';
  return (
    <StepShell
      stepKey={step}
      question={qIndex + 1}
      total={viewOrder.length}
      title={meta.title}
      subtitle={meta.subtitle}
      note={STEP_NOTES[step]}
      onBack={goBack}
      footer={
        <>
          <FooterError message={saveError} />
          <ContinueButton
            label={
              step === 'hardpart' && mode === 'statement'
                ? 'See my summary'
                : (STEP_BUTTON_LABELS[step] ?? 'Continue')
            }
            onPress={advance}
            loading={saving}
            disabled={!formIsValid(form)}
          />
          {skippable ? (
            <SkipLink
              label={step === 'hardpart' ? 'Skip this for now' : 'Skip — I’d rather not say'}
              onPress={advance}
            />
          ) : null}
        </>
      }
    >
      {step === 'about' && <AboutStep form={form} patch={patch} />}
      {step === 'work' && <WorkStep form={form} patch={patch} />}
      {step === 'income' && <IncomeStep form={form} patch={patch} />}
      {step === 'spending' && <SpendingStep form={form} patch={patch} />}
      {step === 'savings' && <SavingsStep form={form} patch={patch} />}
      {step === 'goals' && <GoalsStep form={form} patch={patch} />}
      {step === 'hardpart' && <HardPartStep form={form} patch={patch} />}
    </StepShell>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  welcomeScroll: { flexGrow: 1, justifyContent: 'center', padding: space.xl },
  summaryScroll: { padding: space.xl, paddingBottom: space.xl },
  summaryFooter: {
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
});
