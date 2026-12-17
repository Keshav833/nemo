// Add / edit sheet for a savings goal.
import { useEffect, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Sheet } from '../Sheet';
import { Field, Input, SaveButton } from '../form';
import { parseAmount } from '../../lib/money';
import { createGoal, updateGoal, type GoalInput, type SavingsGoal } from '../../lib/data/goals';

export function GoalForm({
  visible,
  onClose,
  onSaved,
  initial,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  initial?: SavingsGoal | null;
}) {
  const editing = !!initial;
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [errors, setErrors] = useState<{ title?: string; target?: string; targetDate?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle(initial?.title ?? '');
    setTarget(initial ? String(initial.target_amount) : '');
    setTargetDate(initial?.target_date ?? '');
    setErrors({});
  }, [visible, initial]);

  async function save() {
    const value = parseAmount(target);
    const next: typeof errors = {};
    if (!title.trim()) next.title = 'Give your goal a name';
    if (value == null || value <= 0) next.target = 'Enter a target greater than 0';
    if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) next.targetDate = 'Use YYYY-MM-DD';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setSaving(true);
    const input: GoalInput = {
      title: title.trim(),
      target_amount: value!,
      target_date: targetDate || null,
    };
    try {
      if (editing && initial) await updateGoal(initial.id, input);
      else await createGoal(input);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
      onClose();
    } catch (e) {
      setErrors({ title: e instanceof Error ? e.message : 'Could not save' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={editing ? 'Edit goal' : 'New savings goal'}>
      <Field label="Goal" error={errors.title}>
        <Input value={title} onChangeText={setTitle} placeholder="e.g. New laptop, Emergency fund" />
      </Field>
      <Field label="Target amount (₹)" error={errors.target}>
        <Input value={target} onChangeText={setTarget} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Target date (optional, YYYY-MM-DD)" error={errors.targetDate}>
        <Input value={targetDate} onChangeText={setTargetDate} placeholder="2027-03-31" keyboardType="numeric" />
      </Field>
      <SaveButton label={editing ? 'Save changes' : 'Create goal'} onPress={save} loading={saving} />
    </Sheet>
  );
}
