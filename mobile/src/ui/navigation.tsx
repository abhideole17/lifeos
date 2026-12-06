import { createContext, useContext } from "react";
import type { ScreenProps } from "./screens";
export const ScreenContext = createContext<ScreenProps | null>(null);
export function useScreen() {
  const screen = useContext(ScreenContext);
  if (!screen) throw new Error("Missing native screen context");
  return screen;
}
