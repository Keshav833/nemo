// Sheet to set / edit / remove a monthly budget for one category (or 'overall').
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Sheet } from '../Sheet';
import { Field, Input, SaveButton } from '../form';
import { categoryLabel } from '../../lib/categories';
import { formatINR, monthLabel, parseAmount } from '../../lib/money';
import { colors } from '../../lib/theme';
import { deleteBudget, upsertBudget, type Budget } from '../../lib/data/budgets';

export function BudgetForm({
  visible,
  onClose,
  onSaved,
  month,
  category,
  existing,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  month: string; // YYYY-MM
  category: string; // 'overall' or an expense category
  existing?: Budget | null;
}) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const label = category === 'overall' ? 'Overall budget' : categoryLabel(category);

  useEffect(() => {
    if (!visible) return;
    setAmount(existing ? String(existing.amount) : '');
    setError(null);
  }, [visible, existing]);

  async function save() {
    const value = parseAmount(amount);
    if (value == null || value <= 0) {
      setError('Enter a budget greater than 0');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setSaving(true);
    try {
      await upsertBudget(month, category, value);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!existing) return;
    setSaving(true);
    try {
      await deleteBudget(existing.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={`${label} — ${monthLabel(month)}`}>
      <Field label={`Monthly budget (₹)`} error={error}>
        <Input value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      {existing ? (
        <Text style={styles.current}>Current: {formatINR(existing.amount)}</Text>
      ) : null}
      <SaveButton label="Save budget" onPress={save} loading={saving} />
      {existing ? (
        <Pressable style={styles.remove} onPress={remove} disabled={saving}>
          <Text style={styles.removeText}>Remove this budget</Text>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  current: { fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: 4 },
  remove: { alignItems: 'center', paddingVertical: 12 },
  removeText: { color: colors.danger, fontWeight: '600', fontSize: 14 },
});
