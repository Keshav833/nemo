// Add / edit sheet for an expense transaction.
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Sheet } from '../Sheet';
import { Chip, ChipRow, Field, Input, SaveButton } from '../form';
import { EXPENSE_CATEGORIES, CATEGORY_LABELS, type ExpenseCategory } from '../../lib/categories';
import { parseAmount, todayISO } from '../../lib/money';
import { colors } from '../../lib/theme';
import { createExpense, updateExpense, type ExpenseInput, type Transaction } from '../../lib/data/transactions';

export function ExpenseForm({
  visible,
  onClose,
  onSaved,
  initial,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  initial?: Transaction | null;
}) {
  const editing = !!initial;
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory | null>(null);
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; category?: string; date?: string }>({});
  const [saving, setSaving] = useState(false);

  // Reset the form whenever the sheet opens (fresh create or edit values)
  useEffect(() => {
    if (!visible) return;
    setAmount(initial ? String(initial.amount) : '');
    setCategory((initial?.category as ExpenseCategory) ?? null);
    setDate(initial?.occurred_on ?? todayISO());
    setDescription(initial?.description ?? '');
    setErrors({});
  }, [visible, initial]);

  async function save() {
    const value = parseAmount(amount);
    const next: typeof errors = {};
    if (value == null || value <= 0) next.amount = 'Enter an amount greater than 0';
    if (!category) next.category = 'Pick a category';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) next.date = 'Use YYYY-MM-DD';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setSaving(true);
    const input: ExpenseInput = {
      amount: value!,
      category: category!,
      occurred_on: date,
      description,
    };
    try {
      if (editing && initial) await updateExpense(initial.id, input);
      else await createExpense(input);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
      onClose();
    } catch (e) {
      setErrors({ amount: e instanceof Error ? e.message : 'Could not save' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={editing ? 'Edit expense' : 'Add expense'}>
      <Field label="Amount (₹)" error={errors.amount}>
        <Input value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      </Field>

      <Field label="Category" error={errors.category}>
        <ChipRow>
          {EXPENSE_CATEGORIES.map((c) => (
            <Chip key={c} label={CATEGORY_LABELS[c]} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </ChipRow>
      </Field>

      <Field label="Date (YYYY-MM-DD)" error={errors.date}>
        <Input value={date} onChangeText={setDate} placeholder={todayISO()} keyboardType="numeric" />
      </Field>

      <Field label="Description (optional)">
        <Input value={description} onChangeText={setDescription} placeholder="e.g. Groceries at BigBasket" />
      </Field>

      <Text style={styles.hint}>Tip: long-press an expense in the list to delete it.</Text>
      <SaveButton label={editing ? 'Save changes' : 'Add expense'} onPress={save} loading={saving} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 12, color: colors.muted, marginTop: 10, textAlign: 'center' },
});
