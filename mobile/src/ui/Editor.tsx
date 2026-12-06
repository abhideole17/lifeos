import React, { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Crypto from "expo-crypto";
import { api } from "../core/native";
import { useWorkspace } from "../core/workspace";
import { dateInput, day, decimal } from "../core/format";
import { useTheme, base } from "./theme";
import { Button, Field, IconButton, Select, type Option } from "./components";
import { DateField } from "./DateField";

export type Kind =
  | "account"
  | "transaction"
  | "timer"
  | "activity"
  | "budget"
  | "goal"
  | "progress"
  | "category"
  | "profile";
export interface Entry {
  kind: Kind;
  record?: Record<string, unknown>;
}
interface FormField {
  key: string;
  label: string;
  type?: "select" | "amount" | "date" | "datetime" | "multiline";
  options?: Option[];
  optional?: boolean;
}
const options = (...values: string[]): Option[] =>
  values.map((value) => ({
    value,
    label: value
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/^./, (c) => c.toUpperCase()),
  }));
export function Editor({
  entry,
  onClose,
  onSaved,
}: {
  entry: Entry;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user, data, setUser, refresh } = useWorkspace();
  const t = useTheme();
  const record = entry.record;
  const kind = entry.kind;
  const editing = Boolean(record?.id);
  const today = day(new Date(), user?.timezone);
  const goalOptions = [
    { label: "No linked goal", value: "" },
    ...data.goals.map((g) => ({ value: g.id, label: g.name })),
  ];
  const accountOptions = data.accounts.map((a) => ({
    value: a.id,
    label: `${a.name} · ${a.currency}`,
  }));
  const categoryOptions = (match: string, optional = false) => [
    ...(optional ? [{ value: "", label: "All categories" }] : []),
    ...data.categories
      .filter((c) => c.kind === match)
      .map((c) => ({ value: c.id, label: c.name })),
  ];
  const [values, setValues] = useState(() => {
    const defaults: Record<Kind, Record<string, string>> = {
      account: {
        name: "",
        type: "BANK",
        currency: user?.currency || "INR",
        openingBalance: "0.00",
      },
      transaction: {
        type: "EXPENSE",
        description: "",
        amount: "",
        accountId: data.accounts[0]?.id || "",
        destinationId: "",
        categoryId: data.categories.find((c) => c.kind === "EXPENSE")?.id || "",
        goalId: "",
        notes: "",
        paymentMethod: "UPI",
        date: today,
        requestKey: Crypto.randomUUID(),
      },
      timer: {
        description: "",
        categoryId: data.categories.find((c) => c.kind === "TIME")?.id || "",
        goalId: "",
        notes: "",
      },
      activity: {
        description: "",
        categoryId: data.categories.find((c) => c.kind === "TIME")?.id || "",
        goalId: "",
        notes: "",
        startedAt: new Date(Date.now() - 3600000).toISOString(),
        endedAt: new Date().toISOString(),
      },
      budget: {
        name: "",
        categoryId: "",
        amount: "",
        currency: user?.currency || "INR",
        startDate: today.slice(0, 8) + "01",
        endDate: new Date(
          Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0),
        )
          .toISOString()
          .slice(0, 10),
      },
      goal: {
        name: "",
        description: "",
        type: "FINANCIAL",
        target: "",
        unit: user?.currency || "INR",
        startDate: today,
        targetDate: new Date(Date.now() + 30 * 86400000)
          .toISOString()
          .slice(0, 10),
        status: "ACTIVE",
      },
      progress: { value: String(record?.progress || "0"), note: "" },
      category: { name: "", kind: "TIME", color: "#7961D9" },
      profile: {
        name: user?.name || "",
        timezone: user?.timezone || "Asia/Kolkata",
        currency: user?.currency || "INR",
        theme: user?.theme || "system",
      },
    };
    const result = { ...defaults[kind] };
    if (kind !== "progress" && record)
      for (const key of Object.keys(result))
        if (record[key] != null) result[key] = String(record[key]);
    return result;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<
    { id: string; value: string; note: string; recorded_at: string }[]
  >([]);
  useEffect(() => {
    let current = true;
    if (kind === "progress")
      void api
        .request<typeof history>(`/goals/${record?.id}/history`)
        .then((items) => {
          if (current) setHistory(items);
        })
        .catch(() => {});
    return () => {
      current = false;
    };
  }, [kind, record?.id]);
  const change = (key: string, value: string) =>
    setValues((previous) => {
      const next = { ...previous, [key]: value };
      if (kind === "transaction" && key === "type") {
        next.categoryId =
          data.categories.find((c) => c.kind === value)?.id || "";
        next.destinationId = "";
      }
      return next;
    });
  const fields: Record<Kind, FormField[]> = {
    account: [
      { key: "name", label: "Account name" },
      {
        key: "type",
        label: "Account type",
        type: "select",
        options: options(
          "BANK",
          "CASH",
          "SAVINGS",
          "CREDIT_CARD",
          "INVESTMENT",
        ),
      },
      { key: "currency", label: "Currency (ISO code)" },
      { key: "openingBalance", label: "Opening balance", type: "amount" },
    ],
    transaction: [
      {
        key: "type",
        label: "Transaction type",
        type: "select",
        options: options("EXPENSE", "INCOME", "TRANSFER"),
      },
      { key: "description", label: "Description" },
      { key: "amount", label: "Amount", type: "amount" },
      {
        key: "accountId",
        label: "From account",
        type: "select",
        options: accountOptions,
      },
      ...(values.type === "TRANSFER"
        ? [
            {
              key: "destinationId",
              label: "To account",
              type: "select" as const,
              options: accountOptions.filter(
                (a) => a.value !== values.accountId,
              ),
            },
          ]
        : [
            {
              key: "categoryId",
              label: "Category",
              type: "select" as const,
              options: categoryOptions(values.type),
            },
          ]),
      { key: "date", label: "Date", type: "date" },
      {
        key: "paymentMethod",
        label: "Payment method",
        type: "select",
        options: options("UPI", "CASH", "CARD", "BANK_TRANSFER", "OTHER"),
      },
      {
        key: "goalId",
        label: "Linked goal",
        type: "select",
        options: goalOptions,
        optional: true,
      },
      { key: "notes", label: "Notes", type: "multiline", optional: true },
    ],
    timer: [
      { key: "description", label: "What are you working on?" },
      {
        key: "categoryId",
        label: "Category",
        type: "select",
        options: categoryOptions("TIME"),
      },
      {
        key: "goalId",
        label: "Linked goal",
        type: "select",
        options: goalOptions,
        optional: true,
      },
      { key: "notes", label: "Notes", type: "multiline", optional: true },
    ],
    activity: [
      { key: "description", label: "Activity description" },
      {
        key: "categoryId",
        label: "Category",
        type: "select",
        options: categoryOptions("TIME"),
      },
      { key: "startedAt", label: "Started at", type: "datetime" },
      { key: "endedAt", label: "Ended at", type: "datetime" },
      {
        key: "goalId",
        label: "Linked goal",
        type: "select",
        options: goalOptions,
        optional: true,
      },
      { key: "notes", label: "Notes", type: "multiline", optional: true },
    ],
    budget: [
      { key: "name", label: "Budget name" },
      {
        key: "categoryId",
        label: "Expense category",
        type: "select",
        options: categoryOptions("EXPENSE", true),
        optional: true,
      },
      { key: "amount", label: "Limit", type: "amount" },
      { key: "currency", label: "Currency (ISO code)" },
      { key: "startDate", label: "Start date", type: "date" },
      { key: "endDate", label: "End date", type: "date" },
    ],
    goal: [
      { key: "name", label: "Goal name" },
      {
        key: "type",
        label: "Goal type",
        type: "select",
        options: options("FINANCIAL", "PERSONAL", "PRODUCTIVITY"),
      },
      { key: "target", label: "Target", type: "amount" },
      { key: "unit", label: "Unit (e.g. INR, hours, sessions)" },
      { key: "startDate", label: "Start date", type: "date" },
      { key: "targetDate", label: "Target date", type: "date" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: options("ACTIVE", "COMPLETED", "ARCHIVED"),
      },
      {
        key: "description",
        label: "Description",
        type: "multiline",
        optional: true,
      },
    ],
    progress: [
      { key: "value", label: "New total progress", type: "amount" },
      {
        key: "note",
        label: "Progress note",
        type: "multiline",
        optional: true,
      },
    ],
    category: [
      { key: "name", label: "Category name" },
      {
        key: "kind",
        label: "Category kind",
        type: "select",
        options: options("TIME", "EXPENSE", "INCOME"),
      },
      {
        key: "color",
        label: "Color",
        type: "select",
        options: [
          { label: "Lavender", value: "#7961D9" },
          { label: "Mint", value: "#268B6D" },
          { label: "Rose", value: "#CA566A" },
          { label: "Amber", value: "#C68E38" },
          { label: "Blue", value: "#527EB9" },
        ],
      },
    ],
    profile: [
      { key: "name", label: "Your name" },
      { key: "timezone", label: "Timezone (IANA name)" },
      { key: "currency", label: "Default currency (ISO code)" },
      {
        key: "theme",
        label: "Appearance",
        type: "select",
        options: options("system", "light", "dark"),
      },
    ],
  };
  const titles: Record<Kind, string> = {
    account: editing ? "Edit account" : "New account",
    transaction: editing ? "Edit transaction" : "Add transaction",
    timer: "Start a focus session",
    activity: editing ? "Correct activity" : "Log an activity",
    budget: editing ? "Edit budget" : "Create a budget",
    goal: editing ? "Edit goal" : "Make space for a goal",
    progress: "Record your progress",
    category: "New category",
    profile: "Your preferences",
  };
  async function save() {
    if (busy) return;
    setError("");
    try {
      const payload: Record<string, unknown> = { ...values };
      for (const field of fields[kind]) {
        if (!field.optional && !values[field.key]?.trim())
          throw new Error(`${field.label} is required.`);
        if (field.type === "date")
          payload[field.key] = dateInput(values[field.key]);
        if (field.type === "amount")
          payload[field.key] = decimal(
            values[field.key],
            !["openingBalance", "value"].includes(field.key),
          );
      }
      if ("currency" in payload)
        payload.currency = String(payload.currency).trim().toUpperCase();
      if ("timezone" in payload)
        new Intl.DateTimeFormat("en", {
          timeZone: String(payload.timezone),
        }).format();
      for (const key of ["goalId", "categoryId", "destinationId"])
        if (key in payload && payload[key] === "") payload[key] = null;
      if (kind === "transaction") {
        if (values.type === "TRANSFER") payload.categoryId = null;
        else payload.destinationId = null;
        if (values.accountId === values.destinationId)
          throw new Error("Choose a different destination account.");
      }
      if (kind === "activity")
        for (const key of ["startedAt", "endedAt"]) {
          const date = new Date(values[key]);
          if (Number.isNaN(date.getTime()))
            throw new Error("Use a valid ISO date and time.");
          payload[key] = date.toISOString();
        }
      if (kind === "progress" && String(payload.value).startsWith("-"))
        throw new Error("Progress cannot be negative.");
      const paths: Record<Kind, string> = {
        account: "/accounts",
        transaction: "/transactions",
        timer: "/activities/start",
        activity: "/activities",
        budget: "/budgets",
        goal: "/goals",
        progress: `/goals/${record?.id}/progress`,
        category: "/categories",
        profile: "/profile",
      };
      const path =
        paths[kind] +
        (editing && !["progress", "profile"].includes(kind)
          ? `/${record?.id}`
          : "");
      setBusy(true);
      const result = await api.request(
        path,
        kind === "profile" || (editing && kind !== "progress") ? "PUT" : "POST",
        payload,
      );
      if (kind === "profile") setUser(result as typeof user & {});
      onSaved();
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  function confirmClose() {
    if (!busy) onClose();
  }
  function remove() {
    const paths: Partial<Record<Kind, string>> = {
      account: "/accounts",
      transaction: "/transactions",
      activity: "/activities",
      budget: "/budgets",
      goal: "/goals",
    };
    const path = paths[kind];
    if (!path || !editing || busy) return;
    Alert.alert(
      `Delete this ${kind}?`,
      kind === "transaction"
        ? "Its ledger entries will be reversed from your account balance. This cannot be undone."
        : "This permanently removes this record. Linked records may prevent deletion.",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            void (async () => {
              setBusy(true);
              setError("");
              try {
                await api.request(`${path}/${record?.id}`, "DELETE");
                onSaved();
                await refresh();
              } catch (e) {
                setError(e instanceof Error ? e.message : "Could not delete.");
              } finally {
                setBusy(false);
              }
            })(),
        },
      ],
    );
  }
  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={confirmClose}
      presentationStyle="pageSheet"
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <View
            style={[
              base.between,
              { padding: 20, borderBottomWidth: 1, borderColor: t.line },
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[base.label, { color: t.muted }]}>
                A LITTLE MORE INTENTION
              </Text>
              <Text style={[base.h2, { color: t.text }]}>{titles[kind]}</Text>
            </View>
            <IconButton name="x" label="Close form" onPress={confirmClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 22, gap: 19, paddingBottom: 40 }}
          >
            {kind === "progress" && (
              <Text style={[base.body, { color: t.muted }]}>
                {String(record?.name)} · Record the total achieved, rather than
                an increment.
              </Text>
            )}
            {fields[kind].map((field) =>
              field.type === "select" ? (
                <Select
                  key={field.key}
                  label={field.label}
                  value={values[field.key]}
                  options={field.options || []}
                  onChange={(value) => change(field.key, value)}
                />
              ) : field.type === "date" || field.type === "datetime" ? (
                <DateField
                  key={field.key}
                  label={field.label}
                  value={values[field.key]}
                  time={field.type === "datetime"}
                  onChange={(value) => change(field.key, value)}
                />
              ) : (
                <Field
                  key={field.key}
                  label={field.label}
                  value={values[field.key]}
                  onChangeText={(value) => change(field.key, value)}
                  keyboardType={
                    field.type === "amount"
                      ? field.key === "openingBalance"
                        ? "numeric"
                        : "decimal-pad"
                      : "default"
                  }
                  autoCapitalize="sentences"
                  multiline={field.type === "multiline"}
                  maxLength={
                    field.type === "multiline"
                      ? 2000
                      : field.key === "name"
                        ? 80
                        : 254
                  }
                />
              ),
            )}
            {error && (
              <Text
                accessibilityRole="alert"
                style={{ color: t.red, fontSize: 13, lineHeight: 20 }}
              >
                {error}
              </Text>
            )}
            <Button
              title={kind === "timer" ? "Start timer" : "Save changes"}
              icon={kind === "timer" ? "play" : "check"}
              busy={busy}
              onPress={() => void save()}
            />
            {editing &&
              ["account", "transaction", "activity", "budget", "goal"].includes(
                kind,
              ) && (
                <Button
                  danger
                  title={"Delete " + kind}
                  disabled={busy}
                  onPress={remove}
                />
              )}
            <Text style={[base.small, { color: t.muted, textAlign: "center" }]}>
              Saved securely to your LIFEOS account.
            </Text>
            {kind === "progress" && history.length > 0 && (
              <View style={{ gap: 10 }}>
                <Text style={[base.label, { color: t.muted }]}>
                  RECENT PROGRESS
                </Text>
                {history.map((item) => (
                  <View
                    key={item.id}
                    style={{
                      gap: 4,
                      paddingVertical: 8,
                      borderBottomWidth: 1,
                      borderColor: t.line,
                    }}
                  >
                    <Text style={{ color: t.text, fontWeight: "600" }}>
                      {item.value} {String(record?.unit || "")}
                    </Text>
                    <Text style={[base.small, { color: t.muted }]}>
                      {new Date(item.recorded_at).toLocaleDateString()} ·{" "}
                      {item.note}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
