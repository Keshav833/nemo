// Small sheet to add money toward a savings goal.
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { addToGoal, type SavingsGoal } from '../../lib/data/goals';
import { formatINR, parseAmount } from '../../lib/money';
import { colors } from '../../lib/theme';
import { Sheet } from '../Sheet';
import { Field, Input, SaveButton } from '../form';

export function AddMoneySheet({
  visible,
  onClose,
  onSaved,
  goal,
}: {
  visible: boolean;
  onClose: () => void;
  // Called with the updated goal so the view can celebrate if it was achieved
  onSaved: (updated: SavingsGoal) => void;
  goal: SavingsGoal | null;
}) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setAmount('');
      setError(null);
    }
  }, [visible]);

  async function save() {
    const value = parseAmount(amount);
    if (value == null || value <= 0) {
      setError('Enter an amount greater than 0');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    if (!goal) return;
    setSaving(true);
    try {
      const updated = await addToGoal(goal.id, value);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved(updated);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add money');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={goal ? `Add to ${goal.title}` : 'Add money'}>
      {goal ? (
        <Text style={styles.progress}>
          Saved {formatINR(goal.saved_amount)} of {formatINR(goal.target_amount)}
        </Text>
      ) : null}
      <Field label="Amount (₹)" error={error}>
        <Input value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <SaveButton label="Add money" onPress={save} loading={saving} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  progress: { fontSize: 14, color: colors.muted, marginBottom: 12 },
});
