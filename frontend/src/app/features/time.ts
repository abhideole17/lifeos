import { Component, inject } from "@angular/core";
import { DatePipe } from "@angular/common";
import { Store } from "../core/store";
import { Editor } from "../core/editor";
import { Icon } from "../shared/icon";
import { Duration } from "../shared/format";
@Component({
  standalone: true,
  imports: [DatePipe, Icon, Duration],
  template: ` <section class="page-heading">
      <div>
        <span class="eyebrow">MAKE TIME FOR WHAT MATTERS</span>
        <h1>Your days, with intention<span class="accent">.</span></h1>
        <p>A little awareness of where your hours go.</p>
      </div>
      <div class="heading-actions">
        <button class="button secondary" (click)="e.open('activity')">
          <app-icon name="plus" />Log time</button
        ><button
          class="button primary"
          (click)="e.open('start')"
          [disabled]="!!s.active()"
        >
          <app-icon name="play" />Start activity
        </button>
      </div>
    </section>
    <div class="metric-grid three">
      <article class="metric">
        <div class="metric-label">Time tracked <app-icon name="time" /></div>
        <strong>{{ s.summary()?.trackedSeconds | duration }}</strong
        ><span class="metric-caption"
          >Every recorded interval, accounted for</span
        >
      </article>
      <article class="metric">
        <div class="metric-label">Untracked time <app-icon name="moon" /></div>
        <strong>{{ s.summary()?.untrackedSeconds | duration }}</strong
        ><span class="metric-caption"
          >Elapsed time outside your recorded activities</span
        >
      </article>
      <article class="metric">
        <div class="metric-label">
          Activities recorded <app-icon name="check" />
        </div>
        <strong>{{ s.activities().total }}</strong
        ><span class="metric-caption">In the selected date range</span>
      </article>
    </div>
    <section class="panel">
      <header class="panel-heading">
        <div>
          <h2>Your activity timeline</h2>
          <p>
            Times shown in your device’s timezone. Reports use
            {{ s.auth.user()?.timezone }}.
          </p>
        </div>
        <select
          aria-label="Activity category"
          [value]="s.activityCategory()"
          (change)="filter($event)"
        >
          <option value="">All categories</option>
          @for (c of s.categories(); track c.id) {
            @if (c.kind === "TIME") {
              <option [value]="c.id">{{ c.name }}</option>
            }
          }
        </select>
      </header>
      @if (s.activities().items.length) {
        <div class="timeline">
          @for (a of s.activities().items; track a.id) {
            <article class="timeline-item">
              <div class="timeline-time">
                <strong>{{ a.startedAt | date: "h:mm a" }}</strong
                ><small>{{ a.startedAt | date: "d MMM" }}</small>
              </div>
              <span class="timeline-dot" [style.background]="a.color"></span>
              <div class="timeline-content">
                <h3>{{ a.description }}</h3>
                <div>
                  <span
                    class="category-tag"
                    [style.color]="a.color"
                    [style.background]="a.color + '15'"
                    >{{ a.category }}</span
                  ><small
                    >{{ a.status.toLowerCase() }}
                    @if (a.endedAt) {
                      · ended {{ a.endedAt | date: "d MMM, h:mm a" }}
                    }
                  </small>
                </div>
                @if (a.notes) {
                  <p>{{ a.notes }}</p>
                }
              </div>
              <strong class="activity-duration">{{
                a.seconds | duration
              }}</strong>
              <div class="row-actions">
                @if (a.status === "COMPLETED") {
                  <button
                    class="icon-button"
                    aria-label="Edit activity"
                    (click)="e.open('activity', a)"
                  >
                    <app-icon name="edit" /></button
                  ><button
                    class="icon-button danger-hover"
                    aria-label="Delete activity"
                    (click)="s.remove('activities', a.id, a.description)"
                  >
                    <app-icon name="trash" />
                  </button>
                }
              </div>
            </article>
          }
        </div>
        <div class="pagination">
          <span>{{ s.activities().total }} activities</span
          ><button
            class="button secondary small-button"
            [disabled]="!s.activities().page"
            (click)="s.loadActivities(s.activities().page - 1)"
          >
            Previous</button
          ><button
            class="button secondary small-button"
            [disabled]="(s.activities().page + 1) * 25 >= s.activities().total"
            (click)="s.loadActivities(s.activities().page + 1)"
          >
            Next
          </button>
        </div>
      } @else {
        <div class="large-empty">
          <span class="empty-icon lavender"><app-icon name="time" /></span>
          <h2>A day is made of little moments.</h2>
          <p>
            Start a timer or log a past activity.<br />You’ll soon see where
            your time goes.
          </p>
          <button
            class="button primary"
            (click)="e.open('start')"
            [disabled]="!!s.active()"
          >
            <app-icon name="play" />Start your first activity
          </button>
        </div>
      }
    </section>
    <div class="subtle-note">
      <app-icon name="info" />Timers are saved on the server. You can close this
      tab and pick up where you left off.
    </div>`,
})
export class TimeTracking {
  s = inject(Store);
  e = inject(Editor);
  filter(event: Event) {
    this.s.activityCategory.set((event.target as HTMLSelectElement).value);
    void this.s.loadActivities();
  }
}
