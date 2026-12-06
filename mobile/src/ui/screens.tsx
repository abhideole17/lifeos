import React, { useState, useEffect } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { api } from "../core/native";
import { useWorkspace, type Period } from "../core/workspace";
import { duration, money, query, range, ratio } from "../core/format";
import type { Transaction, Goal, Page } from "../core/models";
import { useTheme, base } from "./theme";
import {
  Button,
  Card,
  Empty,
  Field,
  Heading,
  Icon,
  IconButton,
  Label,
  Progress,
  Row,
  Segments,
} from "./components";
import type { Entry, Kind } from "./Editor";
export type Tab = "home" | "time" | "money" | "plan" | "insights" | "profile";
export interface ScreenProps {
  open: (entry: Entry) => void;
  go: (tab: Tab) => void;
  run: (task: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
}
function entry(kind: Kind, record?: object): Entry {
  return { kind, record: record as Record<string, unknown> | undefined };
}
const periodNames = {
  today: "Today",
  week: "Last 7 days",
  month: "This month",
};
export function PeriodSelector() {
  const { period, setPeriod } = useWorkspace();
  return (
    <Segments
      items={[
        { value: "today", label: "Today" },
        { value: "week", label: "7 days" },
        { value: "month", label: "This month" },
      ]}
      value={period}
      onChange={(value) => setPeriod(value as Period)}
    />
  );
}
export function Focus({ open, run, busy }: ScreenProps) {
  const { data } = useWorkspace();
  const t = useTheme();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const handle = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(handle);
  }, []);
  const active = data.active;
  const seconds = active
    ? active.seconds +
      (active.status === "RUNNING"
        ? Math.max(0, (now - data.receivedAt) / 1000)
        : 0)
    : 0;
  return (
    <Card
      style={{
        backgroundColor: t.navy,
        borderColor: t.navy,
        padding: 22,
        gap: 18,
      }}
    >
      <View style={base.between}>
        <Text style={[base.label, { color: "#BDB0DD" }]}>
          {active ? "YOUR CURRENT FOCUS" : "ONE THING AT A TIME"}
        </Text>
        <Icon name={active ? "radio" : "sun"} color="#CDB8FD" />
      </View>
      <Text style={{ fontSize: 19, fontWeight: "600", color: "#FFFFFF" }}>
        {active ? active.description : "Make a little space to focus."}
      </Text>
      {active ? (
        <>
          <Text
            accessibilityLabel="Elapsed timer"
            style={{
              fontSize: 42,
              fontWeight: "300",
              color: "#FFFFFF",
              fontVariant: ["tabular-nums"],
              letterSpacing: 2,
            }}
          >
            {duration(seconds)}
          </Text>
          <View style={base.between}>
            <Text style={{ color: "#C5B9D9", fontSize: 12 }}>
              {active.category} ·{" "}
              {active.status === "PAUSED" ? "Paused" : "In progress"}
            </Text>
            <View style={base.row}>
              <Button
                compact
                title={active.status === "PAUSED" ? "Resume" : "Pause"}
                icon={active.status === "PAUSED" ? "play" : "pause"}
                busy={busy}
                onPress={() =>
                  void run(() =>
                    api.request(
                      `/activities/${active.id}/${active.status === "PAUSED" ? "resume" : "pause"}`,
                      "POST",
                      {},
                    ),
                  )
                }
              />
              <Button
                compact
                secondary
                title="Stop"
                icon="square"
                busy={busy}
                onPress={() =>
                  void run(() =>
                    api.request(`/activities/${active.id}/stop`, "POST", {}),
                  )
                }
              />
            </View>
          </View>
        </>
      ) : (
        <>
          <Text style={{ fontSize: 13, lineHeight: 21, color: "#C5B9D9" }}>
            Give your attention a home. Your timer stays saved, even when you
            close the app.
          </Text>
          <Button
            title="Start a focus session"
            icon="play"
            onPress={() => open(entry("timer"))}
          />
        </>
      )}
    </Card>
  );
}
function TransactionRow({
  item,
  onPress,
}: {
  item: Transaction;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Row
      icon={
        item.type === "INCOME"
          ? "arrow-down-left"
          : item.type === "TRANSFER"
            ? "repeat"
            : "arrow-up-right"
      }
      color={
        item.type === "INCOME"
          ? t.green
          : item.type === "TRANSFER"
            ? t.purple
            : item.color || t.red
      }
      title={item.description}
      subtitle={`${item.category || "Transfer"} · ${item.date}`}
      onPress={onPress}
      right={
        <Text
          style={{
            color: item.type === "INCOME" ? t.green : t.text,
            fontSize: 13,
            fontWeight: "600",
          }}
        >
          {item.type === "INCOME" ? "+" : item.type === "EXPENSE" ? "−" : ""}
          {money(item.amount, item.currency)}
        </Text>
      }
    />
  );
}
function GoalCard({
  goal,
  open,
  compact = false,
}: {
  goal: Goal;
  open: ScreenProps["open"];
  compact?: boolean;
}) {
  const t = useTheme();
  return (
    <Card>
      <View style={base.between}>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={[base.small, { color: t.muted }]}>
            {goal.type.toLowerCase()} · {goal.status.toLowerCase()}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit ${goal.name}`}
            onPress={() => open(entry("goal", goal))}
          >
            <Text style={[base.h2, { color: t.text }]}>{goal.name}</Text>
          </Pressable>
        </View>
        <Icon name={goal.status === "COMPLETED" ? "check-circle" : "target"} />
      </View>
      <Progress value={ratio(goal.progress, goal.target)} />
      <View style={base.between}>
        <Text style={[base.small, { color: t.muted }]}>
          {goal.progress} / {goal.target} {goal.unit}
        </Text>
        <Text style={[base.small, { color: t.purple }]}>
          {Math.round(ratio(goal.progress, goal.target) * 100)}%
        </Text>
      </View>
      {!compact && (
        <View style={base.between}>
          <Text
            style={[base.small, { color: t.muted }]}
          >{`Due ${goal.targetDate}`}</Text>
          <Button
            compact
            secondary
            title="Update progress"
            onPress={() => open(entry("progress", goal))}
          />
        </View>
      )}
    </Card>
  );
}
export function Home(props: ScreenProps) {
  const { user, data, period } = useWorkspace();
  const t = useTheme();
  const s = data.summary;
  return (
    <>
      <Heading
        title={`A little clarity, ${user?.name.split(" ")[0]}.`}
        subtitle="Your life, in perspective."
      />
      <PeriodSelector />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {[
          {
            label: "TOTAL BALANCE",
            value: money(s?.balance, user?.currency),
            icon: "credit-card" as const,
            color: t.purple,
          },
          {
            label: "TIME WELL SPENT",
            value: s ? `${(s.trackedSeconds / 3600).toFixed(1)} hrs` : "—",
            icon: "clock" as const,
            color: t.green,
          },
          {
            label: "MONEY IN",
            value: money(s?.financial.income, user?.currency),
            icon: "arrow-down-left" as const,
            color: t.green,
          },
          {
            label: "MONEY OUT",
            value: money(s?.financial.expenses, user?.currency),
            icon: "arrow-up-right" as const,
            color: t.red,
          },
        ].map((metric) => (
          <Card
            key={metric.label}
            style={{ width: "48%", flexGrow: 1, gap: 12 }}
          >
            <Icon name={metric.icon} size={19} color={metric.color} />
            <Text
              style={{
                color: t.muted,
                fontSize: 9,
                fontWeight: "700",
                letterSpacing: 1,
              }}
            >
              {metric.label}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{
                fontSize: 23,
                fontWeight: "600",
                color: t.text,
                letterSpacing: -0.6,
              }}
            >
              {metric.value}
            </Text>
            <Text style={{ fontSize: 10, color: t.muted }}>
              {metric.label === "TOTAL BALANCE"
                ? "Across matching accounts"
                : periodNames[period]}
            </Text>
          </Card>
        ))}
      </View>
      <Focus {...props} />
      <View style={base.between}>
        <Text style={[base.h2, { color: t.text }]}>
          Small steps. Real progress.
        </Text>
        <IconButton
          name="plus"
          label="Create goal"
          onPress={() => props.open(entry("goal"))}
        />
      </View>
      {data.goals.length ? (
        data.goals
          .filter((g) => g.status === "ACTIVE")
          .slice(0, 2)
          .map((g) => (
            <GoalCard key={g.id} goal={g} open={props.open} compact />
          ))
      ) : (
        <Empty
          icon="target"
          title="Something to work toward"
          body="Give your next ambition a name and a little room to grow."
          action={
            <Button
              compact
              secondary
              title="Create your first goal"
              onPress={() => props.open(entry("goal"))}
            />
          }
        />
      )}
      <View style={base.between}>
        <Text style={[base.h2, { color: t.text }]}>Recent money moments</Text>
        <Pressable accessibilityRole="button" onPress={() => props.go("money")}>
          <Text style={{ color: t.purple, fontSize: 12, fontWeight: "600" }}>
            View all →
          </Text>
        </Pressable>
      </View>
      {data.transactions.items.length ? (
        <Card>
          {data.transactions.items.slice(0, 4).map((item) => (
            <TransactionRow
              key={item.id}
              item={item}
              onPress={() => props.open(entry("transaction", item))}
            />
          ))}
        </Card>
      ) : (
        <Empty
          icon="feather"
          title="A fresh financial start"
          body="Add an account, then record your first income or expense."
          action={
            <Button
              compact
              secondary
              title="Open money"
              onPress={() => props.go("money")}
            />
          }
        />
      )}
    </>
  );
}
export function Time(props: ScreenProps) {
  const { data, more, loading } = useWorkspace();
  const t = useTheme();
  return (
    <>
      <Heading
        title="Make time for what matters."
        subtitle="A clearer picture of your everyday."
      />
      <Focus {...props} />
      <View style={base.row}>
        <View style={base.grow}>
          <Button
            secondary
            title="Log past activity"
            icon="plus"
            onPress={() => props.open(entry("activity"))}
          />
        </View>
        <IconButton
          name="tag"
          label="Add time category"
          onPress={() => props.open(entry("category"))}
        />
      </View>
      <PeriodSelector />
      <View style={base.between}>
        <Text style={[base.h2, { color: t.text }]}>Your timeline</Text>
        <Text style={[base.small, { color: t.muted }]}>
          {data.activities.total} activities
        </Text>
      </View>
      {data.activities.items.length ? (
        <Card>
          {data.activities.items.map((item) => (
            <Row
              key={item.id}
              icon={item.status === "COMPLETED" ? "check" : "clock"}
              title={item.description}
              subtitle={`${item.category} · ${new Date(item.startedAt).toLocaleDateString()} · ${item.status.toLowerCase()}`}
              color={item.color}
              right={
                <Text
                  style={{
                    color: t.text,
                    fontSize: 12,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {duration(item.seconds)}
                </Text>
              }
              onPress={() => {
                if (item.status === "COMPLETED")
                  props.open(entry("activity", item));
                else
                  Alert.alert(
                    "Active session",
                    "Pause, resume or stop this timer using the focus card above.",
                  );
              }}
            />
          ))}
        </Card>
      ) : (
        <Empty
          icon="clock"
          title="Your time story starts here"
          body="Start a timer or log a past activity. Your timeline will take shape as you go."
        />
      )}
      {data.activities.items.length < data.activities.total && (
        <Button
          secondary
          title="Load more activities"
          busy={loading}
          onPress={() => void more("activities")}
        />
      )}
    </>
  );
}
export function Money(props: ScreenProps) {
  const { data, user, period, more, loading } = useWorkspace();
  const t = useTheme();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [results, setResults] = useState<Page<Transaction> | null>(null);
  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      if (!search.trim() && filter === "ALL") {
        setResults(null);
        setSearchError("");
        setSearching(false);
        return;
      }
      setSearching(true);
      api
        .request<Page<Transaction>>(
          "/transactions" +
            query({
              ...range(period, user?.timezone),
              q: search.trim(),
              ...(filter !== "ALL" ? { type: filter } : {}),
              size: 25,
            }),
        )
        .then((page) => {
          if (current) {
            setResults(page);
            setSearchError("");
          }
        })
        .catch((e) => {
          if (current) setSearchError(e.message);
        })
        .finally(() => {
          if (current) setSearching(false);
        });
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [search, filter, period, data.transactions, user?.id, user?.timezone]);
  const list = results || data.transactions;
  async function loadMore() {
    if (!results) return more("transactions");
    setSearching(true);
    try {
      const next = await api.request<Page<Transaction>>(
        "/transactions" +
          query({
            ...range(period, user?.timezone),
            q: search.trim(),
            ...(filter !== "ALL" ? { type: filter } : {}),
            page: results.page + 1,
            size: 25,
          }),
      );
      setResults({ ...next, items: [...results.items, ...next.items] });
    } catch (e) {
      setSearchError(e instanceof Error ? e.message : "Could not load more.");
    } finally {
      setSearching(false);
    }
  }
  return (
    <>
      <Heading
        title="Money, with intention."
        subtitle="Know where it goes. Decide what comes next."
        action={
          <IconButton
            name="plus"
            label="Add account"
            onPress={() => props.open(entry("account"))}
          />
        }
      />
      {data.accounts.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingBottom: 3 }}
        >
          {data.accounts.map((a) => (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              accessibilityLabel={`Edit account ${a.name}`}
              onPress={() => props.open(entry("account", a))}
            >
              <Card
                style={{
                  width: 245,
                  padding: 22,
                  backgroundColor: a.type === "BANK" ? t.navy : t.panel,
                }}
              >
                <View style={base.between}>
                  <Icon
                    name={a.type === "CASH" ? "dollar-sign" : "credit-card"}
                    color={a.type === "BANK" ? "#CDB8FD" : t.purple}
                  />
                  <Text
                    style={{
                      color: a.type === "BANK" ? "#C5B9D9" : t.muted,
                      fontSize: 11,
                    }}
                  >
                    {a.type.replace("_", " ")}
                  </Text>
                </View>
                <Text
                  style={{
                    fontSize: 25,
                    color: a.type === "BANK" ? "#FFFFFF" : t.text,
                    fontWeight: "600",
                    letterSpacing: -0.6,
                  }}
                >
                  {money(a.balance, a.currency)}
                </Text>
                <Text
                  style={{
                    color: a.type === "BANK" ? "#C5B9D9" : t.muted,
                    fontSize: 13,
                  }}
                >
                  {a.name}
                </Text>
              </Card>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Empty
          icon="credit-card"
          title="A home for your money"
          body="Add a bank, cash, savings or credit account with its starting balance."
          action={
            <Button
              title="Add your first account"
              icon="plus"
              onPress={() => props.open(entry("account"))}
            />
          }
        />
      )}
      <Button
        title="Record a transaction"
        icon="plus"
        disabled={!data.accounts.length}
        onPress={() => props.open(entry("transaction"))}
      />
      <PeriodSelector />
      <Field
        label="Search transactions"
        placeholder="Search description or notes…"
        value={search}
        onChangeText={setSearch}
        autoCapitalize="none"
      />
      <Segments
        value={filter}
        onChange={setFilter}
        items={[
          { value: "ALL", label: "All" },
          { value: "INCOME", label: "Income" },
          { value: "EXPENSE", label: "Expenses" },
          { value: "TRANSFER", label: "Transfers" },
        ]}
      />
      <View style={base.between}>
        <Text style={[base.h2, { color: t.text }]}>The little details</Text>
        <Text style={[base.small, { color: t.muted }]}>
          {searching ? "Searching…" : `${list.total} records`}
        </Text>
      </View>
      {searchError && <Text style={{ color: t.red }}>{searchError}</Text>}
      {list.items.length ? (
        <Card>
          {list.items.map((item) => (
            <TransactionRow
              key={item.id}
              item={item}
              onPress={() => props.open(entry("transaction", item))}
            />
          ))}
        </Card>
      ) : (
        <Empty
          icon="inbox"
          title="Nothing here yet"
          body={
            search
              ? "Try a different search or date range."
              : "Record your money moments, one at a time."
          }
        />
      )}
      <Button
        secondary
        compact
        icon="tag"
        title="Add a custom category"
        onPress={() => props.open(entry("category"))}
      />
      {list.items.length < list.total && (
        <Button
          secondary
          title="Load more transactions"
          busy={searching || loading}
          onPress={() => void loadMore()}
        />
      )}
    </>
  );
}
export function Plan(props: ScreenProps) {
  const { data } = useWorkspace();
  const t = useTheme();
  const [section, setSection] = useState("goals");
  return (
    <>
      <Heading
        title="Make space for what’s next."
        subtitle="Thoughtful plans. Meaningful progress."
      />
      <Segments
        value={section}
        onChange={setSection}
        items={[
          { value: "goals", label: "Goals" },
          { value: "budgets", label: "Budgets" },
        ]}
      />
      <Button
        title={section === "goals" ? "Create a goal" : "Set a budget"}
        icon="plus"
        onPress={() =>
          props.open(entry(section === "goals" ? "goal" : "budget"))
        }
      />
      {section === "goals" ? (
        data.goals.length ? (
          data.goals.map((g) => (
            <GoalCard key={g.id} goal={g} open={props.open} />
          ))
        ) : (
          <Empty
            icon="target"
            title="What would you like to grow?"
            body="Build a personal, financial or productivity goal around something that matters to you."
          />
        )
      ) : (
        <>
          <PeriodSelector />
          {data.budgets.length ? (
            data.budgets.map((b) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit budget ${b.name}`}
                key={b.id}
                onPress={() => props.open(entry("budget", b))}
              >
                <Card>
                  <View style={base.between}>
                    <View style={{ gap: 4, flex: 1 }}>
                      <Text style={[base.h2, { color: t.text }]}>{b.name}</Text>
                      <Text style={[base.small, { color: t.muted }]}>
                        {b.category || "All expenses"} · {b.startDate} →{" "}
                        {b.endDate}
                      </Text>
                    </View>
                    <Icon
                      name="pie-chart"
                      color={b.overspent ? t.red : t.purple}
                    />
                  </View>
                  <Progress
                    value={ratio(b.spent, b.amount)}
                    color={
                      b.overspent ? t.red : b.nearLimit ? t.amber : t.purple
                    }
                  />
                  <View style={base.between}>
                    <Text
                      style={{ color: t.text, fontSize: 13, fontWeight: "600" }}
                    >
                      {money(b.spent, b.currency)} spent
                    </Text>
                    <Text style={[base.small, { color: t.muted }]}>
                      of {money(b.amount, b.currency)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      base.small,
                      { color: b.overspent ? t.red : t.green },
                    ]}
                  >
                    {b.overspent
                      ? "Over budget by " +
                        money(b.remaining.replace("-", ""), b.currency)
                      : money(b.remaining, b.currency) + " left to spend"}
                  </Text>
                </Card>
              </Pressable>
            ))
          ) : (
            <Empty
              icon="pie-chart"
              title="A little structure goes a long way"
              body="Set a spending limit for this month or a category, then watch the real numbers."
            />
          )}
        </>
      )}
    </>
  );
}
export function Insights(props: ScreenProps) {
  const { data, user } = useWorkspace();
  const t = useTheme();
  const s = data.summary;
  const maxTime = Math.max(1, ...(s?.dailyTime.map((d) => d.seconds) || []));
  return (
    <>
      <Heading
        title="Patterns worth noticing."
        subtitle="A little reflection. A clearer direction."
      />
      <PeriodSelector />
      {!s ? (
        <Empty
          icon="bar-chart-2"
          title="Your perspective is loading"
          body="Pull down to refresh your account insights."
        />
      ) : (
        <>
          <Card>
            <Label>YOUR FINANCIAL PICTURE · {s.currency}</Label>
            {[
              { name: "Income", value: s.financial.income, color: t.green },
              { name: "Expenses", value: s.financial.expenses, color: t.red },
              { name: "Savings", value: s.financial.savings, color: t.purple },
              { name: "Credit card debt", value: s.debt, color: t.amber },
            ].map((item) => (
              <View key={item.name} style={base.between}>
                <Text style={[base.body, { color: t.muted }]}>{item.name}</Text>
                <Text
                  style={{ fontSize: 18, color: item.color, fontWeight: "600" }}
                >
                  {money(item.value, s.currency)}
                </Text>
              </View>
            ))}
            <Text style={[base.small, { color: t.muted }]}>
              Reports keep currencies separate. Showing {user?.currency}{" "}
              accounts.
            </Text>
          </Card>
          <Card>
            <Label>HOW YOUR DAYS ADD UP</Label>
            <View style={base.between}>
              <Text style={{ fontSize: 30, fontWeight: "600", color: t.text }}>
                {(s.trackedSeconds / 3600).toFixed(1)}{" "}
                <Text style={{ fontSize: 14, color: t.muted }}>
                  hours tracked
                </Text>
              </Text>
              <Icon name="activity" />
            </View>
            <View
              accessibilityLabel="Daily tracked time chart"
              style={{
                height: 95,
                flexDirection: "row",
                alignItems: "flex-end",
                gap: 4,
              }}
            >
              {s.dailyTime.map((d) => (
                <View
                  key={d.day}
                  style={{
                    flex: 1,
                    height: `${Math.max(2, (d.seconds / maxTime) * 100)}%`,
                    backgroundColor: t.purple,
                    borderRadius: 4,
                    opacity: d.seconds ? 0.9 : 0.15,
                  }}
                />
              ))}
            </View>
            <View style={base.between}>
              <Text style={[base.small, { color: t.muted }]}>{s.from}</Text>
              <Text style={[base.small, { color: t.muted }]}>{s.to}</Text>
            </View>
            <Text style={[base.small, { color: t.muted }]}>
              {(s.untrackedSeconds / 3600).toFixed(1)} hours untracked ·{" "}
              {s.timezone}
            </Text>
          </Card>
          <Card>
            <Label>WHERE YOUR TIME GOES</Label>
            {s.timeCategories.length ? (
              s.timeCategories.map((c) => (
                <View key={c.name} style={{ gap: 8 }}>
                  <View style={base.between}>
                    <Text style={[base.body, { color: t.text }]}>{c.name}</Text>
                    <Text style={[base.small, { color: t.muted }]}>
                      {(c.seconds / 3600).toFixed(1)} hrs
                    </Text>
                  </View>
                  <Progress
                    value={ratio(c.seconds, s.trackedSeconds)}
                    color={c.color}
                  />
                </View>
              ))
            ) : (
              <Text style={[base.body, { color: t.muted }]}>
                Log a little time to see your patterns.
              </Text>
            )}
          </Card>
          <Card>
            <Label>WHERE YOUR MONEY GOES</Label>
            {s.spendingCategories.length ? (
              s.spendingCategories.map((c) => (
                <View key={c.name} style={{ gap: 8 }}>
                  <View style={base.between}>
                    <Text style={[base.body, { color: t.text }]}>{c.name}</Text>
                    <Text style={[base.small, { color: t.muted }]}>
                      {money(c.amount, s.currency)}
                    </Text>
                  </View>
                  <Progress
                    value={ratio(c.amount, s.financial.expenses)}
                    color={c.color}
                  />
                </View>
              ))
            ) : (
              <Text style={[base.body, { color: t.muted }]}>
                Your spending categories will appear here.
              </Text>
            )}
          </Card>
          {s.timePlans.length > 0 && (
            <Card>
              <Label>PLANNED & ACTUAL TIME</Label>
              {s.timePlans.map((p) => (
                <View key={p.id} style={{ gap: 8 }}>
                  <Text style={[base.body, { color: t.text }]}>{p.name}</Text>
                  <Progress value={ratio(p.actualSeconds, p.plannedSeconds)} />
                  <Text style={[base.small, { color: t.muted }]}>
                    {(p.actualSeconds / 3600).toFixed(1)} /{" "}
                    {(Number(p.plannedSeconds) / 3600).toFixed(1)} hours
                  </Text>
                </View>
              ))}
            </Card>
          )}
          {s.recurringExpenses.length > 0 && (
            <Card>
              <Label>RECURRING PATTERNS</Label>
              {s.recurringExpenses.map((r, index) => (
                <Row
                  key={index}
                  icon="repeat"
                  title={r.description}
                  subtitle={`${r.occurrences} occurrences`}
                  right={
                    <Text style={{ color: t.text, fontSize: 12 }}>
                      {money(r.amount, s.currency)}
                    </Text>
                  }
                />
              ))}
            </Card>
          )}
        </>
      )}
    </>
  );
}
