// Money tab: gradient header holds the section switcher + month navigator;
// the body is a white rounded-top sheet with the four panels.
// ?section=budgets|goals|expenses|income deep-links from the Home dashboard.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { MonthNav } from '../../../components/money/MonthNav';
import { GradientBg } from '../../../components/Gradient';
import { ExpensesView } from '../../../components/money/ExpensesView';
import { IncomeView } from '../../../components/money/IncomeView';
import { BudgetsView } from '../../../components/money/BudgetsView';
import { GoalsView } from '../../../components/money/GoalsView';
import { currentMonth } from '../../../lib/money';
import { colors, radius, space } from '../../../lib/theme';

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

  // Stitch shows the month navigator only on Expenses & Budgets
  const showMonthNav = section === 'expenses' || section === 'budgets';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <GradientBg glowPosition="top-right" />
        <View style={styles.headerInner}>
          <SegmentedControl<Section>
            dark
            options={[
              { key: 'expenses', label: 'Expenses' },
              { key: 'income', label: 'Income' },
              { key: 'budgets', label: 'Budgets' },
              { key: 'goals', label: 'Goals' },
            ]}
            value={section}
            onChange={setSection}
          />
          {showMonthNav ? <MonthNav month={month} onChange={setMonth} /> : null}
        </View>
      </View>

      {/* Rounded-top sheet overlapping the gradient header */}
      <View style={styles.sheet}>
        <View style={{ flex: 1 }}>
          {section === 'expenses' && <ExpensesView month={month} />}
          {section === 'income' && <IncomeView />}
          {section === 'budgets' && <BudgetsView month={month} />}
          {section === 'goals' && <GoalsView />}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { overflow: 'hidden' },
  headerInner: {
    paddingHorizontal: space.margin,
    paddingTop: space.lg,
    paddingBottom: space.xl,
    gap: space.md,
  },
  sheet: {
    flex: 1,
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    marginTop: -space.lg,
    paddingHorizontal: space.margin,
    paddingTop: space.lg,
  },
});
