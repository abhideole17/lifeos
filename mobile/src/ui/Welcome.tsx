import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useWorkspace } from "../core/workspace";
import { Button, Field, Icon, Segments } from "./components";
import { base, useTheme } from "./theme";
export function Welcome() {
  const { signIn, error: restoreError } = useWorkspace();
  const t = useTheme();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  async function submit() {
    if (busy) return;
    setError("");
    if (mode === "register" && !name.trim()) {
      setError("Enter your name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password || (mode === "register" && password.length < 12)) {
      setError(
        mode === "register"
          ? "Use a password with at least 12 characters."
          : "Enter your password.",
      );
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError("Password must be at most 72 UTF-8 bytes.");
      return;
    }
    setBusy(true);
    try {
      await signIn(mode as "login" | "register", {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      setPassword("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            padding: 25,
            paddingBottom: 42,
            gap: 26,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={{
              gap: 25,
              backgroundColor: t.navy,
              borderRadius: 28,
              padding: 25,
              overflow: "hidden",
            }}
          >
            <View style={base.row}>
              <View
                style={{
                  width: 35,
                  height: 35,
                  borderRadius: 11,
                  backgroundColor: "#A88BED",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{ color: "#FFF", fontSize: 24, fontWeight: "800" }}
                >
                  L
                </Text>
              </View>
              <Text
                style={{
                  color: "#FFF",
                  fontSize: 21,
                  fontWeight: "800",
                  letterSpacing: 1,
                }}
              >
                LIFEOS<Text style={{ color: "#AD91ED" }}>.</Text>
              </Text>
            </View>
            <View style={{ gap: 12 }}>
              <Text
                style={{
                  color: "#BBADD7",
                  fontSize: 9,
                  fontWeight: "700",
                  letterSpacing: 1.8,
                }}
              >
                TIME. MONEY. A LITTLE MORE INTENTION.
              </Text>
              <Text
                style={{
                  fontSize: 33,
                  lineHeight: 39,
                  fontWeight: "600",
                  letterSpacing: -1,
                  color: "#FFF",
                }}
              >
                A life well spent{"\n"}starts with a little clarity.
              </Text>
              <Text style={{ color: "#C9BDDC", fontSize: 13, lineHeight: 21 }}>
                Bring your days and finances into focus.{"\n"}Make room for what
                matters to you.
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 18 }}>
              {[
                { icon: "clock" as const, label: "Your time" },
                { icon: "credit-card" as const, label: "Your money" },
                { icon: "target" as const, label: "Your direction" },
              ].map((item) => (
                <View
                  key={item.label}
                  style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                >
                  <Icon name={item.icon} size={12} color="#CBBBE6" />
                  <Text style={{ color: "#CBBBE6", fontSize: 9 }}>
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          <View style={{ gap: 18 }}>
            <View style={{ gap: 6 }}>
              <Text style={[base.label, { color: t.muted }]}>
                YOUR PERSONAL OPERATING SYSTEM
              </Text>
              <Text style={[base.h1, { color: t.text }]}>
                {mode === "login"
                  ? "Good to have you back."
                  : "A fresh perspective."}
              </Text>
              <Text style={[base.body, { color: t.muted }]}>
                {mode === "login"
                  ? "A little check-in. A clearer day ahead."
                  : "Start making sense of your time and money."}
              </Text>
            </View>
            <Segments
              value={mode}
              onChange={(value) => {
                setMode(value);
                setError("");
              }}
              items={[
                { value: "login", label: "Sign in" },
                { value: "register", label: "Create an account" },
              ]}
            />
            {mode === "register" && (
              <Field
                label="Your name"
                placeholder="What should we call you?"
                value={name}
                onChangeText={setName}
                autoComplete="name"
                maxLength={80}
                editable={!busy}
              />
            )}
            <Field
              label="Email address"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              maxLength={254}
              editable={!busy}
            />
            <Field
              label="Password"
              placeholder={
                mode === "register"
                  ? "At least 12 characters"
                  : "Your LIFEOS password"
              }
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              maxLength={72}
              editable={!busy}
              onSubmitEditing={() => void submit()}
            />
            <Button
              compact
              secondary
              title={showPassword ? "Hide password" : "Show password"}
              icon={showPassword ? "eye-off" : "eye"}
              onPress={() => setShowPassword(!showPassword)}
            />
            {(error || restoreError) && (
              <Text
                accessibilityRole="alert"
                style={{ fontSize: 13, color: t.red, lineHeight: 21 }}
              >
                {error || restoreError}
              </Text>
            )}
            <Button
              testID="auth-submit"
              title={
                mode === "login" ? "Sign in to LIFEOS" : "Create your LIFEOS"
              }
              icon="arrow-right"
              busy={busy}
              onPress={() => void submit()}
            />
            {busy && (
              <Text
                style={[base.small, { color: t.muted, textAlign: "center" }]}
              >
                Connecting securely… The free server may take a few minutes to
                wake up.
              </Text>
            )}
            <View style={[base.row, { justifyContent: "center", gap: 7 }]}>
              <Icon name="lock" size={13} />
              <Text style={{ fontSize: 11, color: t.muted }}>
                Private by design. No ads. No noise.
              </Text>
            </View>
            <Text style={[base.small, { color: t.muted, textAlign: "center" }]}>
              Use your existing LIFEOS account. Your website data will appear
              here.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
