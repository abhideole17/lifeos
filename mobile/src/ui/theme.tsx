import React, { createContext, useContext } from "react";
import { StyleSheet, useColorScheme } from "react-native";
import { useWorkspace } from "../core/workspace";
export const light = {
  bg: "#F6F7FB",
  panel: "#FFFFFF",
  text: "#302C40",
  muted: "#858093",
  line: "#EAE7F1",
  purple: "#7961D9",
  soft: "#EEE9FB",
  green: "#25866A",
  red: "#CA566A",
  amber: "#A67620",
  navy: "#2E244B",
  white: "#FFFFFF",
  onAccent: "#FFFFFF",
};
export type Palette = typeof light;
const dark: Palette = {
  bg: "#17171F",
  panel: "#22222D",
  text: "#F3F0FA",
  muted: "#ADA7BC",
  line: "#373341",
  purple: "#B39AFA",
  soft: "#362C4E",
  green: "#6DCAA7",
  red: "#FA8D9F",
  amber: "#DBB76F",
  navy: "#2E244B",
  white: "#FFFFFF",
  onAccent: "#251D3E",
};
const ThemeContext = createContext(light);
export function ThemeProvider({ children }: React.PropsWithChildren) {
  const { user } = useWorkspace();
  const system = useColorScheme();
  return (
    <ThemeContext.Provider
      value={
        user?.theme === "dark" ||
        ((!user || user.theme === "system") && system === "dark")
          ? dark
          : light
      }
    >
      {children}
    </ThemeContext.Provider>
  );
}
export function useTheme() {
  return useContext(ThemeContext);
}
export const base = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  h1: { fontSize: 29, fontWeight: "700", letterSpacing: -0.9 },
  h2: { fontSize: 19, fontWeight: "700", letterSpacing: -0.35 },
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 1.6 },
  body: { fontSize: 14, lineHeight: 21 },
  small: { fontSize: 12, lineHeight: 18 },
  page: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 32, gap: 20 },
  grow: { flex: 1 },
});
