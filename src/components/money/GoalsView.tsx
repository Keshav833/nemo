// Goals segment: savings goal cards with progress, add/edit/delete,
// "Add money" action, and a Nemo celebration when a goal is completed.
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { EmptyState, ErrorState, Loading } from '../feedback';
import { ProgressBar } from '../ProgressBar';
import { ConfirmDelete } from './ConfirmDelete';
import { GoalForm } from './GoalForm';
import { AddMoneySheet } from './AddMoneySheet';
import { Nemo } from '../Nemo';
import { formatINR } from '../../lib/money';
import { colors, fonts, radius, space } from '../../lib/theme';
import { deleteGoal, listGoals, type SavingsGoal } from '../../lib/data/goals';
import { useDataVersionReload } from '../../lib/data-version';

const CARD = {
  backgroundColor: colors.card,
  borderRadius: radius.lg,
  borderWidth: 1,
  borderColor: colors.border,
  padding: space.lg,
  gap: space.md,
} as const;

export function GoalsView() {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<{ mode: 'create' } | { mode: 'edit'; goal: SavingsGoal } | null>(null);
  const [addMoneyGoal, setAddMoneyGoal] = useState<SavingsGoal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);
  const [celebrating, setCelebrating] = useState<SavingsGoal | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setGoals(await listGoals());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load goals');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useDataVersionReload(load);

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteGoal(deleteTarget.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDeleteTarget(null);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete');
      setDeleteTarget(null);
    }
  }

  // After "Add money", celebrate if the goal just hit its target
  function handleMoneyAdded(updated: SavingsGoal) {
    load();
    if (updated.achieved_at && !goals.find((g) => g.id === updated.id)?.achieved_at) {
      setCelebrating(updated);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      {loading ? (
        <Loading label="Loading goals…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : goals.length === 0 ? (
        <EmptyState title="No savings goals yet" subtitle="Set a target and watch your savings grow.">
          <Pressable
            style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setForm({ mode: 'create' });
            }}
          >
            <Text style={styles.addBtnText}>Create your first goal</Text>
          </Pressable>
        </EmptyState>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 96, gap: space.md }}>
          {goals.map((goal) => {
            const target = Number(goal.target_amount);
            const saved = Number(goal.saved_amount);
            const pct = target > 0 ? Math.round((saved / target) * 100) : 0;
            const achieved = !!goal.achieved_at || saved >= target;
            return (
              <View key={goal.id} style={CARD}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.cardTitle}>{goal.title}</Text>
                    {goal.target_date ? (
                      <Text style={styles.cardSub}>Target: {goal.target_date}</Text>
                    ) : null}
                  </View>
                  {achieved ? (
                    <View style={styles.achievedBadge}>
                      <Ionicons name="trophy" size={13} color={colors.primaryTintText} />
                      <Text style={styles.achievedText}>Done</Text>
                    </View>
                  ) : (
                    <Text style={styles.pct}>{pct}%</Text>
                  )}
                </View>

                <View style={{ gap: space.xs }}>
                  <Text style={styles.amounts}>
                    {formatINR(saved)} / {formatINR(target)}
                  </Text>
                  <ProgressBar ratio={target > 0 ? saved / target : 0} height={8} />
                </View>

                {!achieved ? (
                  <View style={styles.footer}>
                    <Pressable style={styles.addMoneyBtn} onPress={() => setAddMoneyGoal(goal)}>
                      <Text style={styles.addMoneyText}>Add money</Text>
                    </Pressable>
                    <View style={{ flexDirection: 'row', gap: space.xs }}>
                      <Pressable style={styles.iconBtn} onPress={() => setForm({ mode: 'edit', goal })} hitSlop={6}>
                        <Ionicons name="create-outline" size={18} color={colors.muted} />
                      </Pressable>
                      <Pressable style={styles.iconBtn} onPress={() => setDeleteTarget(goal)} hitSlop={6}>
                        <Ionicons name="trash-outline" size={18} color={colors.muted} />
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      )}

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setForm({ mode: 'create' });
        }}
      >
        <Ionicons name="add" size={26} color={colors.onPrimary} />
      </Pressable>

      <GoalForm
        visible={form !== null}
        initial={form?.mode === 'edit' ? form.goal : null}
        onClose={() => setForm(null)}
        onSaved={load}
      />

      <AddMoneySheet
        visible={addMoneyGoal !== null}
        goal={addMoneyGoal}
        onClose={() => setAddMoneyGoal(null)}
        onSaved={handleMoneyAdded}
      />

      <ConfirmDelete
        visible={deleteTarget !== null}
        title="Delete goal?"
        message={deleteTarget ? `${deleteTarget.title} — ${formatINR(Number(deleteTarget.saved_amount))} saved` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      {/* Celebration modal when a goal is completed */}
      <Modal visible={celebrating !== null} transparent animationType="fade" onRequestClose={() => setCelebrating(null)}>
        <View style={styles.celebrateBackdrop}>
          <View style={styles.celebrateCard}>
            <Nemo size={140} mood="celebrating" />
            <Text style={styles.celebrateTitle}>Goal reached!</Text>
            <Text style={styles.celebrateSub}>
              {celebrating ? `You saved ${formatINR(Number(celebrating.target_amount))} for ${celebrating.title}. Amazing!` : ''}
            </Text>
            <Pressable style={styles.celebrateBtn} onPress={() => setCelebrating(null)}>
              <Text style={styles.celebrateBtnText}>Yay!</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.sm },
  cardTitle: { fontFamily: fonts.title, fontSize: 17, lineHeight: 22, color: colors.text },
  cardSub: { fontFamily: fonts.body, fontSize: 13, color: colors.mutedText },
  pct: { fontFamily: fonts.label, fontSize: 11, color: colors.mutedText },
  achievedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryTint,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
  },
  achievedText: { color: colors.primaryTintText, fontFamily: fonts.label, fontSize: 11 },
  amounts: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: space.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  addMoneyBtn: {
    backgroundColor: colors.primaryTint,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
  },
  addMoneyText: { color: colors.primaryTintText, fontFamily: fonts.label, fontSize: 12 },
  iconBtn: { padding: space.xs },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    marginTop: space.lg,
  },
  addBtnText: { color: colors.onPrimary, fontFamily: fonts.label, fontSize: 15 },
  fab: {
    position: 'absolute',
    right: space.margin,
    bottom: 84,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#0F1B2D',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  celebrateBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,27,45,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  celebrateCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.xl,
    alignItems: 'center',
    width: '100%',
  },
  celebrateTitle: { fontFamily: fonts.headline, fontSize: 22, color: colors.text, marginTop: space.sm },
  celebrateSub: { fontFamily: fonts.body, fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: space.sm, marginBottom: space.lg },
  celebrateBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  celebrateBtnText: { color: colors.onPrimary, fontFamily: fonts.label, fontSize: 16 },
});
