// Bank-statement import screen.
// Flow: pick PDF -> preview -> upload to private storage -> server extracts
// transactions with Gemini -> review/edit -> confirm (or discard).
// Reachable from Money -> Expenses ("Upload bank statement") and from
// onboarding via /statement?mode=onboarding (shows "Skip for now").
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Nemo } from '../../components/Nemo';
import { Sheet } from '../../components/Sheet';
import { ConfirmDelete } from '../../components/money/ConfirmDelete';
import { EmptyState } from '../../components/feedback';
import { processStatement } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import { uid } from '../../lib/data/common';
import { bumpDataVersion } from '../../lib/data-version';
import {
  confirmStatement,
  createStatement,
  discardStatement,
  getStatement,
  listPendingTransactions,
  updatePendingTransaction,
  deletePendingTransaction,
  type Statement,
  type StatementSummary,
} from '../../lib/data/statements';
import { EXPENSE_CATEGORIES, CATEGORY_LABELS, categoryLabel } from '../../lib/categories';
import { formatDate, formatINR, parseAmount, todayISO } from '../../lib/money';
import type { Transaction } from '../../lib/data/transactions';
import { colors, fonts, radius, space } from '../../lib/theme';

type Stage = 'pick' | 'processing' | 'review' | 'failed' | 'done';

interface PickedFile {
  uri: string;
  name: string;
  size: number | null;
}

const POLL_MS = 2500;
const POLL_TIMEOUT_MS = 150_000;

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return 'PDF';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function StatementScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const onboarding = params.mode === 'onboarding';

  const [stage, setStage] = useState<Stage>('pick');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [statement, setStatement] = useState<Statement | null>(null);
  const [summary, setSummary] = useState<StatementSummary | null>(null);
  const [txns, setTxns] = useState<Transaction[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stageLabel, setStageLabel] = useState('Uploading…');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const processingSince = useRef(0);

  // Stage text evolves while the server works (elapsed-time based).
  useEffect(() => {
    if (stage !== 'processing') return;
    const tick = () => {
      const s = (Date.now() - processingSince.current) / 1000;
      setStageLabel(s < 15 ? 'Reading your statement…' : s < 60 ? 'Sorting your transactions…' : 'Almost done — large statements take a while…');
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [stage]);

  useEffect(
    () => () => {
      if (pollTimer.current) clearInterval(pollTimer.current);
    },
    []
  );

  // ---------- step 1: pick a PDF ----------
  async function pickFile() {
    Haptics.selectionAsync();
    const res = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setFile({ uri: a.uri, name: a.name ?? 'statement.pdf', size: a.size ?? null });
    setErrorMsg(null);
  }

  // ---------- step 2: upload -> row -> server job -> poll ----------
  async function beginUpload() {
    if (!file || busy) return;
    setBusy(true);
    setErrorMsg(null);
    setStageLabel('Uploading…');
    try {
      const userId = await uid();
      const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const path = `${userId}/${safeName}`;

      // Read the picked file into memory and push it to the private bucket.
      const buf = await (await fetch(file.uri)).arrayBuffer();
      if (buf.byteLength > 10 * 1024 * 1024) {
        throw new Error('This PDF is larger than 10 MB — please upload a smaller statement.');
      }
      const { error: upErr } = await supabase.storage
        .from('statements')
        .upload(path, buf, { contentType: 'application/pdf' });
      if (upErr) throw new Error(`Upload failed: ${upErr.message}`);

      const st = await createStatement(path, file.name);
      setStatement(st);
      setStage('processing');
      processingSince.current = Date.now();

      await processStatement(st.id); // 202 — work continues server-side
      startPolling(st.id);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Upload failed — please try again.');
      setStage('failed');
    } finally {
      setBusy(false);
    }
  }

  // Retry after a failure: the file is already uploaded — just re-run the job.
  async function retryProcess() {
    if (!statement || busy) return;
    setBusy(true);
    setErrorMsg(null);
    setStage('processing');
    processingSince.current = Date.now();
    try {
      await processStatement(statement.id);
      startPolling(statement.id);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Could not start processing — please try again.');
      setStage('failed');
    } finally {
      setBusy(false);
    }
  }

  function startPolling(statementId: string) {
    if (pollTimer.current) clearInterval(pollTimer.current);
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    pollTimer.current = setInterval(async () => {
      try {
        const st = await getStatement(statementId);
        if (!st) {
          setErrorMsg('The statement record went missing — please try again.');
          setStage('failed');
          stopPolling();
          return;
        }
        if (st.status === 'review') {
          stopPolling();
          await loadReview(st);
        } else if (st.status === 'failed') {
          stopPolling();
          setErrorMsg(st.error_message ?? 'Something went wrong — please try again.');
          setStage('failed');
        } else if (Date.now() > deadline) {
          stopPolling();
          setErrorMsg('This is taking longer than usual — check your connection and try again.');
          setStage('failed');
        }
      } catch {
        // transient poll errors are fine — the next tick retries
      }
    }, POLL_MS);
  }

  function stopPolling() {
    if (pollTimer.current) {
      clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
  }

  // ---------- step 3: review ----------
  async function loadReview(st: Statement) {
    setStatement(st);
    setSummary(st.summary);
    try {
      setTxns(await listPendingTransactions(st.id));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStage('review');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Could not load extracted transactions');
      setStage('failed');
    }
  }

  const groups = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of txns) {
      const list = map.get(tx.occurred_on) ?? [];
      list.push(tx);
      map.set(tx.occurred_on, list);
    }
    return [...map.entries()].map(([date, data]) => ({ date, data }));
  }, [txns]);

  const duplicateIds = useMemo(() => new Set(summary?.possibleDuplicateIds ?? []), [summary]);

  async function saveEdit(patch: {
    amount: number;
    occurred_on: string;
    description: string | null;
    category: string | null;
    type: 'income' | 'expense';
  }) {
    if (!editing) return;
    setBusy(true);
    try {
      await updatePendingTransaction(editing.id, patch);
      setTxns((prev) => prev.map((t) => (t.id === editing.id ? { ...t, ...patch } : t)));
      setEditing(null);
      Haptics.selectionAsync();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Could not save the change');
    } finally {
      setBusy(false);
    }
  }

  async function removeRow() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deletePendingTransaction(deleteTarget.id);
      setTxns((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDeleteTarget(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Could not delete the row');
    } finally {
      setBusy(false);
    }
  }

  // ---------- step 4: confirm or discard ----------
  async function confirmAll() {
    if (!statement || busy) return;
    setBusy(true);
    try {
      await confirmStatement(statement.id);
      bumpDataVersion(); // dashboard + Money lists refresh with the new rows
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStage('done');
      setTimeout(() => {
        // Onboarding returns to its flow; everyone else lands on the dashboard.
        if (onboarding) router.back();
        else router.dismissTo('/(app)/(tabs)/home');
      }, 1400);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Could not confirm — please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function discardAll() {
    if (!statement || busy) return;
    setBusy(true);
    try {
      await discardStatement(statement.id);
      bumpDataVersion();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      router.back();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Could not discard — please try again.');
      setConfirmDiscard(false);
    } finally {
      setBusy(false);
    }
  }

  function resetToPick() {
    stopPolling();
    setFile(null);
    setStatement(null);
    setSummary(null);
    setTxns([]);
    setErrorMsg(null);
    setStage('pick');
  }

  const exit = () => {
    stopPolling();
    router.back();
  };

  // ---------- render ----------
  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.safeTop}>
        <View style={styles.header}>
          <Pressable onPress={exit} hitSlop={10} style={styles.backBtn} accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Bank statement</Text>
          {onboarding ? (
            <Pressable onPress={exit} hitSlop={10}>
              <Text style={styles.skipText}>Skip for now</Text>
            </Pressable>
          ) : (
            <View style={{ width: 60 }} />
          )}
        </View>
      </SafeAreaView>

      {stage === 'pick' && (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.heroCard}>
            <Nemo size={96} mood="happy" />
            <Text style={styles.heroTitle}>Import a bank statement</Text>
            <Text style={styles.heroSub}>
              Upload a PDF and Nemo will read every transaction, sort it into categories, and
              leave it for you to review before anything counts.
            </Text>
          </View>

          {file ? (
            <View style={styles.fileCard}>
              <View style={styles.fileIcon}>
                <Ionicons name="document-text" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
                <Text style={styles.fileMeta}>PDF · {formatBytes(file.size)}</Text>
              </View>
              <Pressable onPress={pickFile} hitSlop={8}>
                <Text style={styles.changeText}>Change</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable style={({ pressed }) => [styles.pickBtn, pressed && { opacity: 0.85 }]} onPress={pickFile}>
              <Ionicons name="cloud-upload-outline" size={22} color={colors.onPrimary} />
              <Text style={styles.pickBtnText}>Choose a PDF statement</Text>
            </Pressable>
          )}

          {file ? (
            <Pressable
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }, busy && { opacity: 0.6 }]}
              onPress={beginUpload}
              disabled={busy}
            >
              {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.primaryBtnText}>Read my statement</Text>}
            </Pressable>
          ) : null}

          {errorMsg ? <Text style={styles.inlineError}>{errorMsg}</Text> : null}
        </ScrollView>
      )}

      {stage === 'processing' && (
        <View style={styles.center}>
          <Nemo size={120} mood="thinking" />
          <Text style={styles.stageTitle}>Reading your statement…</Text>
          <Text style={styles.stageSub}>{stageLabel}</Text>
          <ActivityIndicator color={colors.primary} style={{ marginTop: space.lg }} />
        </View>
      )}

      {stage === 'failed' && (
        <View style={styles.center}>
          <Nemo size={120} mood="worried" />
          <Text style={styles.stageTitle}>Could not read this statement</Text>
          <Text style={styles.stageSub}>{errorMsg ?? 'Something went wrong — please try again.'}</Text>
          <View style={{ gap: space.sm, marginTop: space.xl, alignSelf: 'stretch', paddingHorizontal: space.xl }}>
            {statement ? (
              <Pressable
                style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }, busy && { opacity: 0.6 }]}
                onPress={retryProcess}
                disabled={busy}
              >
                <Text style={styles.primaryBtnText}>Retry</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.85 }]}
              onPress={resetToPick}
            >
              <Text style={styles.secondaryBtnText}>Choose another file</Text>
            </Pressable>
          </View>
        </View>
      )}

      {stage === 'review' && summary && (
        <>
          {/* Summary card */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryLabel}>Period</Text>
                <Text style={styles.summaryValue}>
                  {summary.period?.from ? formatDate(summary.period.from) : '—'}
                  {summary.period?.to && summary.period.to !== summary.period.from
                    ? ` – ${formatDate(summary.period.to)}`
                    : ''}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryLabel}>Transactions</Text>
                <Text style={styles.summaryValue}>{summary.count}</Text>
              </View>
            </View>
            <View style={styles.summaryRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryLabel}>Money in</Text>
                <Text style={[styles.summaryValue, { color: colors.primaryText }]}>
                  +{formatINR(summary.totalIncome)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryLabel}>Money out</Text>
                <Text style={styles.summaryValue}>{formatINR(summary.totalExpenses)}</Text>
              </View>
            </View>
            {summary.byCategory.length > 0 ? (
              <View style={styles.catWrap}>
                {summary.byCategory.slice(0, 5).map((c) => (
                  <View key={c.category} style={styles.catChip}>
                    <Text style={styles.catChipText}>
                      {categoryLabel(c.category)} · {formatINR(c.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          {/* Extracted rows grouped by date */}
          <ScrollView contentContainerStyle={styles.listContent}>
            {groups.map((g) => (
              <View key={g.date} style={{ gap: space.xs }}>
                <Text style={styles.dateHeader}>{formatDate(g.date)}</Text>
                <View style={styles.card}>
                  {g.data.map((tx, i) => (
                    <Pressable
                      key={tx.id}
                      style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { opacity: 0.6 }]}
                      onPress={() => setEditing(tx)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {tx.description?.trim() || 'Transaction'}
                        </Text>
                        <View style={styles.rowMeta}>
                          <Text style={styles.rowSub}>{categoryLabel(tx.category ?? 'other')}</Text>
                          {duplicateIds.has(tx.id) ? (
                            <View style={styles.dupeBadge}>
                              <Text style={styles.dupeText}>Possible duplicate</Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                      <Text style={[styles.rowAmount, tx.type === 'income' && { color: colors.primaryText }]}>
                        {tx.type === 'income' ? '+' : '−'}
                        {formatINR(Number(tx.amount))}
                      </Text>
                      <Pressable onPress={() => setDeleteTarget(tx)} hitSlop={8} style={styles.rowDelete}>
                        <Ionicons name="trash-outline" size={16} color={colors.muted} />
                      </Pressable>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
            {txns.length === 0 ? (
              <EmptyState title="Nothing to review" subtitle="All extracted rows were removed." />
            ) : null}
          </ScrollView>

          {/* Action bar */}
          <View style={styles.actionBar}>
            <Pressable
              style={({ pressed }) => [styles.secondaryBtn, styles.discardBtn, pressed && { opacity: 0.85 }]}
              onPress={() => setConfirmDiscard(true)}
            >
              <Text style={styles.secondaryBtnText}>Discard</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.primaryBtn, styles.confirmBtn, pressed && { opacity: 0.85 }, (busy || txns.length === 0) && { opacity: 0.6 }]}
              onPress={confirmAll}
              disabled={busy || txns.length === 0}
            >
              {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.primaryBtnText}>Confirm & save</Text>}
            </Pressable>
          </View>
        </>
      )}

      {stage === 'done' && (
        <View style={styles.center}>
          <Nemo size={140} mood="celebrating" />
          <Text style={styles.stageTitle}>All set!</Text>
          <Text style={styles.stageSub}>Your transactions are saved and counted.</Text>
        </View>
      )}

      {/* Edit sheet — keyed by row id so each open remounts with fresh state */}
      <TxnEditSheet
        key={editing?.id ?? 'closed'}
        tx={editing}
        busy={busy}
        onClose={() => setEditing(null)}
        onSave={saveEdit}
      />

      <ConfirmDelete
        visible={deleteTarget !== null}
        title="Delete this transaction?"
        message={deleteTarget ? `${formatINR(Number(deleteTarget.amount))} — ${deleteTarget.description || 'no description'}` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={removeRow}
        busy={busy}
      />

      <ConfirmDelete
        visible={confirmDiscard}
        title="Discard this statement?"
        message={`All ${txns.length} extracted transaction${txns.length === 1 ? '' : 's'} and the uploaded file will be removed.`}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={discardAll}
        busy={busy}
      />
    </View>
  );
}

// ---------- edit sheet ----------

function TxnEditSheet({
  tx,
  busy,
  onClose,
  onSave,
}: {
  tx: Transaction | null;
  busy: boolean;
  onClose: () => void;
  onSave: (patch: {
    amount: number;
    occurred_on: string;
    description: string | null;
    category: string | null;
    type: 'income' | 'expense';
  }) => void;
}) {
  // Initialised from `tx` at mount; the parent keys this component by row id
  // so opening a different row always remounts with fresh values.
  const [amount, setAmount] = useState(() => (tx ? String(tx.amount) : ''));
  const [date, setDate] = useState(() => tx?.occurred_on ?? '');
  const [desc, setDesc] = useState(() => tx?.description ?? '');
  const [category, setCategory] = useState(() => tx?.category ?? 'other');
  const [type, setType] = useState<'income' | 'expense'>(() => tx?.type ?? 'expense');
  const [formError, setFormError] = useState<string | null>(null);

  function save() {
    const amt = parseAmount(amount);
    if (amt == null || amt <= 0) return setFormError('Enter a valid amount');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setFormError('Date must be YYYY-MM-DD');
    onSave({
      amount: amt,
      occurred_on: date,
      description: desc.trim() || null,
      category: type === 'expense' ? category : null,
      type,
    });
  }

  return (
    <Sheet visible={tx !== null} onClose={onClose} title="Edit transaction">
      <View style={sheetStyles.wrap}>
        {/* Type toggle */}
        <View style={sheetStyles.typeRow}>
          {(['expense', 'income'] as const).map((t) => (
            <Pressable
              key={t}
              style={[sheetStyles.typeBtn, type === t && sheetStyles.typeBtnActive]}
              onPress={() => setType(t)}
            >
              <Text style={[sheetStyles.typeText, type === t && sheetStyles.typeTextActive]}>
                {t === 'expense' ? 'Expense' : 'Income'}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={sheetStyles.label}>Amount (₹)</Text>
        <TextInput
          style={sheetStyles.input}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
          placeholderTextColor={colors.muted}
        />

        <Text style={sheetStyles.label}>Date (YYYY-MM-DD)</Text>
        <TextInput
          style={sheetStyles.input}
          value={date}
          onChangeText={setDate}
          placeholder={todayISO()}
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
        />

        <Text style={sheetStyles.label}>Description</Text>
        <TextInput
          style={sheetStyles.input}
          value={desc}
          onChangeText={setDesc}
          placeholder="Merchant or narration"
          placeholderTextColor={colors.muted}
        />

        {type === 'expense' ? (
          <>
            <Text style={sheetStyles.label}>Category</Text>
            <View style={sheetStyles.catWrap}>
              {EXPENSE_CATEGORIES.map((c) => (
                <Pressable
                  key={c}
                  style={[sheetStyles.catChip, category === c && sheetStyles.catChipActive]}
                  onPress={() => setCategory(c)}
                >
                  <Text style={[sheetStyles.catChipText, category === c && sheetStyles.catChipTextActive]}>
                    {CATEGORY_LABELS[c]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        {formError ? <Text style={styles.inlineError}>{formError}</Text> : null}

        <Pressable
          style={({ pressed }) => [styles.primaryBtn, { marginTop: space.lg }, pressed && { opacity: 0.85 }, busy && { opacity: 0.6 }]}
          onPress={save}
          disabled={busy}
        >
          <Text style={styles.primaryBtnText}>Save changes</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const sheetStyles = StyleSheet.create({
  wrap: { paddingBottom: space.lg },
  typeRow: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  typeBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  typeBtnActive: { backgroundColor: colors.text, borderColor: colors.text },
  typeText: { fontFamily: fonts.label, fontSize: 13, color: colors.text },
  typeTextActive: { color: colors.card },
  label: { fontFamily: fonts.label, fontSize: 12, color: colors.mutedText, marginBottom: space.xs, marginTop: space.sm },
  input: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 4,
  },
  catWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  catChip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
  },
  catChipActive: { backgroundColor: colors.text, borderColor: colors.text },
  catChipText: { fontFamily: fonts.label, fontSize: 12, color: colors.text },
  catChipTextActive: { color: colors.card },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  safeTop: { backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
  },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.headline, fontSize: 18, color: colors.text },
  skipText: { fontFamily: fonts.label, fontSize: 14, color: colors.primaryText, paddingHorizontal: space.md },
  body: { padding: space.margin, gap: space.md, flexGrow: 1 },
  heroCard: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg },
  heroTitle: { fontFamily: fonts.headline, fontSize: 20, color: colors.text, textAlign: 'center' },
  heroSub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText, textAlign: 'center', maxWidth: 300, lineHeight: 19 },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.md,
  },
  fileIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileName: { fontFamily: fonts.label, fontSize: 14, color: colors.text },
  fileMeta: { fontFamily: fonts.body, fontSize: 12, color: colors.mutedText, marginTop: 2 },
  changeText: { fontFamily: fonts.label, fontSize: 13, color: colors.primaryText },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: space.md,
  },
  pickBtnText: { fontFamily: fonts.label, fontSize: 15, color: colors.onPrimary },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: space.md,
    minHeight: 50,
  },
  primaryBtnText: { fontFamily: fonts.label, fontSize: 15, color: colors.onPrimary },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: space.md,
    minHeight: 50,
  },
  secondaryBtnText: { fontFamily: fonts.label, fontSize: 15, color: colors.text },
  inlineError: { fontFamily: fonts.body, fontSize: 13, color: colors.dangerText, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.xs },
  stageTitle: { fontFamily: fonts.headline, fontSize: 19, color: colors.text, textAlign: 'center', marginTop: space.sm },
  stageSub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText, textAlign: 'center', maxWidth: 300, lineHeight: 19 },
  summaryCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
    marginHorizontal: space.margin,
    marginTop: space.sm,
  },
  summaryRow: { flexDirection: 'row', gap: space.md },
  summaryLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.mutedText },
  summaryValue: { fontFamily: fonts.headline, fontSize: 17, color: colors.text, marginTop: 2 },
  catWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  catChip: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
  },
  catChipText: { fontFamily: fonts.label, fontSize: 12, color: colors.primaryTintText },
  listContent: { padding: space.margin, gap: space.md, paddingBottom: 140 },
  dateHeader: { fontFamily: fonts.label, fontSize: 12, color: colors.mutedText, paddingHorizontal: space.xs },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.md },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowTitle: { fontFamily: fonts.label, fontSize: 14, color: colors.text },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 2 },
  rowSub: { fontFamily: fonts.body, fontSize: 12, color: colors.mutedText },
  dupeBadge: {
    backgroundColor: '#FFF4E0',
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 1,
  },
  dupeText: { fontFamily: fonts.label, fontSize: 10, color: '#8A5A00' },
  rowAmount: { fontFamily: fonts.label, fontSize: 14, color: colors.text },
  rowDelete: { padding: space.xs },
  actionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: space.md,
    padding: space.margin,
    paddingBottom: space.xl,
    backgroundColor: colors.bg,
  },
  discardBtn: { flex: 1 },
  confirmBtn: { flex: 2 },
});
