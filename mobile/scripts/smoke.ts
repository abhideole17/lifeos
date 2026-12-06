// Creates and removes only its own disposable test user. Never use an existing personal account.
import assert from "node:assert/strict";
import { LifeosApi } from "../src/core/api.ts";
import type {
  User,
  Account,
  Category,
  Goal,
  Activity,
  Summary,
} from "../src/core/models.ts";
const origin = process.env.BASE_URL || "https://lifeos-kya9.onrender.com";
let saved: string | null = null;
const storage = {
  read: async () => saved,
  write: async (value: string) => {
    saved = value;
  },
  clear: async () => {
    saved = null;
  },
};
let api = new LifeosApi(origin, fetch, storage);
const password = crypto.randomUUID() + crypto.randomUUID();
const email = `android-smoke-${crypto.randomUUID()}@lifeos.test`;
const user = await api.request<User>("/auth/register", "POST", {
  name: "Android verification",
  email,
  password,
});
try {
  const account = await api.request<Account>("/accounts", "POST", {
    name: "Android test account",
    type: "BANK",
    currency: "INR",
    openingBalance: "100.00",
  });
  const categories = await api.request<Category[]>("/categories");
  const date = new Date().toISOString().slice(0, 10);
  await api.request("/transactions", "POST", {
    type: "EXPENSE",
    amount: "0.10",
    accountId: account.id,
    categoryId: categories.find((c) => c.kind === "EXPENSE")!.id,
    description: "Android test expense",
    notes: "",
    paymentMethod: "UPI",
    date,
    requestKey: crypto.randomUUID(),
  });
  const report = await api.request<Summary>(
    `/analytics?from=${date}&to=${date}&currency=INR`,
  );
  assert.equal(report.balance, "99.90");
  assert.equal(report.financial.expenses, "0.10");
  const goal = await api.request<Goal>("/goals", "POST", {
    name: "Android test goal",
    type: "FINANCIAL",
    target: "500",
    unit: "INR",
    startDate: date,
    targetDate: date,
    status: "ACTIVE",
    description: "",
  });
  const progress = await api.request<Goal>(
    `/goals/${goal.id}/progress`,
    "POST",
    { value: "25.50", note: "Android verification" },
  );
  assert.equal(progress.progress, "25.50");
  await api.request("/budgets", "POST", {
    name: "Android test budget",
    amount: "50",
    currency: "INR",
    startDate: date,
    endDate: date,
  });
  const timer = await api.request<Activity>("/activities/start", "POST", {
    description: "Android test focus",
    categoryId: categories.find((c) => c.kind === "TIME")!.id,
  });
  await api.request(`/activities/${timer.id}/pause`, "POST", {});
  // A new client restores exactly the persisted session, as a restarted Android app would.
  api = new LifeosApi(origin, fetch, storage);
  assert.equal((await api.request<User>("/auth/me")).id, user.id);
  const restored = await api.request<Activity>("/activities/active");
  assert.equal(restored.id, timer.id);
  assert.equal(restored.status, "PAUSED");
  await api.request(`/activities/${timer.id}/resume`, "POST", {});
  await api.request(`/activities/${timer.id}/stop`, "POST", {});
  assert.ok(await api.request("/profile/export"));
  await api.request("/auth/logout", "POST", {});
  await api.clear();
  assert.equal(await api.hasSession(), false);
  const signedIn = await api.request<User>("/auth/login", "POST", {
    email,
    password,
  });
  assert.equal(signedIn.id, user.id);
  console.log(
    "Mobile API smoke passed: auth/CSRF, exact accounting, reports, goals/progress, budgets, timer lifecycle, persisted session, export, logout/login.",
  );
} finally {
  await api.request("/profile", "DELETE", { password });
  await api.clear();
  console.log("Own disposable mobile verification account removed.");
}
