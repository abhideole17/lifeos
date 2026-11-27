import { Injectable, inject, signal, computed } from "@angular/core";
import { firstValueFrom, forkJoin } from "rxjs";
import { Api, Notices } from "./api";
import { Auth } from "./auth";
import {
  Activity,
  Account,
  Budget,
  Category,
  Goal,
  Page,
  Summary,
  Transaction,
} from "./models";
export function dateInZone(date: Date, zone: string) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return `${p.find((x) => x.type === "year")?.value}-${p.find((x) => x.type === "month")?.value}-${p.find((x) => x.type === "day")?.value}`;
}
@Injectable({ providedIn: "root" })
export class Store {
  api = inject(Api);
  auth = inject(Auth);
  notices = inject(Notices);
  from = signal("");
  to = signal("");
  period = signal("month");
  currency = signal("INR");
  loading = signal(false);
  failed = signal(false);
  categories = signal<Category[]>([]);
  accounts = signal<Account[]>([]);
  goals = signal<Goal[]>([]);
  budgets = signal<Budget[]>([]);
  active = signal<Activity | null>(null);
  activeObservedAt = signal(performance.now());
  summary = signal<Summary | null>(null);
  transactions = signal<Page<Transaction>>({
    items: [],
    total: 0,
    page: 0,
    size: 25,
  });
  activities = signal<Page<Activity>>({
    items: [],
    total: 0,
    page: 0,
    size: 25,
  });
  query = signal("");
  transactionType = signal("");
  transactionCategory = signal("");
  activityCategory = signal("");
  sort = signal("newest");
  activeGoals = computed(() =>
    this.goals().filter((g) => g.status === "ACTIVE"),
  );
  private generation = 0;
  private txRequest = 0;
  private activityRequest = 0;
  initialize() {
    ++this.generation;
    ++this.txRequest;
    ++this.activityRequest;
    this.categories.set([]);
    this.accounts.set([]);
    this.goals.set([]);
    this.budgets.set([]);
    this.active.set(null);
    this.summary.set(null);
    this.transactions.set({ items: [], total: 0, page: 0, size: 25 });
    this.activities.set({ items: [], total: 0, page: 0, size: 25 });
    this.query.set("");
    this.transactionType.set("");
    this.transactionCategory.set("");
    this.activityCategory.set("");
    this.sort.set("newest");
    this.currency.set(this.auth.user()?.currency || "INR");
    this.setPeriod("month");
  }
  setPeriod(period: string) {
    const zone = this.auth.user()?.timezone || "Asia/Kolkata";
    const today = dateInZone(new Date(), zone);
    const [y, m, d] = today.split("-").map(Number);
    let start = today;
    let end = today;
    if (period === "month") {
      start = `${y}-${String(m).padStart(2, "0")}-01`;
      end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    }
    if (period === "week") {
      const dt = new Date(Date.UTC(y, m - 1, d));
      dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
      start = dt.toISOString().slice(0, 10);
      dt.setUTCDate(dt.getUTCDate() + 6);
      end = dt.toISOString().slice(0, 10);
    }
    if (period === "year") {
      start = `${y}-01-01`;
      end = `${y}-12-31`;
    }
    this.period.set(period);
    this.from.set(start);
    this.to.set(end);
    void this.refresh();
  }
  range(from: string, to: string) {
    if (!from || !to || from > to) {
      this.notices.show("Choose a valid date range.", true);
      return;
    }
    this.period.set("custom");
    this.from.set(from);
    this.to.set(to);
    void this.refresh();
  }
  params() {
    return { from: this.from(), to: this.to() };
  }
  txParams(page = 0) {
    return {
      ...this.params(),
      page,
      q: this.query(),
      type: this.transactionType(),
      ...(this.transactionCategory()
        ? { category: this.transactionCategory() }
        : {}),
      sort: this.sort(),
    };
  }
  activityParams(page = 0) {
    return {
      ...this.params(),
      page,
      ...(this.activityCategory() ? { category: this.activityCategory() } : {}),
    };
  }
  async refresh() {
    if (!this.from()) return;
    const generation = ++this.generation;
    const txRequest = this.txRequest,
      activityRequest = this.activityRequest;
    const txParams = this.txParams(),
      activityParams = this.activityParams();
    this.loading.set(true);
    this.failed.set(false);
    try {
      const data = await firstValueFrom(
        forkJoin({
          categories: this.api.get<Category[]>("/categories"),
          accounts: this.api.get<Account[]>("/accounts"),
          goals: this.api.get<Goal[]>("/goals"),
          budgets: this.api.get<Budget[]>("/budgets", this.params()),
          active: this.api.get<Activity | null>("/activities/active"),
          summary: this.api.get<Summary>("/analytics", {
            ...this.params(),
            currency: this.currency(),
          }),
          transactions: this.api.get<Page<Transaction>>(
            "/transactions",
            txParams,
          ),
          activities: this.api.get<Page<Activity>>(
            "/activities",
            activityParams,
          ),
        }),
      );
      if (generation !== this.generation) return;
      this.categories.set(data.categories);
      this.accounts.set(data.accounts);
      this.goals.set(data.goals);
      this.budgets.set(data.budgets);
      this.active.set(data.active);
      this.activeObservedAt.set(performance.now());
      this.summary.set(data.summary);
      if (
        txRequest === this.txRequest &&
        JSON.stringify(txParams) === JSON.stringify(this.txParams())
      )
        this.transactions.set(data.transactions);
      if (
        activityRequest === this.activityRequest &&
        JSON.stringify(activityParams) === JSON.stringify(this.activityParams())
      )
        this.activities.set(data.activities);
    } catch {
      if (generation === this.generation) this.failed.set(true);
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
  async loadTransactions(page = 0) {
    const generation = this.generation,
      request = ++this.txRequest,
      params = this.txParams(page);
    try {
      const data = await firstValueFrom(
        this.api.get<Page<Transaction>>("/transactions", params),
      );
      if (
        generation === this.generation &&
        request === this.txRequest &&
        JSON.stringify(params) === JSON.stringify(this.txParams(page))
      )
        this.transactions.set(data);
    } catch {
      /* Central interceptor displays the failure. */
    }
  }
  async loadActivities(page = 0) {
    const generation = this.generation,
      request = ++this.activityRequest,
      params = this.activityParams(page);
    try {
      const data = await firstValueFrom(
        this.api.get<Page<Activity>>("/activities", params),
      );
      if (
        generation === this.generation &&
        request === this.activityRequest &&
        JSON.stringify(params) === JSON.stringify(this.activityParams(page))
      )
        this.activities.set(data);
    } catch {
      /* Central interceptor displays the failure. */
    }
  }
  async timer(action: string) {
    const active = this.active();
    if (!active) return;
    try {
      await firstValueFrom(
        this.api.post(`/activities/${active.id}/${action}`, {}),
      );
      this.notices.show(
        action === "stop"
          ? "Activity saved. A little time, accounted for."
          : action === "pause"
            ? "Timer paused."
            : "You’re back in focus.",
      );
      await this.refresh();
    } catch {
      /* Central interceptor displays the failure. */
    }
  }
  async remove(resource: string, id: string, label: string) {
    if (!confirm(`Delete “${label}”? This cannot be undone.`)) return;
    try {
      await firstValueFrom(this.api.delete(`/${resource}/${id}`));
      this.notices.show("Record deleted.");
      await this.refresh();
    } catch {
      /* Central interceptor displays the failure. */
    }
  }
  async exportTransactions() {
    await this.api.download(
      "/transactions/csv",
      "lifeos-transactions.csv",
      this.params(),
    );
  }
  async importTransactions(file: File) {
    if (file.size > 2_000_000) {
      this.notices.show("Choose a CSV smaller than 2 MB.", true);
      return;
    }
    if (
      !confirm(
        `Import “${file.name}”? Up to 1,000 rows. Every row must be valid; existing request keys are not duplicated.`,
      )
    )
      return;
    try {
      const response = await firstValueFrom(
        this.api.importCsv(await file.text()),
      );
      this.notices.show(`${response.processed} rows processed.`);
      await this.refresh();
    } catch {
      /* Central interceptor displays the failure. */
    }
  }
}
