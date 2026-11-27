import { Component, inject } from "@angular/core";
import { DatePipe } from "@angular/common";
import { Store } from "../core/store";
import { Editor } from "../core/editor";
import { Money } from "../shared/format";
import { Icon } from "../shared/icon";
@Component({
  standalone: true,
  imports: [DatePipe, Money, Icon],
  template: ` <section class="page-heading">
      <div>
        <span class="eyebrow">LESS GUESSWORK. MORE PEACE OF MIND.</span>
        <h1>A plan for your money<span class="accent">.</span></h1>
        <p>Spend on the things you love. Leave room for the things ahead.</p>
      </div>
      <button class="button primary" (click)="e.open('budget')">
        <app-icon name="plus" />Create budget
      </button>
    </section>
    @if (s.budgets().length) {
      <div class="planning-grid">
        @for (b of s.budgets(); track b.id) {
          <article class="panel budget-card">
            <div class="planning-card-top">
              <span
                class="category-icon"
                [style.background]="(b.color || '#6c5ce7') + '16'"
                [style.color]="b.color || '#6c5ce7'"
                ><app-icon name="budgets"
              /></span>
              <div class="row-actions">
                <button
                  class="icon-button"
                  aria-label="Edit budget"
                  (click)="e.open('budget', b)"
                >
                  <app-icon name="edit" /></button
                ><button
                  class="icon-button danger-hover"
                  aria-label="Delete budget"
                  (click)="s.remove('budgets', b.id, b.name)"
                >
                  <app-icon name="trash" />
                </button>
              </div>
            </div>
            <h2>{{ b.name }}</h2>
            <p>
              {{ b.category || "All expense categories" }} · {{ b.currency }}
            </p>
            <div class="budget-amount">
              <strong>{{ b.spent | money: b.currency }}</strong
              ><span>of {{ b.amount | money: b.currency }}</span>
            </div>
            <div class="progress-track">
              <span
                [style.width.%]="percent(b.spent, b.amount)"
                [class.over]="b.overspent"
                [class.warning]="b.nearLimit && !b.overspent"
              ></span>
            </div>
            <div class="budget-remaining" [class.negative]="b.overspent">
              <strong
                >{{ b.remaining | money: b.currency }}
                {{ b.overspent ? "over budget" : "left to spend" }}</strong
              ><span>{{ round(ratio(b.spent, b.amount) * 100) }}%</span>
            </div>
            <div class="budget-period">
              {{ b.startDate | date: "d MMM" }} –
              {{ b.endDate | date: "d MMM y"
              }}<small
                >Previous equal period:
                {{ b.previousSpent | money: b.currency }}</small
              >
            </div>
            @if (b.nearLimit) {
              <div class="budget-alert">
                <app-icon name="info" />{{
                  b.overspent
                    ? "You’ve gone beyond this plan. A good moment to review."
                    : "You’ve used most of this budget. Keep an eye on the rest."
                }}
              </div>
            }
          </article>
        }
      </div>
    } @else {
      <section class="panel large-empty">
        <span class="empty-icon mint"><app-icon name="budgets" /></span>
        <h2>A little planning goes a long way.</h2>
        <p>
          Make a monthly plan or choose your own dates.<br />We’ll keep track of
          the spending for you.
        </p>
        <button class="button primary" (click)="e.open('budget')">
          Create your first budget
        </button>
      </section>
    }
    <div class="subtle-note">
      <app-icon name="info" />Budgets count expenses in their own currency.
      Transfers stay out of your spending totals.
    </div>`,
})
export class Budgets {
  s = inject(Store);
  e = inject(Editor);
  percent(a: number | string, b: number | string) {
    return Math.min(100, Math.max(0, (Number(a) / Number(b)) * 100));
  }
  ratio(a: string, b: string) {
    return Number(a) / Number(b);
  }
  round = Math.round;
}
@Component({
  standalone: true,
  imports: [DatePipe, Icon],
  template: ` <section class="page-heading">
      <div>
        <span class="eyebrow">A LITTLE DIRECTION CHANGES EVERYTHING</span>
        <h1>Make space for what’s next<span class="accent">.</span></h1>
        <p>Your ambitions, broken into everyday progress.</p>
      </div>
      <button class="button primary" (click)="e.open('goal')">
        <app-icon name="plus" />Create goal
      </button>
    </section>
    @if (s.goals().length) {
      <div class="planning-grid">
        @for (g of s.goals(); track g.id) {
          <article class="panel goal-card">
            <div class="planning-card-top">
              <span
                class="category-icon"
                [class.mint]="g.type === 'FINANCIAL'"
                [class.lavender]="g.type !== 'FINANCIAL'"
                ><app-icon
                  [name]="
                    g.type === 'FINANCIAL'
                      ? 'wallet'
                      : g.type === 'PRODUCTIVITY'
                        ? 'time'
                        : 'goals'
                  " /></span
              ><span
                class="category-tag"
                [class.completed]="g.status === 'COMPLETED'"
                >{{ g.status.toLowerCase() }}</span
              >
            </div>
            <span class="eyebrow">{{ g.type }}</span>
            <h2>{{ g.name }}</h2>
            <p>{{ g.description || "One small step at a time." }}</p>
            <div class="goal-progress">
              <strong
                >{{ g.progress
                }}<small> / {{ g.target }} {{ g.unit }}</small></strong
              ><span>{{ round(ratio(g.progress, g.target) * 100) }}%</span>
            </div>
            <div class="progress-track">
              <span
                [style.width.%]="percent(g.progress, g.target)"
                [class.complete]="g.status === 'COMPLETED'"
              ></span>
            </div>
            <div class="goal-due">
              <app-icon name="calendar" />{{ g.startDate | date: "d MMM" }} –
              {{ g.targetDate | date: "d MMM y" }}
            </div>
            <div class="goal-footer">
              <button
                class="button secondary small-button"
                (click)="e.open('progress', g)"
              >
                Update progress
              </button>
              <div class="row-actions">
                <button
                  class="icon-button"
                  aria-label="Edit goal"
                  (click)="e.open('goal', g)"
                >
                  <app-icon name="edit" /></button
                ><button
                  class="icon-button danger-hover"
                  aria-label="Delete goal"
                  (click)="s.remove('goals', g.id, g.name)"
                >
                  <app-icon name="trash" />
                </button>
              </div>
            </div>
          </article>
        }
      </div>
    } @else {
      <section class="panel large-empty">
        <span class="empty-icon lavender"><app-icon name="goals" /></span>
        <h2>What would you like to make room for?</h2>
        <p>
          A new skill. A rainy-day fund. A healthier routine.<br />Give it a
          name, a target, and a little intention.
        </p>
        <button class="button primary" (click)="e.open('goal')">
          Create your first goal
        </button>
      </section>
    }
    <div class="subtle-note">
      <app-icon name="info" />Link activities and transactions to your goals.
      See their time and money allocation in Analytics.
    </div>`,
})
export class Goals {
  s = inject(Store);
  e = inject(Editor);
  percent(a: number | string, b: number | string) {
    return Math.min(100, Math.max(0, (Number(a) / Number(b)) * 100));
  }
  ratio(a: string, b: string) {
    return Number(a) / Number(b);
  }
  round = Math.round;
}
