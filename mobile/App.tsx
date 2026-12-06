import React, { useCallback, useEffect, useRef, useState } from "react";
import { Slot, usePathname, useRouter, type Href } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WorkspaceProvider, useWorkspace } from "./src/core/workspace";
import { ThemeProvider, useTheme, base } from "./src/ui/theme";
import { Button, Icon, IconButton, type IconName } from "./src/ui/components";
import { Welcome } from "./src/ui/Welcome";
import { type Tab } from "./src/ui/screens";
import { ScreenContext } from "./src/ui/navigation";
import type { User } from "./src/core/models";
import { Editor, type Entry } from "./src/ui/Editor";

const nativeQA = __DEV__ && process.env.EXPO_PUBLIC_NATIVE_SMOKE === "1";
const routes: Record<Tab, Href> = {
  home: "/",
  time: "/time",
  money: "/money",
  plan: "/plan",
  insights: "/insights",
  profile: "/profile",
};
export function Shell() {
  const { user, setUser, initializing, loading, error, refresh } =
    useWorkspace();
  const t = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [pathname]);
  const tab: Tab =
    (Object.keys(routes) as Tab[]).find((key) => routes[key] === pathname) ??
    "home";
  const go = useCallback((next: Tab) => router.replace(routes[next]), [router]);
  const [qaReady, setQaReady] = useState(!nativeQA);
  const onQAReady = useCallback(
    (identity: User) => {
      setUser(identity);
      setQaReady(true);
    },
    [setUser],
  );
  const [editor, setEditor] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!user) {
      setEditor(null);
      setNotice("");
    }
  }, [user]);
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (editor) return false;
      if (tab !== "home") {
        go("home");
        return true;
      }
      return false;
    });
    return () => handler.remove();
  }, [tab, editor, go]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 3500);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  async function run(task: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await task();
      setNotice("Saved. A little more clarity.");
      await refresh();
    } catch (e) {
      Alert.alert(
        "Could not complete that",
        e instanceof Error ? e.message : "Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (nativeQA && !qaReady) {
    const NativeSmokeApp = require("./testing/NativeSmokeApp").NativeSmokeApp;
    return <NativeSmokeApp onReady={onQAReady} />;
  }
  if (initializing)
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: t.bg,
          alignItems: "center",
          justifyContent: "center",
          gap: 17,
        }}
      >
        <Icon name="sun" size={42} />
        <Text style={{ color: t.text, fontSize: 23, fontWeight: "700" }}>
          LIFEOS.
        </Text>
        <ActivityIndicator color={t.purple} />
        <Text style={{ color: t.muted, fontSize: 12 }}>
          A little check-in. A clearer day ahead.
        </Text>
      </SafeAreaView>
    );
  if (!user)
    return (
      <>
        <StatusBar style={t.bg === "#17171F" ? "light" : "dark"} />
        <Welcome />
      </>
    );
  const tabs: { key: Tab; label: string; icon: IconName }[] = [
    { key: "home", label: "Today", icon: "grid" },
    { key: "time", label: "Time", icon: "clock" },
    { key: "money", label: "Money", icon: "credit-card" },
    { key: "plan", label: "Plan", icon: "target" },
    { key: "insights", label: "Insights", icon: "bar-chart-2" },
  ];
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: t.bg }}
      edges={["top", "left", "right", "bottom"]}
    >
      <StatusBar style={t.bg === "#17171F" ? "light" : "dark"} />
      <View
        style={[
          base.between,
          {
            paddingHorizontal: 22,
            paddingVertical: 13,
            borderBottomWidth: 1,
            borderColor: t.line,
            backgroundColor: t.panel,
          },
        ]}
      >
        <View style={[base.row, { gap: 9 }]}>
          {tab === "profile" && (
            <IconButton
              name="arrow-left"
              label="Back to home"
              onPress={() => go("home")}
            />
          )}
          <View
            style={{
              width: 29,
              height: 30,
              borderRadius: 9,
              backgroundColor: t.purple,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 20, fontWeight: "800", color: "#FFF" }}>
              L
            </Text>
          </View>
          <Text
            style={{
              fontSize: 19,
              fontWeight: "800",
              letterSpacing: 1,
              color: t.text,
            }}
          >
            LIFEOS<Text style={{ color: t.purple }}>.</Text>
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile and settings"
          onPress={() => go("profile")}
          style={{
            width: 37,
            height: 37,
            borderRadius: 14,
            backgroundColor: t.soft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: t.purple, fontSize: 15, fontWeight: "700" }}>
            {user.name[0]?.toUpperCase()}
          </Text>
        </Pressable>
      </View>
      {loading && (
        <View style={{ height: 3, backgroundColor: t.soft }}>
          <View
            style={{ height: 3, width: "55%", backgroundColor: t.purple }}
          />
        </View>
      )}
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={base.page}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => void refresh()}
            tintColor={t.purple}
            colors={[t.purple]}
          />
        }
      >
        {error && (
          <View
            style={{
              backgroundColor: t.red + "12",
              padding: 14,
              borderRadius: 14,
              gap: 9,
            }}
          >
            <Text
              accessibilityRole="alert"
              style={{ fontSize: 13, lineHeight: 20, color: t.red }}
            >
              {error}
            </Text>
            <Button
              compact
              secondary
              title="Retry sync"
              onPress={() => void refresh()}
            />
          </View>
        )}
        <ScreenContext.Provider value={{ open: setEditor, go, run, busy }}>
          <Slot />
        </ScreenContext.Provider>
        <Text
          style={{
            color: t.muted,
            fontSize: 10,
            textAlign: "center",
            marginTop: 9,
          }}
        >
          Make every day a little more intentional.
        </Text>
      </ScrollView>
      {notice && (
        <View
          style={{
            position: "absolute",
            bottom: 90,
            left: 24,
            right: 24,
            backgroundColor: t.navy,
            padding: 14,
            borderRadius: 14,
          }}
        >
          <Text
            accessibilityLiveRegion="polite"
            style={{ color: "#FFF", fontSize: 13, textAlign: "center" }}
          >
            {notice}
          </Text>
        </View>
      )}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: t.panel,
          borderTopWidth: 1,
          borderColor: t.line,
          paddingTop: 9,
          paddingBottom: 6,
          paddingHorizontal: 9,
        }}
      >
        {tabs.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: tab === item.key }}
            onPress={() => go(item.key)}
            style={{
              flex: 1,
              minHeight: 53,
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              borderRadius: 13,
              backgroundColor: tab === item.key ? t.soft : "transparent",
            }}
          >
            <Icon
              name={item.icon}
              size={19}
              color={tab === item.key ? t.purple : t.muted}
            />
            <Text
              style={{
                fontSize: 10,
                fontWeight: tab === item.key ? "700" : "500",
                color: tab === item.key ? t.purple : t.muted,
              }}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {editor && (
        <Editor
          key={`${editor.kind}-${editor.record?.id || "new"}`}
          entry={editor}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            setNotice("Saved. A little more clarity.");
          }}
        />
      )}
    </SafeAreaView>
  );
}
class ErrorBoundary extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: "#F6F7FB",
            padding: 30,
            justifyContent: "center",
            gap: 18,
          }}
        >
          <Text style={{ fontSize: 26, fontWeight: "700", color: "#302C40" }}>
            Let’s start fresh.
          </Text>
          <Text style={{ color: "#858093", lineHeight: 23 }}>
            Something interrupted the app. Your saved data is safe in your
            LIFEOS account.
          </Text>
          <Pressable
            onPress={() => this.setState({ failed: false })}
            style={{
              padding: 16,
              backgroundColor: "#7961D9",
              borderRadius: 12,
            }}
          >
            <Text
              style={{ textAlign: "center", color: "#FFF", fontWeight: "700" }}
            >
              Try again
            </Text>
          </Pressable>
        </SafeAreaView>
      );
    return this.props.children;
  }
}
export function Providers({ children }: React.PropsWithChildren) {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <WorkspaceProvider restore={!nativeQA}>
          <ThemeProvider>{children}</ThemeProvider>
        </WorkspaceProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
