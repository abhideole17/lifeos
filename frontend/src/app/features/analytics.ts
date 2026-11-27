import { Component, inject, computed } from "@angular/core";
import { Store } from "../core/store";
import { Chart } from "../shared/chart";
import { Money, Duration } from "../shared/format";
import { Icon } from "../shared/icon";
import {
  financeChart,
  timeChart,
  spendingChart,
} from "../shared/chart-options";
@Component({
  standalone: true,
  imports: [Chart, Money, Duration, Icon],
  template: ` <section class="page-heading">
      <div>
        <span class="eyebrow">TURN AWARENESS INTO DIRECTION</span>
        <h1>The bigger picture<span class="accent">.</span></h1>
        <p>Patterns in your time and money. Perspective for what comes next.</p>
      </div>
      <span class="tag"
        ><app-icon name="analytics" />From your actual records</span
      >
    </section>
    <div class="metric-grid">
      <article class="metric">
        <div class="metric-label">
          Income
          <span class="metric-icon mint"><app-icon name="briefcase" /></span>
        </div>
        <strong>{{
          s.summary()?.financial?.income | money: s.currency()
        }}</strong
        ><small class="metric-caption"
          >Previous period:
          {{
            s.summary()?.previousFinancial?.income | money: s.currency()
          }}</small
        >
      </article>
      <article class="metric">
        <div class="metric-label">
          Expenses
          <span class="metric-icon peach"><app-icon name="wallet" /></span>
        </div>
        <strong>{{
          s.summary()?.financial?.expenses | money: s.currency()
        }}</strong
        ><small class="metric-caption"
          >Previous period:
          {{
            s.summary()?.previousFinancial?.expenses | money: s.currency()
          }}</small
        >
      </article>
      <article class="metric">
        <div class="metric-label">
          Savings rate
          <span class="metric-icon lavender"><app-icon name="trend" /></span>
        </div>
        <strong>{{ rate() }}<span class="metric-unit">%</span></strong
        ><small class="metric-caption"
          >Income less expenses, divided by income</small
        >
      </article>
      <article class="metric">
        <div class="metric-label">
          Outstanding credit debt
          <span class="metric-icon blue"><app-icon name="wallet" /></span>
        </div>
        <strong>{{ s.summary()?.debt | money: s.currency() }}</strong
        ><small class="metric-caption"
          >Negative credit card balances, today</small
        >
      </article>
    </div>
    <div class="analytics-grid">
      <section class="panel">
        <header class="panel-heading">
          <div>
            <h2>Money in, money out</h2>
            <p>Daily income and expenses · {{ s.currency() }}</p>
          </div>
        </header>
        @if (s.summary()?.dailyFinance?.length) {
          <app-chart
            [options]="financeOptions()"
            label="Daily income compared with expenses"
          />
        } @else {
          <div class="chart-empty">
            <app-icon name="analytics" />
            <p>Record transactions to discover financial trends.</p>
          </div>
        }
      </section>
      <section class="panel">
        <header class="panel-heading">
          <div>
            <h2>Your daily rhythm</h2>
            <p>Tracked time across the selected period.</p>
          </div>
        </header>
        @if (s.summary()?.trackedSeconds) {
          <app-chart [options]="timeOptions()" label="Tracked time by date" />
        } @else {
          <div class="chart-empty">
            <app-icon name="time" />
            <p>Your activity history will bring this view to life.</p>
          </div>
        }
      </section>
    </div>
    <div class="analytics-grid">
      <section class="panel">
        <header class="panel-heading">
          <div>
            <h2>Time, by intention</h2>
            <p>
              {{ s.summary()?.trackedSeconds | duration }} tracked ·
              {{ s.summary()?.untrackedSeconds | duration }} untracked
            </p>
          </div>
        </header>
        <div class="allocation-list">
          @for (c of s.summary()?.timeCategories; track c.name) {
            <div class="allocation-row">
              <div>
                <span class="legend-dot" [style.background]="c.color"></span
                ><strong>{{ c.name }}</strong
                ><span>{{ c.seconds | duration }}</span>
              </div>
              <div class="progress-track">
                <span
                  [style.background]="c.color"
                  [style.width.%]="
                    (c.seconds / (s.summary()?.trackedSeconds || 1)) * 100
                  "
                ></span>
              </div>
            </div>
          } @empty {
            <p class="muted">
              Time categories appear after your first activity.
            </p>
          }
        </div>
      </section>
      <section class="panel">
        <header class="panel-heading">
          <div>
            <h2>Spending breakdown</h2>
            <p>Only expenses, in {{ s.currency() }}.</p>
          </div>
        </header>
        <div class="allocation-list">
          @for (c of s.summary()?.spendingCategories; track c.name) {
            <div class="allocation-row">
              <div>
                <span class="legend-dot" [style.background]="c.color"></span
                ><strong>{{ c.name }}</strong
                ><span>{{ c.amount | money: s.currency() }}</span>
              </div>
              <div class="progress-track">
                <span
                  [style.background]="c.color"
                  [style.width.%]="
                    percent(c.amount, s.summary()?.financial?.expenses || 1)
                  "
                ></span>
              </div>
            </div>
          } @empty {
            <p class="muted">Add expenses to see your category breakdown.</p>
          }
        </div>
      </section>
    </div>
    <section class="panel allocation-panel">
      <header class="panel-heading">
        <div>
          <h2>Your goals, in time and money</h2>
          <p>
            Linked resources in the selected period. Progress is your recorded
            total.
          </p>
        </div>
      </header>
      @if (s.summary()?.goalAllocation?.length) {
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Goal</th>
                <th>Time invested</th>
                <th>Money spent</th>
                <th>Recorded progress</th>
              </tr>
            </thead>
            <tbody>
              @for (g of s.summary()?.goalAllocation; track g.id) {
                <tr>
                  <td>
                    <strong>{{ g.name }}</strong>
                  </td>
                  <td>{{ g.seconds | duration }}</td>
                  <td>{{ g.spent | money: s.currency() }}</td>
                  <td>{{ g.progress }} / {{ g.target }} {{ g.unit }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <div class="compact-empty">
          <app-icon name="goals" />
          <p>
            Link a goal when adding activities or transactions to see their
            connection here.
          </p>
        </div>
      }
    </section>
    <section class="panel allocation-panel">
      <header class="panel-heading">
        <div>
          <h2>Planned and actual focus</h2>
          <p>
            Productivity goals measured in hours. Each plan uses its own full
            date window.
          </p>
        </div>
      </header>
      <div class="allocation-list">
        @for (plan of s.summary()?.timePlans; track plan.id) {
          <div class="allocation-row">
            <div>
              <strong>{{ plan.name }}</strong
              ><span
                >{{ plan.actualSeconds | duration }} /
                {{ plan.plannedSeconds | duration }} planned</span
              >
            </div>
            <div class="progress-track">
              <span
                [style.width.%]="
                  percent(plan.actualSeconds, plan.plannedSeconds)
                "
              ></span>
            </div>
          </div>
        } @empty {
          <p class="muted">
            Create a productivity goal with the unit “hours”, then link your
            activities to compare your plan with actual focus.
          </p>
        }
      </div>
    </section>
    <section class="panel allocation-panel">
      <header class="panel-heading">
        <div>
          <h2>Recurring patterns</h2>
          <p>
            Matching expense descriptions across more than one month in this
            report.
          </p>
        </div>
      </header>
      <div class="allocation-list">
        @for (r of s.summary()?.recurringExpenses; track r.description) {
          <div class="budget-label">
            <strong>{{ r.description }}</strong
            ><span
              >{{ r.occurrences }} records ·
              {{ r.amount | money: s.currency() }}</span
            >
          </div>
        } @empty {
          <p class="muted">No repeating monthly patterns in this period yet.</p>
        }
      </div>
    </section>
    <div class="subtle-note">
      <app-icon name="info" />Insights are calculated from your records.
      Different currencies are reported separately, without estimated exchange
      rates.
    </div>`,
})
export class Analytics {
  s = inject(Store);
  financeOptions = computed(() => financeChart(this.s.summary()));
  timeOptions = computed(() => timeChart(this.s.summary()));
  spendingOptions = computed(() => spendingChart(this.s.summary()));
  percent(a: number | string, b: number | string) {
    return Math.min(100, Math.max(0, (Number(a) / Number(b)) * 100));
  }
  rate = computed(() => {
    const f = this.s.summary()?.financial;
    return f && Number(f.income) > 0
      ? Math.round((Number(f.savings) / Number(f.income)) * 100)
      : 0;
  });
}
