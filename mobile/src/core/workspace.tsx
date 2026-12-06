import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { AppState } from "react-native";
import { api } from "./native";
import { ApiError } from "./api";
import { query, range } from "./format";
import type {
  User,
  Account,
  Category,
  Transaction,
  Activity,
  Budget,
  Goal,
  Page,
  Summary,
} from "./models";

export type Period = "today" | "week" | "month";
export interface Data {
  accounts: Account[];
  categories: Category[];
  transactions: Page<Transaction>;
  activities: Page<Activity>;
  budgets: Budget[];
  goals: Goal[];
  summary: Summary | null;
  active: Activity | null;
  receivedAt: number;
}
const empty = (): Data => ({
  accounts: [],
  categories: [],
  transactions: { items: [], page: 0, size: 25, total: 0 },
  activities: { items: [], page: 0, size: 25, total: 0 },
  budgets: [],
  goals: [],
  summary: null,
  active: null,
  receivedAt: Date.now(),
});
interface Workspace {
  user: User | null;
  initializing: boolean;
  loading: boolean;
  error: string;
  data: Data;
  period: Period;
  setPeriod(value: Period): void;
  refresh(): Promise<void>;
  signIn(
    mode: "login" | "register",
    body: Record<string, string>,
  ): Promise<void>;
  logout(): Promise<void>;
  setUser(user: User): void;
  expire(): void;
  more(kind: "transactions" | "activities"): Promise<void>;
}
const Context = createContext<Workspace | null>(null);
export function WorkspaceProvider({
  children,
  restore = true,
}: React.PropsWithChildren<{ restore?: boolean }>) {
  const [user, setUserState] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<Data>(empty);
  const [period, setPeriod] = useState<Period>("month");
  const sequence = useRef(0);
  const setUser = useCallback((value: User) => {
    userRef.current = value;
    setUserState(value);
  }, []);
  const expire = useCallback(() => {
    sequence.current++;
    userRef.current = null;
    setUserState(null);
    setData(empty());
    setError("");
    setLoading(false);
  }, []);
  useEffect(() => {
    api.onExpired = expire;
    let current = true;
    (async () => {
      try {
        if (restore && (await api.hasSession())) {
          const restored = await api.request<User>("/auth/me");
          if (current) setUser(restored);
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) await api.clear();
        else if (current)
          setError(
            e instanceof Error ? e.message : "Could not restore your session.",
          );
      } finally {
        if (current) setInitializing(false);
      }
    })();
    return () => {
      current = false;
      api.onExpired = () => {};
    };
  }, [expire, setUser, restore]);
  const refresh = useCallback(async () => {
    const identity = userRef.current;
    if (!identity) return;
    const request = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const dates = range(period, identity.timezone);
      // Batches avoid exhausting the small hosted connection pool.
      const [accounts, categories, active, goals] = await Promise.all([
        api.request<Account[]>("/accounts"),
        api.request<Category[]>("/categories"),
        api.request<Activity | null>("/activities/active"),
        api.request<Goal[]>("/goals"),
      ]);
      const receivedAt = Date.now();
      const [transactions, activities, budgets, summary] = await Promise.all([
        api.request<Page<Transaction>>(
          "/transactions" + query({ ...dates, size: 25 }),
        ),
        api.request<Page<Activity>>(
          "/activities" + query({ ...dates, size: 25 }),
        ),
        api.request<Budget[]>("/budgets" + query(dates)),
        api.request<Summary>(
          "/analytics" + query({ ...dates, currency: identity.currency }),
        ),
      ]);
      if (sequence.current === request && userRef.current?.id === identity.id)
        setData({
          accounts,
          categories,
          active,
          goals,
          transactions,
          activities,
          budgets,
          summary,
          receivedAt,
        });
    } catch (e) {
      if (sequence.current === request)
        setError(
          e instanceof Error ? e.message : "Could not refresh your workspace.",
        );
    } finally {
      if (sequence.current === request) setLoading(false);
    }
  }, [period]);
  useEffect(() => {
    if (user) void refresh();
  }, [user, refresh]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && userRef.current) void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);
  async function signIn(
    mode: "login" | "register",
    body: Record<string, string>,
  ) {
    await api.csrf();
    const identity = await api.request<User>(`/auth/${mode}`, "POST", body);
    setData(empty());
    setError("");
    setUser(identity);
  }
  async function logout() {
    try {
      await api.request("/auth/logout", "POST", {});
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) throw e;
    }
    await api.clear();
    expire();
  }
  async function more(kind: "transactions" | "activities") {
    if (!user || loading) return;
    const identity = user.id;
    const request = sequence.current;
    const current = data[kind];
    if (current.items.length >= current.total) return;
    setLoading(true);
    try {
      const page = await api.request<Page<Transaction | Activity>>(
        `/${kind}` +
          query({
            ...range(period, user.timezone),
            page: current.page + 1,
            size: 25,
          }),
      );
      if (sequence.current === request && userRef.current?.id === identity)
        setData((previous) => ({
          ...previous,
          [kind]: { ...page, items: [...previous[kind].items, ...page.items] },
        }));
    } catch (e) {
      if (sequence.current === request && userRef.current?.id === identity)
        setError(e instanceof Error ? e.message : "Could not load more.");
    } finally {
      if (sequence.current === request && userRef.current?.id === identity)
        setLoading(false);
    }
  }
  return (
    <Context.Provider
      value={{
        user,
        initializing,
        loading,
        error,
        data,
        period,
        setPeriod,
        refresh,
        signIn,
        logout,
        setUser,
        expire,
        more,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("Workspace unavailable");
  return value;
}
