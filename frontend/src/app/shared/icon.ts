import { Component, input } from "@angular/core";
const paths: Record<string, string> = {
  dashboard: "M3 3h7v7H3z M14 3h7v11h-7z M3 14h7v7H3z M14 18h7v3h-7z",
  time: "M12 8v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  transactions: "M4 7h16 M17 4l3 3-3 3 M20 17H4 M7 14l-3 3 3 3",
  budgets: "M3 7h18v14H3z M3 7V4h15v3 M16 12h5v5h-5z",
  goals:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 9v6 M9 12h6",
  analytics: "M4 20V10 M10 20V4 M16 20v-8 M22 20H2",
  settings:
    "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z",
  plus: "M12 5v14 M5 12h14",
  search: "M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  chevron: "m9 5 7 7-7 7",
  down: "m6 9 6 6 6-6",
  close: "m6 6 12 12 M6 18 18 6",
  play: "m8 5 11 7-11 7z",
  pause: "M8 5v14 M16 5v14",
  stop: "M6 6h12v12H6z",
  sun: "M12 3v2 M12 19v2 M3 12h2 M19 12h2 M5.5 5.5 1.5 1.5 M17 17l1.5 1.5 M5.5 18.5 1.5-1.5 M17 7l1.5-1.5 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  logout: "M10 4H4v16h6 M9 12h12 M17 8l4 4-4 4",
  edit: "m16 3 5 5-12 12-6 1 1-6z M13 6l5 5",
  trash: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
  wallet: "M3 6h18v15H3z M3 6V3h15v3 M15 12h6v5h-6z",
  download: "M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5",
  upload: "M12 16V4 M7 9l5-5 5 5 M4 16v5h16v-5",
  check: "m5 12 4 4L20 5",
  spark: "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  calendar: "M4 5h16v16H4z M8 2v6 M16 2v6 M4 10h16",
  book: "M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3z M12 6v16",
  food: "M5 3v7 M2 3v5c0 3 6 3 6 0V3 M5 11v10 M17 3c-4 3-4 9 0 9h3V3h-3z M20 12v9",
  briefcase: "M3 7h18v14H3z M8 7V3h8v4 M3 12h18 M10 12v3h4v-3",
  trend: "m3 16 6-6 4 4 8-10",
  moon: "M20 15A9 9 0 0 1 9 4 9 9 0 1 0 20 15",
  info: "M12 11v6 M12 7v1 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
};
@Component({
  selector: "app-icon",
  standalone: true,
  template: `<svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.65"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path [attr.d]="paths[name()] || paths['dashboard']" />
  </svg>`,
  styles: [
    `
      :host {
        display: inline-flex;
        width: 20px;
        height: 20px;
        flex-shrink: 0;
      }
      svg {
        width: 100%;
        height: 100%;
      }
    `,
  ],
})
export class Icon {
  name = input("dashboard");
  paths = paths;
}
