import React, { useState } from "react";
import { Alert, Linking, Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Crypto from "expo-crypto";
import { api, SERVER } from "../core/native";
import { useWorkspace } from "../core/workspace";
import { Button, Card, Field, Heading, Label, Row } from "./components";
import { base, useTheme } from "./theme";
import type { ScreenProps } from "./screens";
export function Profile(props: ScreenProps) {
  const { user, logout, expire } = useWorkspace();
  const t = useTheme();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function exportData() {
    setBusy(true);
    setError("");
    let file: File | undefined;
    try {
      if (!(await Sharing.isAvailableAsync()))
        throw new Error(
          "No file sharing application is available on this device.",
        );
      const data = await api.request("/profile/export");
      file = new File(Paths.cache, `LIFEOS-export-${Crypto.randomUUID()}.json`);
      file.write(JSON.stringify(data, null, 2));
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        dialogTitle: "Save your LIFEOS data",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not export your data.");
    } finally {
      try {
        file?.delete();
      } catch {
        /* The OS also clears temporary cache files. */
      }
      setBusy(false);
    }
  }
  function deleteAccount() {
    if (!password) {
      setError("Enter your password to confirm.");
      return;
    }
    Alert.alert(
      "Permanently delete your account?",
      "This removes your LIFEOS profile, transactions, accounts, activities, goals and budgets across all devices. This cannot be undone.",
      [
        { text: "Keep my account", style: "cancel" },
        {
          text: "Delete permanently",
          style: "destructive",
          onPress: () =>
            void (async () => {
              setBusy(true);
              setError("");
              try {
                await api.request("/profile", "DELETE", { password });
                await api.clear();
                expire();
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Could not delete your account.",
                );
              } finally {
                setBusy(false);
                setPassword("");
              }
            })(),
        },
      ],
    );
  }
  return (
    <>
      <Heading
        title="A little more you."
        subtitle="Your preferences, your data, your LIFEOS."
      />
      <Card>
        <View style={base.row}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 20,
              backgroundColor: t.soft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: t.purple, fontSize: 25, fontWeight: "600" }}>
              {user?.name[0]?.toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[base.h2, { color: t.text }]}>{user?.name}</Text>
            <Text style={[base.small, { color: t.muted }]}>{user?.email}</Text>
          </View>
        </View>
        <Button
          secondary
          title="Edit your preferences"
          icon="sliders"
          onPress={() => props.open({ kind: "profile" })}
        />
      </Card>
      <Card>
        <Label>YOUR EVERYDAY DEFAULTS</Label>
        <Row icon="globe" title="Timezone" subtitle={user?.timezone} />
        <Row
          icon="dollar-sign"
          title="Default currency"
          subtitle={user?.currency}
        />
        <Row icon="moon" title="Appearance" subtitle={user?.theme} />
      </Card>
      <Card>
        <Label>YOUR DATA BELONGS TO YOU</Label>
        <Text style={[base.body, { color: t.muted }]}>
          Export your full profile and all financial, time and planning records
          as JSON. Store the export somewhere private.
        </Text>
        <Button
          secondary
          title="Export all my data"
          icon="download"
          busy={busy}
          onPress={() => void exportData()}
        />
      </Card>
      <Card>
        <Label>CONNECTED TO YOUR LIFEOS</Label>
        <Text style={[base.small, { color: t.muted }]}>
          Your Android app and website use the same account. Pull down on a
          screen to sync. The free server may take a few minutes to wake up.
        </Text>
        <Button
          compact
          secondary
          title="Open LIFEOS on the web"
          icon="external-link"
          onPress={() => void Linking.openURL(SERVER)}
        />
        <Text style={{ fontSize: 11, color: t.muted }}>
          LIFEOS for Android · 1.0.0
        </Text>
      </Card>
      {error && (
        <Text
          accessibilityRole="alert"
          style={{ color: t.red, lineHeight: 21 }}
        >
          {error}
        </Text>
      )}
      <Button
        secondary
        title="Sign out"
        icon="log-out"
        busy={busy}
        onPress={() =>
          Alert.alert(
            "Sign out of LIFEOS?",
            "Your saved data and running timer will remain in your account.",
            [
              { text: "Stay", style: "cancel" },
              {
                text: "Sign out",
                onPress: () =>
                  void (async () => {
                    setBusy(true);
                    try {
                      await logout();
                    } catch (e) {
                      setError(
                        e instanceof Error
                          ? e.message
                          : "Could not sign out. Please retry.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  })(),
              },
            ],
          )
        }
      />
      <Card>
        <Text style={{ fontSize: 13, fontWeight: "600", color: t.red }}>
          Delete account
        </Text>
        {deleting ? (
          <>
            <Text style={[base.small, { color: t.muted }]}>
              This permanently removes all your data. Export anything you want
              to keep first.
            </Text>
            <Field
              label="Password to confirm deletion"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoComplete="off"
            />
            <Button
              danger
              title="Delete my account permanently"
              busy={busy}
              onPress={deleteAccount}
            />
            <Button
              secondary
              compact
              title="Cancel"
              onPress={() => {
                setDeleting(false);
                setPassword("");
              }}
            />
          </>
        ) : (
          <Button
            danger
            compact
            title="Delete my account…"
            onPress={() => setDeleting(true)}
          />
        )}
      </Card>
    </>
  );
}
