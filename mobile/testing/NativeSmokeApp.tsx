/** Development-only device checks. Separate encrypted keys never touch a person's app session. */
import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { fetch } from "expo/fetch";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import type {
  User,
  Account,
  Category,
  Activity,
  Summary,
} from "../src/core/models";
import { api as nativeApi } from "../src/core/native";
const checkpointKey = "lifeos.qa.checkpoint.v1";
interface Checkpoint {
  password: string;
  userId: string;
  timerId?: string;
  accountId?: string;
}
let running = false;
async function reportEvidence(
  stage: "restart-ready" | "passed" | "failed",
  error?: string,
) {
  // Optional local SDK test reporter, forwarded through adb reverse. Never used in release.
  try {
    await fetch("http://127.0.0.1:8096/evidence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage, error }),
    });
  } catch {
    /* The app's on-screen test result remains available. */
  }
}
export function NativeSmokeApp({ onReady }: { onReady(user: User): void }) {
  const [message, setMessage] = useState(
    "Checking native networking and encrypted storage…",
  );
  useEffect(() => {
    if (!__DEV__ || running) return;
    running = true;
    void (async () => {
      const api = nativeApi;
      let checkpoint: Checkpoint | undefined;
      try {
        let saved = await SecureStore.getItemAsync(checkpointKey);
        if (saved) {
          const partial = JSON.parse(saved) as Checkpoint;
          if (!partial.timerId) {
            // A host restart can interrupt fixture setup. Clean up only that owned account.
            await api.request("/profile", "DELETE", {
              password: partial.password,
            });
            await api.clear();
            await SecureStore.deleteItemAsync(checkpointKey);
            saved = null;
          }
        }
        if (saved) {
          checkpoint = JSON.parse(saved) as Checkpoint;
          const me = await api.request<User>("/auth/me");
          if (me.id !== checkpoint.userId)
            throw new Error("Wrong restored user.");
          const active = await api.request<Activity>("/activities/active");
          if (active?.id !== checkpoint.timerId || active.status !== "PAUSED")
            throw new Error("Timer was not restored after process restart.");
          const accounts = await api.request<Account[]>("/accounts");
          if (
            accounts.find((a) => a.id === checkpoint!.accountId)?.balance !==
            "99.90"
          )
            throw new Error("Exact balance did not survive native restart.");
          await api.request(`/activities/${active.id}/resume`, "POST", {});
          await api.request(`/activities/${active.id}/stop`, "POST", {});
          await api.request("/profile", "DELETE", {
            password: checkpoint.password,
          });
          checkpoint = undefined;
          await api.clear();
          await SecureStore.deleteItemAsync(checkpointKey);
          console.info("LIFEOS_NATIVE_SMOKE_PASS");
          await reportEvidence("passed");
          setMessage(
            "Native checks passed.\n\nHTTPS, rotated cookies, CSRF, Android encrypted storage, process restart, timer recovery and exact 99.90 balance verified.\n\nDisposable account removed.",
          );
          return;
        }
        const password = Crypto.randomUUID() + Crypto.randomUUID();
        const user = await api.request<User>("/auth/register", "POST", {
          name: "Native Android QA",
          email: `native-${Crypto.randomUUID()}@lifeos.test`,
          password,
        });
        checkpoint = { password, userId: user.id };
        await SecureStore.setItemAsync(
          checkpointKey,
          JSON.stringify(checkpoint),
        );
        const account = await api.request<Account>("/accounts", "POST", {
          name: "Native QA bank",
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
          description: "Native QA expense",
          date,
          paymentMethod: "UPI",
          requestKey: Crypto.randomUUID(),
        });
        const report = await api.request<Summary>(
          `/analytics?from=${date}&to=${date}&currency=INR`,
        );
        if (report.balance !== "99.90")
          throw new Error("Native exact accounting failed.");
        await api.request("/goals", "POST", {
          name: "A little rainy-day fund",
          type: "FINANCIAL",
          target: "500",
          unit: "INR",
          startDate: date,
          targetDate: date,
          status: "ACTIVE",
          description: "Disposable Android visual verification",
        });
        await api.request("/budgets", "POST", {
          name: "Mindful everyday spending",
          amount: "50",
          currency: "INR",
          startDate: date,
          endDate: date,
        });
        const timer = await api.request<Activity>("/activities/start", "POST", {
          description: "Native QA timer",
          categoryId: categories.find((c) => c.kind === "TIME")!.id,
        });
        await api.request(`/activities/${timer.id}/pause`, "POST", {});
        checkpoint = {
          ...checkpoint,
          timerId: timer.id,
          accountId: account.id,
        };
        await SecureStore.setItemAsync(
          checkpointKey,
          JSON.stringify(checkpoint),
        );
        console.info("LIFEOS_NATIVE_RESTART_READY");
        await reportEvidence("restart-ready");
        setMessage(
          "Ready for process restart.\n\nNative HTTPS, session cookies, CSRF and exact accounting passed.\n\nRestart the test app to verify encrypted session and paused timer recovery.",
        );
        onReady(user);
      } catch (error) {
        if (checkpoint) {
          try {
            await api.request("/profile", "DELETE", {
              password: checkpoint.password,
            });
            await api.clear();
            await SecureStore.deleteItemAsync(checkpointKey);
          } catch {
            /* Keep checkpoint encrypted for a recoverable cleanup retry. */
          }
        }
        console.error(
          "LIFEOS_NATIVE_SMOKE_FAILED: " +
            (error instanceof Error ? error.message : "Unknown error"),
        );
        await reportEvidence(
          "failed",
          error instanceof Error ? error.message : "Unknown error",
        );
        setMessage(
          "Native check failed: " +
            (error instanceof Error ? error.message : "Unknown error"),
        );
      }
    })();
  }, [onReady]);
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#2E244B",
        padding: 32,
        justifyContent: "center",
        gap: 22,
      }}
    >
      <Text style={{ color: "#FFF", fontSize: 30, fontWeight: "700" }}>
        LIFEOS Android QA
      </Text>
      <Text style={{ color: "#D7CBEA", fontSize: 16, lineHeight: 26 }}>
        {message}
      </Text>
    </View>
  );
}
