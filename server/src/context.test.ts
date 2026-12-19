import { describe, it, expect } from 'vitest';
import {
  monthlyFromFrequency,
  sumByCategory,
  budgetStatus,
  categoryBudgetStatus,
  topCategories,
  monthRange,
  round2,
} from './context';

describe('monthlyFromFrequency', () => {
  it('normalises weekly income to monthly', () => {
    expect(monthlyFromFrequency(1000, 'weekly')).toBeCloseTo((1000 * 52) / 12, 5);
  });
  it('normalises biweekly income to monthly', () => {
    expect(monthlyFromFrequency(2000, 'biweekly')).toBeCloseTo((2000 * 26) / 12, 5);
  });
  it('divides annual income by 12', () => {
    expect(monthlyFromFrequency(120000, 'annual')).toBe(10000);
  });
  it('passes monthly and irregular through unchanged', () => {
    expect(monthlyFromFrequency(5000, 'monthly')).toBe(5000);
    expect(monthlyFromFrequency(5000, 'irregular')).toBe(5000);
  });
});

describe('sumByCategory', () => {
  it('totals amounts per category and defaults null to other', () => {
    const map = sumByCategory([
      { category: 'groceries', amount: 100 },
      { category: 'groceries', amount: 50.5 },
      { category: null, amount: 20 },
      { category: 'transport', amount: 30 },
    ]);
    expect(map.get('groceries')).toBeCloseTo(150.5);
    expect(map.get('other')).toBe(20);
    expect(map.get('transport')).toBe(30);
  });
});

describe('budget remaining / pct used', () => {
  it('computes remaining and pct for overall budget', () => {
    const s = budgetStatus(10000, 4000)!;
    expect(s.remaining).toBe(6000);
    expect(s.pct_used).toBe(40);
  });
  it('returns pct_used null for a zero budget and negative remaining when overspent', () => {
    expect(budgetStatus(0, 500)!.pct_used).toBeNull();
    const over = categoryBudgetStatus('shopping', 1000, 1500);
    expect(over.remaining).toBe(-500);
    expect(over.pct_used).toBe(150);
  });
});

describe('topCategories', () => {
  it('returns the n largest categories sorted desc, rounded', () => {
    const map = new Map([
      ['a', 10.126],
      ['b', 50],
      ['c', 30],
      ['d', 5],
    ]);
    expect(topCategories(map, 3)).toEqual([
      { category: 'b', amount: 50 },
      { category: 'c', amount: 30 },
      { category: 'a', amount: 10.13 },
    ]);
  });
});

describe('monthRange / round2', () => {
  it('handles December year boundary and leap years', () => {
    expect(monthRange('2026-12')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(monthRange('2028-02')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
  });
  it('rounds to 2 decimals', () => {
    expect(round2(1.234)).toBe(1.23);
    expect(round2(2.675)).toBe(2.68);
  });
});
