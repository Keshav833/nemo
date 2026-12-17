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
import { colors, radius } from '../../lib/theme';
import { deleteGoal, listGoals, type SavingsGoal } from '../../lib/data/goals';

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
        <ScrollView contentContainerStyle={{ paddingBottom: 90 }}>
          {goals.map((goal) => {
            const target = Number(goal.target_amount);
            const saved = Number(goal.saved_amount);
            const ratio = target > 0 ? saved / target : 0;
            const achieved = !!goal.achieved_at || saved >= target;
            return (
              <View key={goal.id} style={[styles.card, achieved && { borderColor: colors.primary }]}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{goal.title}</Text>
                    {goal.target_date ? (
                      <Text style={styles.cardSub}>Target: {goal.target_date}</Text>
                    ) : null}
                  </View>
                  {achieved ? (
                    <View style={styles.achievedBadge}>
                      <Ionicons name="trophy" size={12} color="#fff" />
                      <Text style={styles.achievedText}>Done</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.amounts}>
                  <Text style={{ color: colors.text }}>{formatINR(saved)}</Text>
                  <Text style={{ color: colors.muted }}> / {formatINR(target)}</Text>
                </Text>
                <ProgressBar ratio={ratio} />

                {!achieved ? (
                  <View style={styles.actions}>
                    <Pressable style={styles.actionBtn} onPress={() => setAddMoneyGoal(goal)}>
                      <Ionicons name="add-circle-outline" size={16} color={colors.primaryDark} />
                      <Text style={styles.actionText}>Add money</Text>
                    </Pressable>
                    <Pressable style={styles.actionBtn} onPress={() => setForm({ mode: 'edit', goal })}>
                      <Ionicons name="pencil-outline" size={15} color={colors.muted} />
                      <Text style={[styles.actionText, { color: colors.muted }]}>Edit</Text>
                    </Pressable>
                    <Pressable style={styles.actionBtn} onPress={() => setDeleteTarget(goal)}>
                      <Ionicons name="trash-outline" size={15} color={colors.danger} />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable style={styles.actionBtn} onPress={() => setDeleteTarget(goal)}>
                    <Ionicons name="trash-outline" size={15} color={colors.danger} />
                    <Text style={[styles.actionText, { color: colors.danger }]}>Delete</Text>
                  </Pressable>
                )}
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
        <Ionicons name="add" size={28} color="#fff" />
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
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  cardSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  achievedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  achievedText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  amounts: { fontSize: 15, fontWeight: '700', marginBottom: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 16 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 },
  actionText: { fontSize: 13, fontWeight: '600', color: colors.primaryDark },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 16,
  },
  addBtnText: { color: '#fff', fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  celebrateBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,27,45,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  celebrateCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 28,
    alignItems: 'center',
    width: '100%',
  },
  celebrateTitle: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 8 },
  celebrateSub: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 6, marginBottom: 18 },
  celebrateBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 32,
    paddingVertical: 12,
  },
  celebrateBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
