export interface User {
  id: string;
  name: string;
  email: string;
  timezone: string;
  currency: string;
  theme: string;
}
export interface Category {
  id: string;
  name: string;
  kind: string;
  color: string;
}
export interface Account {
  id: string;
  name: string;
  type: string;
  currency: string;
  openingBalance: string;
  balance: string;
}
export interface Transaction {
  id: string;
  type: string;
  amount: string;
  accountId: string;
  account: string;
  currency: string;
  destinationId: string | null;
  destination: string | null;
  categoryId: string | null;
  category: string | null;
  color: string | null;
  goalId: string | null;
  description: string;
  notes: string;
  paymentMethod: string;
  date: string;
  requestKey: string;
}
export interface Activity {
  id: string;
  description: string;
  categoryId: string;
  category: string;
  color: string;
  goalId: string | null;
  notes: string;
  status: string;
  startedAt: string;
  endedAt: string | null;
  seconds: number;
  serverTime: string;
}
export interface Budget {
  id: string;
  name: string;
  categoryId: string | null;
  category: string | null;
  color: string | null;
  amount: string;
  currency: string;
  startDate: string;
  endDate: string;
  spent: string;
  previousSpent: string;
  remaining: string;
  overspent: boolean;
  nearLimit: boolean;
}
export interface Goal {
  id: string;
  name: string;
  description: string;
  type: string;
  target: string;
  progress: string;
  unit: string;
  startDate: string;
  targetDate: string;
  status: string;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}
export interface CategoryTotal {
  name: string;
  color: string;
  seconds: number;
}
export interface SpendingTotal {
  name: string;
  color: string;
  amount: string;
  count: number;
}
export interface Summary {
  from: string;
  to: string;
  currency: string;
  timezone: string;
  financial: {
    income: string;
    expenses: string;
    savings: string;
    count: number;
  };
  previousFinancial: {
    income: string;
    expenses: string;
    savings: string;
    count: number;
  };
  balance: string;
  debt: string;
  trackedSeconds: number;
  untrackedSeconds: number;
  timeCategories: CategoryTotal[];
  dailyTime: { day: string; seconds: number }[];
  dailyFinance: { date: string; income: string; expenses: string }[];
  spendingCategories: SpendingTotal[];
  goalAllocation: {
    id: string;
    name: string;
    target: string;
    progress: string;
    unit: string;
    seconds: number;
    spent: string;
  }[];
  timePlans: {
    id: string;
    name: string;
    startDate: string;
    targetDate: string;
    plannedSeconds: string;
    actualSeconds: number;
  }[];
  recurringExpenses: {
    description: string;
    occurrences: number;
    amount: string;
  }[];
}
export type RecordData = Record<string, unknown>;
