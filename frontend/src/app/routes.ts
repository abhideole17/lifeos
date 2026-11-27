import { Routes } from "@angular/router";
import { authenticated } from "./core/auth";
export const routes: Routes = [
  {
    path: "welcome",
    loadComponent: () => import("./features/welcome").then((m) => m.Welcome),
  },
  {
    path: "",
    canActivate: [authenticated],
    loadComponent: () => import("./shell").then((m) => m.Shell),
    children: [
      {
        path: "dashboard",
        title: "Overview · LIFEOS",
        loadComponent: () =>
          import("./features/dashboard").then((m) => m.Dashboard),
      },
      {
        path: "time",
        title: "Time tracking · LIFEOS",
        loadComponent: () =>
          import("./features/time").then((m) => m.TimeTracking),
      },
      {
        path: "transactions",
        title: "Transactions · LIFEOS",
        loadComponent: () =>
          import("./features/transactions").then((m) => m.Transactions),
      },
      {
        path: "budgets",
        title: "Budgets · LIFEOS",
        loadComponent: () =>
          import("./features/planning").then((m) => m.Budgets),
      },
      {
        path: "goals",
        title: "Goals · LIFEOS",
        loadComponent: () => import("./features/planning").then((m) => m.Goals),
      },
      {
        path: "analytics",
        title: "Analytics · LIFEOS",
        loadComponent: () =>
          import("./features/analytics").then((m) => m.Analytics),
      },
      {
        path: "settings",
        title: "Settings · LIFEOS",
        loadComponent: () =>
          import("./features/settings").then((m) => m.Settings),
      },
      { path: "", pathMatch: "full", redirectTo: "dashboard" },
    ],
  },
  { path: "**", redirectTo: "dashboard" },
];
