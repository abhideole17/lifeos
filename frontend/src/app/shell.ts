import {
  Component,
  inject,
  signal,
  OnInit,
  OnDestroy,
  computed,
} from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { DatePipe } from "@angular/common";
import { Store } from "./core/store";
import { Editor } from "./core/editor";
import { Icon } from "./shared/icon";
import { TimerClock } from "./shared/format";
@Component({
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Icon,
    DatePipe,
    TimerClock,
  ],
  template: ` <a href="#main" class="skip-link">Skip to content</a>
    <div class="app-layout">
      <aside class="sidebar" [class.mobile-open]="mobile()">
        <a routerLink="/dashboard" class="brand"
          ><span class="brand-mark">L<span></span></span>LIFEOS<span
            class="brand-period"
            >.</span
          ></a
        >
        <div class="workspace-badge">
          <span class="workspace-icon">{{ initials() }}</span>
          <div>
            <strong>My personal space</strong
            ><small>A little more intentional</small>
          </div>
          <app-icon name="down" />
        </div>
        <span class="nav-caption">WORKSPACE</span>
        <nav aria-label="Main navigation">
          @for (item of nav; track item.path) {
            <a
              [routerLink]="'/' + item.path"
              routerLinkActive="selected"
              (click)="mobile.set(false)"
              ><app-icon [name]="item.icon" /><span>{{ item.label }}</span>
              @if (item.path === "goals" && s.activeGoals().length) {
                <small class="nav-count">{{ s.activeGoals().length }}</small>
              }
            </a>
          }
        </nav>
        <div class="sidebar-bottom">
          <div class="sidebar-note">
            <span class="small-spark">✦</span
            ><strong>Small steps, bigger picture.</strong>
            <p>Your everyday choices<br />are building your tomorrow.</p>
            <span class="note-line"></span>
          </div>
          <a
            routerLink="/settings"
            routerLinkActive="selected"
            class="settings-link"
            ><app-icon name="settings" />Settings</a
          >
          <div class="profile">
            <span class="avatar">{{ initials() }}</span>
            <div>
              <strong>{{ s.auth.user()?.name }}</strong
              ><small>Personal workspace</small>
            </div>
            <button
              class="icon-button"
              aria-label="Sign out"
              (click)="s.auth.logout()"
            >
              <app-icon name="logout" />
            </button>
          </div>
        </div>
      </aside>
      @if (mobile()) {
        <button
          class="mobile-scrim"
          aria-label="Close navigation"
          (click)="mobile.set(false)"
        ></button>
      }
      <div class="app-body">
        <header class="topbar">
          <div class="topbar-left">
            <button
              class="icon-button mobile-menu"
              aria-label="Open navigation"
              (click)="mobile.set(true)"
            >
              <app-icon name="menu" /></button
            ><span class="breadcrumb">My workspace</span
            ><span class="slash">/</span><strong>LIFEOS</strong>
          </div>
          <div class="topbar-right">
            <span class="today-label">{{ today | date: "EEE, d MMM" }}</span
            ><button
              class="icon-button"
              aria-label="Toggle color theme"
              (click)="toggleTheme()"
            >
              <app-icon [name]="dark() ? 'sun' : 'moon'" /></button
            ><span class="topbar-separator"></span
            ><span class="avatar small">{{ initials() }}</span>
          </div>
        </header>
        <main id="main" tabindex="-1">
          <div class="global-controls">
            <div class="live-label">
              <span class="live-dot"></span>YOUR EVERYDAY, CONNECTED
            </div>
            <div class="range-controls">
              <app-icon name="calendar" /><select
                aria-label="Report period"
                [value]="s.period()"
                (change)="period($event)"
              >
                <option value="today">Today</option>
                <option value="week">This week</option>
                <option value="month">This month</option>
                <option value="year">This year</option>
                <option value="custom">Custom dates</option></select
              ><select
                aria-label="Report currency"
                [value]="s.currency()"
                (change)="currency($event)"
              >
                @for (currency of currencies(); track currency) {
                  <option>{{ currency }}</option>
                }
              </select>
            </div>
          </div>
          @if (custom()) {
            <div class="custom-range">
              <label>From<input #from type="date" [value]="s.from()" /></label
              ><label>To<input #to type="date" [value]="s.to()" /></label
              ><button
                class="button secondary"
                (click)="s.range(from.value, to.value)"
              >
                Apply range
              </button>
            </div>
          }
          @if (s.active(); as active) {
            <div class="active-timer">
              <span class="timer-pulse"></span><app-icon name="time" />
              <div>
                <strong>{{ active.description }}</strong
                ><small
                  >{{ active.category }} ·
                  {{
                    active.status === "PAUSED" ? "Paused" : "In focus"
                  }}</small
                >
              </div>
              <strong class="timer-numbers">{{ elapsed() | timerClock }}</strong
              ><button
                class="icon-button"
                [attr.aria-label]="
                  active.status === 'PAUSED' ? 'Resume timer' : 'Pause timer'
                "
                (click)="
                  s.timer(active.status === 'PAUSED' ? 'resume' : 'pause')
                "
              >
                <app-icon
                  [name]="active.status === 'PAUSED' ? 'play' : 'pause'"
                /></button
              ><button class="button timer-stop" (click)="s.timer('stop')">
                <app-icon name="stop" />Finish
              </button>
            </div>
          }
          @if (s.failed()) {
            <div class="error-banner" role="alert">
              <span
                >We couldn’t refresh your workspace. Your saved records are
                safe.</span
              ><button class="button secondary" (click)="s.refresh()">
                Try again
              </button>
            </div>
          }
          @if (s.loading()) {
            <div
              class="loading-line"
              role="status"
              aria-label="Refreshing workspace"
            ></div>
          }
          <router-outlet />
          <footer class="page-footer">
            <span
              ><span class="footer-logo">L.</span> A little clarity goes a long
              way.</span
            ><span
              >{{ s.from() | date: "d MMM" }} – {{ s.to() | date: "d MMM y" }} ·
              {{ s.auth.user()?.timezone }}</span
            >
          </footer>
        </main>
      </div>
    </div>`,
})
export class Shell implements OnInit, OnDestroy {
  s = inject(Store);
  editor = inject(Editor);
  today = new Date();
  mobile = signal(false);
  custom = signal(false);
  now = signal(performance.now());
  dark = signal(document.documentElement.dataset["theme"] === "dark");
  initials = computed(() =>
    (this.s.auth.user()?.name || "You")
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase(),
  );
  currencies = computed(() => [
    ...new Set([
      this.s.auth.user()?.currency || "INR",
      ...this.s.accounts().map((a) => a.currency),
    ]),
  ]);
  elapsed = computed(() => {
    const active = this.s.active();
    if (!active) return 0;
    return (
      active.seconds +
      (active.status === "RUNNING"
        ? Math.max(0, (this.now() - this.s.activeObservedAt()) / 1000)
        : 0)
    );
  });
  nav = [
    { path: "dashboard", icon: "dashboard", label: "Overview" },
    { path: "time", icon: "time", label: "Time tracking" },
    { path: "transactions", icon: "transactions", label: "Transactions" },
    { path: "budgets", icon: "budgets", label: "Budgets" },
    { path: "goals", icon: "goals", label: "Goals" },
    { path: "analytics", icon: "analytics", label: "Analytics" },
  ];
  private timer = setInterval(() => this.now.set(performance.now()), 1000);
  private sync = setInterval(() => {
    if (this.s.active()) void this.s.refresh();
  }, 60000);
  ngOnInit() {
    this.s.initialize();
  }
  ngOnDestroy() {
    clearInterval(this.timer);
    clearInterval(this.sync);
  }
  period(event: Event) {
    const period = (event.target as HTMLSelectElement).value;
    this.custom.set(period === "custom");
    if (period !== "custom") this.s.setPeriod(period);
  }
  currency(event: Event) {
    this.s.currency.set((event.target as HTMLSelectElement).value);
    void this.s.refresh();
  }
  toggleTheme() {
    this.dark.update((v) => !v);
    this.s.auth.theme(this.dark() ? "dark" : "light");
  }
}
