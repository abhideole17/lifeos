import { Injectable, inject, signal, computed, effect } from "@angular/core";
import { FormControl, FormGroup, Validators } from "@angular/forms";
import { firstValueFrom, Subscription } from "rxjs";
import { Store, dateInZone } from "./store";
import { RecordData } from "./models";
export type EditorKind =
  | "transaction"
  | "account"
  | "activity"
  | "start"
  | "budget"
  | "goal"
  | "progress"
  | "category";
interface Option {
  value: string;
  label: string;
}
export interface Field {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: Option[];
  min?: string;
  max?: number;
  help?: string;
}
interface EditorState {
  kind: EditorKind;
  id?: string;
  title: string;
  subtitle: string;
}
const option = (value: string, label?: string): Option => ({
  value,
  label:
    label ||
    value
      .replaceAll("_", " ")
      .toLowerCase()
      .replace(/^./, (c) => c.toUpperCase()),
});
@Injectable({ providedIn: "root" })
export class Editor {
  private store = inject(Store);
  state = signal<EditorState | null>(null);
  saving = signal(false);
  form = new FormGroup<Record<string, FormControl<string>>>({});
  fields = signal<Field[]>([]);
  history = signal<RecordData[]>([]);
  private subscription?: Subscription;
  private initial: RecordData = {};
  visibleFields = computed(() => this.fields());
  constructor() {
    effect(() => {
      if (!this.store.auth.user()) {
        this.subscription?.unsubscribe();
        this.state.set(null);
        this.history.set([]);
        this.form.reset();
        this.saving.set(false);
      }
    });
  }
  open(kind: EditorKind, record?: unknown) {
    this.subscription?.unsubscribe();
    const r = (record || {}) as RecordData;
    this.history.set([]);
    const today = dateInZone(
      new Date(),
      this.store.auth.user()?.timezone || "Asia/Kolkata",
    );
    const from = today.slice(0, 8) + "01";
    const dt = new Date(today + "T12:00:00");
    const end = new Date(dt.getFullYear(), dt.getMonth() + 1, 0);
    const endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
    const categories = (type: string) =>
      this.store
        .categories()
        .filter((c) => c.kind === type)
        .map((c) => option(c.id, c.name));
    const goalOptions = [
      option("", "No linked goal"),
      ...this.store
        .goals()
        .filter((g) => g.status === "ACTIVE")
        .map((g) => option(g.id, g.name)),
    ];
    const accountOptions = this.store
      .accounts()
      .map((a) => option(a.id, `${a.name} · ${a.currency}`));
    const title: Record<EditorKind, string> = {
      transaction: "Add a transaction",
      account: "Create an account",
      activity: "Log your time",
      start: "Start a little focus",
      budget: "Give your money a plan",
      goal: "Make room for a goal",
      progress: "A step forward",
      category: "Create a category",
    };
    let defaults: Record<string, string> = {};
    let fields: Field[] = [];
    if (kind === "transaction") {
      if (!accountOptions.length) {
        this.store.notices.show(
          "Create your first account to start recording transactions.",
        );
        this.open("account");
        return;
      }
      fields = [
        {
          key: "type",
          label: "Transaction type",
          type: "select",
          required: true,
          options: ["EXPENSE", "INCOME", "TRANSFER"].map((x) => option(x)),
        },
        {
          key: "description",
          label: "What was it for?",
          required: true,
          max: 160,
        },
        {
          key: "amount",
          label: "Amount",
          type: "number",
          required: true,
          min: "0.01",
        },
        {
          key: "accountId",
          label: "Account",
          type: "select",
          required: true,
          options: accountOptions,
        },
        {
          key: "destinationId",
          label: "Destination account",
          type: "select",
          options: accountOptions,
        },
        {
          key: "categoryId",
          label: "Category",
          type: "select",
          options: categories("EXPENSE"),
        },
        { key: "date", label: "Date", type: "date", required: true },
        {
          key: "paymentMethod",
          label: "Payment method",
          type: "select",
          required: true,
          options: ["UPI", "CARD", "CASH", "BANK_TRANSFER", "OTHER"].map((x) =>
            option(x),
          ),
        },
        {
          key: "goalId",
          label: "Linked goal",
          type: "select",
          options: goalOptions,
        },
        { key: "notes", label: "Notes", type: "textarea", max: 2000 },
      ];
      defaults = {
        type: "EXPENSE",
        accountId: accountOptions[0].value,
        categoryId: categories("EXPENSE")[0]?.value || "",
        date: today,
        paymentMethod: "UPI",
        requestKey: crypto.randomUUID(),
      };
    }
    if (kind === "account") {
      fields = [
        { key: "name", label: "Account name", required: true, max: 80 },
        {
          key: "type",
          label: "Account type",
          type: "select",
          required: true,
          options: ["BANK", "CASH", "SAVINGS", "CREDIT_CARD", "INVESTMENT"].map(
            (x) => option(x),
          ),
        },
        {
          key: "currency",
          label: "Currency code",
          required: true,
          max: 3,
          help: "ISO code, for example INR, USD or EUR.",
        },
        {
          key: "openingBalance",
          label: "Opening balance",
          type: "number",
          required: true,
          help: "Use a negative balance for existing credit card debt.",
        },
      ];
      defaults = {
        type: "BANK",
        currency: this.store.currency(),
        openingBalance: "0",
      };
    }
    if (kind === "start" || kind === "activity") {
      fields = [
        {
          key: "description",
          label: "What are you working on?",
          required: true,
          max: 160,
        },
        {
          key: "categoryId",
          label: "Category",
          type: "select",
          required: true,
          options: categories("TIME"),
        },
        ...(kind === "activity"
          ? [
              {
                key: "startedAt",
                label: "Start time",
                type: "datetime-local",
                required: true,
                help: "Times use this device’s timezone.",
              },
              {
                key: "endedAt",
                label: "End time",
                type: "datetime-local",
                required: true,
              },
            ]
          : []),
        {
          key: "goalId",
          label: "Linked goal",
          type: "select",
          options: goalOptions,
        },
        { key: "notes", label: "Notes", type: "textarea", max: 2000 },
      ];
      defaults = {
        categoryId:
          categories("TIME").find((c) => c.label === "Work")?.value ||
          categories("TIME")[0]?.value ||
          "",
      };
    }
    if (kind === "budget") {
      fields = [
        { key: "name", label: "Budget name", required: true, max: 100 },
        {
          key: "amount",
          label: "Planned amount",
          type: "number",
          required: true,
          min: "0.01",
        },
        { key: "currency", label: "Currency code", required: true, max: 3 },
        {
          key: "categoryId",
          label: "Expense category",
          type: "select",
          options: [option("", "All expenses"), ...categories("EXPENSE")],
        },
        { key: "startDate", label: "Start date", type: "date", required: true },
        { key: "endDate", label: "End date", type: "date", required: true },
      ];
      defaults = { currency: this.store.currency(), startDate: from, endDate };
    }
    if (kind === "goal") {
      fields = [
        {
          key: "name",
          label: "What would you like to achieve?",
          required: true,
          max: 120,
        },
        {
          key: "type",
          label: "Goal type",
          type: "select",
          required: true,
          options: ["PERSONAL", "FINANCIAL", "PRODUCTIVITY"].map((x) =>
            option(x),
          ),
        },
        {
          key: "target",
          label: "Target value",
          type: "number",
          required: true,
          min: "0.01",
        },
        {
          key: "unit",
          label: "Unit",
          required: true,
          max: 30,
          help: "For example: INR, hours, books or sessions.",
        },
        { key: "startDate", label: "Start date", type: "date", required: true },
        {
          key: "targetDate",
          label: "Target date",
          type: "date",
          required: true,
        },
        {
          key: "status",
          label: "Status",
          type: "select",
          required: true,
          options: ["ACTIVE", "COMPLETED", "ARCHIVED"].map((x) => option(x)),
        },
        {
          key: "description",
          label: "A little more detail",
          type: "textarea",
          max: 2000,
        },
      ];
      defaults = {
        type: "PERSONAL",
        startDate: today,
        targetDate: endDate,
        status: "ACTIVE",
        unit: "hours",
      };
    }
    if (kind === "progress") {
      fields = [
        {
          key: "value",
          label: `Current total progress (${String(r["unit"] || "units")})`,
          type: "number",
          required: true,
          min: "0",
        },
        {
          key: "note",
          label: "A note on your progress",
          type: "textarea",
          max: 500,
        },
      ];
      defaults = { value: String(r["progress"] || 0) };
      void this.loadHistory(String(r["id"]));
    }
    if (kind === "category") {
      fields = [
        { key: "name", label: "Category name", required: true, max: 60 },
        {
          key: "kind",
          label: "Use for",
          type: "select",
          required: true,
          options: ["TIME", "EXPENSE", "INCOME"].map((x) => option(x)),
        },
        { key: "color", label: "Color", type: "color", required: true },
      ];
      defaults = { kind: "TIME", color: "#6c5ce7" };
    }
    const controls: Record<string, FormControl<string>> = {};
    for (const field of fields) {
      let value = String(r[field.key] ?? defaults[field.key] ?? "");
      if (field.type === "datetime-local" && value) {
        const local = new Date(value);
        local.setMinutes(local.getMinutes() - local.getTimezoneOffset());
        value = local.toISOString().slice(0, 16);
      }
      const validators = [];
      if (field.required) validators.push(Validators.required);
      if (field.max) validators.push(Validators.maxLength(field.max));
      if (field.type === "number") {
        validators.push(Validators.pattern(/^-?\d+(\.\d{1,2})?$/));
        if (field.min) validators.push(Validators.min(Number(field.min)));
      }
      controls[field.key] = new FormControl(value, {
        nonNullable: true,
        validators,
      });
    }
    if (kind === "transaction")
      controls["requestKey"] = new FormControl(
        String(r["requestKey"] || defaults["requestKey"]),
        { nonNullable: true },
      );
    this.form = new FormGroup(controls);
    this.initial = this.form.getRawValue();
    this.fields.set(fields);
    this.state.set({
      kind,
      id: r["id"] ? String(r["id"]) : undefined,
      title: r["id"] && kind !== "progress" ? "Edit " + kind : title[kind],
      subtitle:
        kind === "progress"
          ? "Progress is a total, so you can also make corrections."
          : "Small details. A clearer picture.",
    });
    if (kind === "transaction") {
      const update = (type: string) => {
        const transfer = type === "TRANSFER";
        const c = this.form.controls["categoryId"];
        const d = this.form.controls["destinationId"];
        this.fields.update((fs) =>
          fs.map((f) =>
            f.key === "categoryId"
              ? { ...f, required: !transfer, options: categories(type) }
              : f.key === "destinationId"
                ? { ...f, required: transfer }
                : f,
          ),
        );
        c.setValidators(transfer ? [] : [Validators.required]);
        d.setValidators(transfer ? [Validators.required] : []);
        c.updateValueAndValidity();
        d.updateValueAndValidity();
        if (!transfer && !categories(type).some((x) => x.value === c.value))
          c.setValue(categories(type)[0]?.value || "");
      };
      update(this.form.controls["type"].value);
      this.subscription =
        this.form.controls["type"].valueChanges.subscribe(update);
    }
  }
  show(field: Field) {
    if (this.state()?.kind !== "transaction") return true;
    const transfer = this.form.controls["type"].value === "TRANSFER";
    return field.key === "destinationId"
      ? transfer
      : field.key === "categoryId"
        ? !transfer
        : true;
  }
  close() {
    if (this.saving()) return;
    this.state.set(null);
    this.subscription?.unsubscribe();
  }
  async submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const state = this.state();
    if (!state) return;
    const body: RecordData = { ...this.form.getRawValue() };
    for (const key of ["goalId", "categoryId", "destinationId"])
      if (key in body && body[key] === "") body[key] = null;
    if (state.kind === "transaction") {
      if (body["type"] === "TRANSFER") body["categoryId"] = null;
      else body["destinationId"] = null;
    }
    if (state.kind === "activity") {
      if (
        state.id &&
        body["startedAt"] === this.initial["startedAt"] &&
        body["endedAt"] === this.initial["endedAt"]
      ) {
        body["startedAt"] = null;
        body["endedAt"] = null;
      } else {
        const start = new Date(String(body["startedAt"]));
        const end = new Date(String(body["endedAt"]));
        if (!(end > start) || end > new Date()) {
          this.store.notices.show(
            "Choose a past interval with an end after its start.",
            true,
          );
          return;
        }
        if (
          state.id &&
          !confirm(
            "Replace the original timer intervals with this single interval? Any pause gaps inside it will count as tracked time.",
          )
        )
          return;
        body["startedAt"] = start.toISOString();
        body["endedAt"] = end.toISOString();
      }
    }
    const resource: Record<EditorKind, string> = {
      transaction: "transactions",
      account: "accounts",
      activity: "activities",
      start: "activities/start",
      budget: "budgets",
      goal: "goals",
      progress: `goals/${state.id}/progress`,
      category: "categories",
    };
    this.saving.set(true);
    try {
      const path = "/" + resource[state.kind];
      const response =
        state.id && state.kind !== "progress"
          ? this.store.api.put(path + "/" + state.id, body)
          : this.store.api.post(path, body);
      await firstValueFrom(response);
      this.saving.set(false);
      this.close();
      this.store.notices.show(
        state.kind === "start"
          ? "Timer started. You’ve got this."
          : "Saved. One step towards a clearer life.",
      );
      await this.store.refresh();
    } catch {
      this.saving.set(false);
    }
  }
  private async loadHistory(id: string) {
    try {
      this.history.set(
        await firstValueFrom(
          this.store.api.get<RecordData[]>(`/goals/${id}/history`),
        ),
      );
    } catch {
      /* Central interceptor displays the failure. */
    }
  }
}
