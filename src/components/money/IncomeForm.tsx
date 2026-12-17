// Add / edit sheet for a recurring income source.
import { useEffect, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Sheet } from '../Sheet';
import { Chip, ChipRow, Field, Input, SaveButton } from '../form';
import { FREQUENCIES, FREQUENCY_LABELS, type IncomeFrequency } from '../../lib/categories';
import { parseAmount } from '../../lib/money';
import { createIncome, updateIncome, type Income, type IncomeInput } from '../../lib/data/incomes';

export function IncomeForm({
  visible,
  onClose,
  onSaved,
  initial,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  initial?: Income | null;
}) {
  const editing = !!initial;
  const [source, setSource] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<IncomeFrequency>('monthly');
  const [isPrimary, setIsPrimary] = useState(false);
  const [errors, setErrors] = useState<{ source?: string; amount?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSource(initial?.source ?? '');
    setAmount(initial ? String(initial.amount) : '');
    setFrequency(initial?.frequency ?? 'monthly');
    setIsPrimary(initial?.is_primary ?? false);
    setErrors({});
  }, [visible, initial]);

  async function save() {
    const value = parseAmount(amount);
    const next: typeof errors = {};
    if (!source.trim()) next.source = 'Where does this income come from?';
    if (value == null || value <= 0) next.amount = 'Enter an amount greater than 0';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setSaving(true);
    const input: IncomeInput = {
      source: source.trim(),
      amount: value!,
      frequency,
      is_primary: isPrimary,
    };
    try {
      if (editing && initial) await updateIncome(initial.id, input);
      else await createIncome(input);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
      onClose();
    } catch (e) {
      setErrors({ source: e instanceof Error ? e.message : 'Could not save' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={editing ? 'Edit income' : 'Add income'}>
      <Field label="Source" error={errors.source}>
        <Input value={source} onChangeText={setSource} placeholder="e.g. Salary, Freelance, Rent" />
      </Field>

      <Field label="Amount (₹)" error={errors.amount}>
        <Input value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      </Field>

      <Field label="How often?">
        <ChipRow>
          {FREQUENCIES.map((f) => (
            <Chip key={f} label={FREQUENCY_LABELS[f]} selected={frequency === f} onPress={() => setFrequency(f)} />
          ))}
        </ChipRow>
      </Field>

      <Field label="Primary income?">
        <ChipRow>
          <Chip label="Primary" selected={isPrimary} onPress={() => setIsPrimary((v) => !v)} />
        </ChipRow>
      </Field>

      <SaveButton label={editing ? 'Save changes' : 'Add income'} onPress={save} loading={saving} />
    </Sheet>
  );
}
