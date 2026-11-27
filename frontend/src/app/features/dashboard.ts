import { Component, inject, computed } from "@angular/core";
import { RouterLink } from "@angular/router";
import { DatePipe } from "@angular/common";
import { Store } from "../core/store";
import { Editor } from "../core/editor";
import { Icon } from "../shared/icon";
import { Money, Duration } from "../shared/format";
import { Chart } from "../shared/chart";
import {
  timeChart,
  spendingChart,
  financeChart,
} from "../shared/chart-options";
@Component({
  standalone: true,
  imports: [Icon, Money, Duration, Chart, RouterLink, DatePipe],
  template: ` <section class="page-heading">
      <div>
        <div class="greeting">
          A little check-in, {{ firstName() }} <span>✦</span>
        </div>
        <h1>Your life, in perspective<span class="accent">.</span></h1>
        <p>More awareness. Better choices. Room for what matters.</p>
      </div>
      <div class="heading-actions">
        <button
          class="button secondary"
          (click)="e.open('start')"
          [disabled]="!!s.active()"
        >
          <app-icon name="play" />Start activity</button
        ><button class="button primary" (click)="e.open('transaction')">
          <app-icon name="plus" />Add transaction
        </button>
      </div>
    </section>
    <div class="metric-grid">
      <article class="metric">
        <div class="metric-label">
          Total balance
          <span class="metric-icon mint"><app-icon name="wallet" /></span>
        </div>
        <strong>{{ s.summary()?.balance | money: s.currency() }}</strong>
        <div class="metric-caption">
          <span class="status-dot green"></span>Across {{ accountCount() }}
          {{ s.currency() }} accounts
        </div>
      </article>
      <article class="metric">
        <div class="metric-label">
          Money out
          <span class="metric-icon peach"
            ><app-icon name="transactions"
          /></span>
        </div>
        <strong>{{
          s.summary()?.financial?.expenses | money: s.currency()
        }}</strong>
        <div class="metric-caption">
          {{ s.summary()?.financial?.count || 0 }} income & expense records
        </div>
      </article>
      <article class="metric">
        <div class="metric-label">
          Time accounted for
          <span class="metric-icon lavender"><app-icon name="time" /></span>
        </div>
        <strong>{{ s.summary()?.trackedSeconds | duration }}</strong>
        <div class="metric-caption">
          <span class="purple-text">{{ productive() | duration }}</span> in work
          & learning
        </div>
      </article>
      <article class="metric">
        <div class="metric-label">
          Your savings
          <span class="metric-icon blue"><app-icon name="spark" /></span>
        </div>
        <strong>{{
          s.summary()?.financial?.savings | money: s.currency()
        }}</strong>
        <div class="metric-caption">
          {{ savingRate() }}% of income in this period
        </div>
      </article>
    </div>
    <div class="overview-details">
      <span
        >Income
        <strong>{{
          s.summary()?.financial?.income | money: s.currency()
        }}</strong></span
      >
      <span
        >Credit card debt
        <strong>{{ s.summary()?.debt | money: s.currency() }}</strong></span
      >
      <span
        >Active goals <strong>{{ s.activeGoals().length }}</strong></span
      >
      <span
        >Untracked time
        <strong>{{ s.summary()?.untrackedSeconds | duration }}</strong></span
      >
    </div>
    <div class="dashboard-main">
      <section class="panel time-overview">
        <header class="panel-heading">
          <div>
            <h2>A little time, well spent</h2>
            <p>Your daily rhythm, made visible.</p>
          </div>
          <span class="tag"><span class="dot purple"></span>Tracked time</span>
        </header>
        @if (s.summary()?.trackedSeconds) {
          <app-chart
            [options]="timeOptions()"
            label="Daily tracked time in the selected period"
          />
        } @else {
          <div class="empty-chart">
            <div class="empty-chart-bars">
              @for (
                height of [22, 48, 35, 65, 42, 80, 54, 38, 62, 47, 32, 55];
                track $index
              ) {
                <span [style.height.px]="height"></span>
              }
            </div>
            <div class="empty-chart-copy">
              <span class="empty-icon lavender"><app-icon name="time" /></span
              ><strong>Your time has a story to tell.</strong>
              <p>Start an activity to see your rhythm take shape.</p>
              <button
                class="text-button"
                (click)="e.open('start')"
                [disabled]="!!s.active()"
              >
                Track your first activity
              </button>
            </div>
          </div>
        }
        <footer class="time-panel-footer">
          <div>
            <span class="legend-dot" style="background:#6c5ce7"></span
            >Work<strong>{{ categorySeconds("Work") | duration }}</strong>
          </div>
          <div>
            <span class="legend-dot" style="background:#20a779"></span
            >Learning<strong>{{
              categorySeconds("Learning") | duration
            }}</strong>
          </div>
          <div>
            <span class="legend-dot" style="background:#ed9d36"></span
            >Exercise<strong>{{
              categorySeconds("Exercise") | duration
            }}</strong>
          </div>
          <div>
            <span class="legend-dot" style="background:#5793e8"></span
            >Sleep<strong>{{ categorySeconds("Sleep") | duration }}</strong>
          </div>
        </footer>
      </section>
      <section class="panel spending-overview">
        <header class="panel-heading">
          <div>
            <h2>Where your money goes</h2>
            <p>A clearer view of your spending.</p>
          </div>
          <a
            routerLink="/analytics"
            class="icon-button"
            aria-label="View spending analytics"
            ><app-icon name="analytics"
          /></a>
        </header>
        @if (s.summary()?.spendingCategories?.length) {
          <div class="donut-wrap">
            <app-chart
              [options]="spendingOptions()"
              label="Expense distribution by category"
            />
            <div class="donut-center">
              <small>Total spent</small
              ><strong>{{
                s.summary()?.financial?.expenses | money: s.currency() : true
              }}</strong>
            </div>
          </div>
          <div class="spending-legend">
            @for (
              cat of s.summary()?.spendingCategories?.slice(0, 4);
              track cat.name
            ) {
              <div>
                <span class="legend-dot" [style.background]="cat.color"></span
                ><span>{{ cat.name }}</span
                ><strong>{{ cat.amount | money: s.currency() }}</strong>
              </div>
            }
          </div>
        } @else {
          <div class="donut-empty">
            <div class="empty-ring"><app-icon name="wallet" /></div>
            <strong>A fresh financial start.</strong>
            <p>Add an expense to discover<br />your spending patterns.</p>
            <button class="text-button" (click)="e.open('transaction')">
              Add your first transaction
            </button>
          </div>
        }
      </section>
    </div>
    <div class="dashboard-lower">
      <section class="panel">
        <header class="panel-heading">
          <div>
            <h2>The latest in your life</h2>
            <p>Small moments. Part of the bigger picture.</p>
          </div>
          <a routerLink="/transactions" class="text-button">View all</a>
        </header>
        @if (s.transactions().items.length) {
          <div class="recent-list">
            @for (t of s.transactions().items.slice(0, 4); track t.id) {
              <div class="recent-item">
                <span
                  class="category-icon"
                  [style.color]="t.color || '#6c5ce7'"
                  [style.background]="(t.color || '#6c5ce7') + '14'"
                  ><app-icon
                    [name]="
                      t.type === 'INCOME'
                        ? 'briefcase'
                        : t.type === 'TRANSFER'
                          ? 'transactions'
                          : 'wallet'
                    "
                /></span>
                <div>
                  <strong>{{ t.description }}</strong><small
                    >{{ t.category || "Transfer" }} <span>·</span>
                    {{ t.account }}</small
                  >
                </div>
                <div class="recent-amount">
                  <strong [class.positive]="t.type === 'INCOME'"
                    >{{
                      t.type === "INCOME"
                        ? "+"
                        : t.type === "EXPENSE"
                          ? "−"
                          : ""
                    }}{{ t.amount | money: t.currency }}</strong
                  ><small>{{ t.date | date: "d MMM" }}</small>
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="empty-list">
            <span class="empty-icon peach"
              ><app-icon name="transactions"
            /></span>
            <div>
              <strong>Your next chapter starts here.</strong>
              <p>
                As you track your money, your recent transactions will appear
                here.
              </p>
            </div>
            <button
              class="button secondary small-button"
              (click)="e.open('transaction')"
            >
              Get started
            </button>
          </div>
        }
      </section>
      <section class="panel">
        <header class="panel-heading">
          <div>
            <h2>Plans with a purpose</h2>
            <p>A little structure for your spending.</p>
          </div>
          <a routerLink="/budgets" class="text-button">View all</a>
        </header>
        @if (s.budgets().length) {
          <div class="mini-budgets">
            @for (b of s.budgets().slice(0, 3); track b.id) {
              <div>
                <div class="budget-label">
                  <strong>{{ b.name }}</strong><span
                    >{{ b.spent | money: b.currency }}
                    <small>/ {{ b.amount | money: b.currency }}</small></span
                  >
                </div>
                <div class="progress-track">
                  <span
                    [class.over]="b.overspent"
                    [style.width.%]="percent(b.spent, b.amount)"
                  ></span>
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="budget-empty">
            <span class="empty-icon mint"><app-icon name="budgets" /></span
            ><strong>Give every rupee a direction.</strong>
            <p>Set a budget. Make space for your goals.</p>
            <button class="text-button" (click)="e.open('budget')">
              Create a budget
            </button>
          </div>
        }
      </section>
    </div>
    <div class="dashboard-lower">
      <section class="panel dashboard-cashflow">
        <header class="panel-heading">
          <div>
            <h2>A little financial perspective</h2>
            <p>Income and expenses, side by side.</p>
          </div>
          <a routerLink="/analytics" class="text-button">Explore</a>
        </header>
        @if (s.summary()?.dailyFinance?.length) {
          <app-chart
            [options]="financeOptions()"
            label="Income versus expenses in the selected period"
          />
        } @else {
          <div class="chart-empty">
            <app-icon name="analytics" />
            <p>Your income and expenses will bring this picture into focus.</p>
          </div>
        }
      </section>
      <section class="panel">
        <header class="panel-heading">
          <div>
            <h2>Good things, in progress</h2>
            <p>A little closer to what matters.</p>
          </div>
          <a routerLink="/goals" class="text-button">View goals</a>
        </header>
        @if (s.activeGoals().length) {
          <div class="dashboard-goals">
            @for (goal of s.activeGoals().slice(0, 3); track goal.id) {
              <div>
                <div class="budget-label">
                  <strong>{{ goal.name }}</strong
                  ><span
                    >{{ percent(goal.progress, goal.target).toFixed(0) }}%</span
                  >
                </div>
                <div class="progress-track">
                  <span
                    [style.width.%]="percent(goal.progress, goal.target)"
                  ></span>
                </div>
                <small
                  >{{ goal.progress }} / {{ goal.target }} {{ goal.unit }} · by
                  {{ goal.targetDate | date: "d MMM" }}</small
                >
              </div>
            }
          </div>
        } @else {
          <div class="budget-empty">
            <span class="empty-icon lavender"><app-icon name="goals" /></span
            ><strong>Something worth working towards.</strong>
            <p>Give an ambition a little direction.</p>
            <button class="text-button" (click)="e.open('goal')">
              Create a goal
            </button>
          </div>
        }
      </section>
    </div>
    <div class="intention-banner">
      <span class="intention-symbol">✦</span>
      <div>
        <strong>A meaningful life is built in the everyday.</strong
        ><span
          >You don’t have to optimize every minute. Just understand where it
          goes.</span
        >
      </div>
      <a routerLink="/goals" class="button secondary small-button"
        >Explore your goals</a
      >
    </div>`,
})
export class Dashboard {
  s = inject(Store);
  e = inject(Editor);
  firstName = computed(() => this.s.auth.user()?.name.split(" ")[0] || "there");
  accountCount = computed(
    () =>
      this.s.accounts().filter((a) => a.currency === this.s.currency()).length,
  );
  timeOptions = computed(() => timeChart(this.s.summary()));
  spendingOptions = computed(() => spendingChart(this.s.summary()));
  financeOptions = computed(() => financeChart(this.s.summary()));
  productive = computed(
    () => this.categorySeconds("Work") + this.categorySeconds("Learning"),
  );
  savingRate = computed(() => {
    const f = this.s.summary()?.financial;
    return f && Number(f.income) > 0
      ? Math.round((Number(f.savings) / Number(f.income)) * 100)
      : 0;
  });
  categorySeconds(name: string) {
    return (
      this.s.summary()?.timeCategories.find((c) => c.name === name)?.seconds ||
      0
    );
  }
  percent(value: number | string, target: number | string) {
    return Math.min(100, Math.max(0, (Number(value) / Number(target)) * 100));
  }
}
