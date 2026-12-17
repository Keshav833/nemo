// Money tab: Expenses | Income | Budgets | Goals.
// The selected month is shared by Expenses and Budgets.
// ?section=budgets|goals|expenses|income deep-links from the Home dashboard.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { ExpensesView } from '../../../components/money/ExpensesView';
import { IncomeView } from '../../../components/money/IncomeView';
import { BudgetsView } from '../../../components/money/BudgetsView';
import { GoalsView } from '../../../components/money/GoalsView';
import { currentMonth } from '../../../lib/money';
import { colors } from '../../../lib/theme';

type Section = 'expenses' | 'income' | 'budgets' | 'goals';
const SECTIONS: Section[] = ['expenses', 'income', 'budgets', 'goals'];

export default function Money() {
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<Section>('expenses');
  const [month, setMonth] = useState(currentMonth());

  // Deep links like /money?section=goals switch the segment (also on re-tap)
  useEffect(() => {
    if (params.section && SECTIONS.includes(params.section as Section)) {
      setSection(params.section as Section);
    }
  }, [params.section]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <SegmentedControl<Section>
          options={[
            { key: 'expenses', label: 'Expenses' },
            { key: 'income', label: 'Income' },
            { key: 'budgets', label: 'Budgets' },
            { key: 'goals', label: 'Goals' },
          ]}
          value={section}
          onChange={setSection}
        />
      </View>

      <View style={styles.body}>
        {section === 'expenses' && <ExpensesView month={month} onMonthChange={setMonth} />}
        {section === 'income' && <IncomeView />}
        {section === 'budgets' && <BudgetsView month={month} onMonthChange={setMonth} />}
        {section === 'goals' && <GoalsView />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  body: { flex: 1, paddingHorizontal: 16 },
});
