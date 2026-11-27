import { Component, inject, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { firstValueFrom } from "rxjs";
import { Router } from "@angular/router";
import { Store } from "../core/store";
import { Editor } from "../core/editor";
import { User } from "../core/models";
import { Icon } from "../shared/icon";
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, Icon],
  template: ` <section class="page-heading">
      <div>
        <span class="eyebrow">A SPACE THAT FEELS LIKE YOU</span>
        <h1>Your everyday, your way<span class="accent">.</span></h1>
        <p>A few preferences. A more personal perspective.</p>
      </div>
    </section>
    <div class="settings-layout">
      <section class="panel">
        <header class="panel-heading">
          <div>
            <h2>Your profile & preferences</h2>
            <p>Make LIFEOS work around your life.</p>
          </div>
        </header>
        <form [formGroup]="form" (ngSubmit)="save()" class="settings-form">
          <div class="form-grid">
            <label class="full"
              >Your name<input
                formControlName="name"
                autocomplete="name"
                maxlength="80" /></label
            ><label class="full"
              >Email address<input
                [value]="s.auth.user()?.email"
                disabled
                type="email"
              /><small>Your sign-in email.</small></label
            ><label
              >Report timezone<select formControlName="timezone">
                @for (zone of zones; track zone) {
                  <option>{{ zone }}</option>
                }</select
              ><small>Controls date boundaries for time reports.</small></label
            ><label
              >Default currency<input
                formControlName="currency"
                maxlength="3"
              /><small
                >Existing accounts keep their own currencies.</small
              ></label
            ><label class="full"
              >Appearance<select formControlName="theme">
                <option value="system">Match my device</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select></label
            >
          </div>
          <button class="button primary" [disabled]="busy() || form.invalid">
            {{ busy() ? "Saving…" : "Save preferences" }}
          </button>
        </form>
      </section>
      <div class="settings-side">
        <section class="panel">
          <header class="panel-heading">
            <div>
              <h2>Your categories</h2>
              <p>Organize things your own way.</p>
            </div>
            <button
              class="icon-button"
              aria-label="Create category"
              (click)="e.open('category')"
            >
              <app-icon name="plus" />
            </button>
          </header>
          <div class="category-cloud">
            @for (c of s.categories(); track c.id) {
              <span
                class="category-tag"
                [style.color]="c.color"
                [style.background]="c.color + '14'"
                >{{ c.name }}<small>{{ c.kind.toLowerCase() }}</small></span
              >
            }
          </div>
          <button class="text-button category-add" (click)="e.open('category')">
            Add a custom category
          </button>
        </section>
        <section class="panel data-panel">
          <span class="empty-icon mint"><app-icon name="download" /></span>
          <h2>Your data belongs to you.</h2>
          <p>
            Download your complete record: accounts, transactions, time,
            budgets, and goals.
          </p>
          <button class="button secondary" (click)="exportData()">
            Export my data
          </button>
        </section>
      </div>
    </div>
    <section class="panel danger-zone">
      <div>
        <h2>Delete your account</h2>
        <p>Permanently delete your account and all associated records.</p>
      </div>
      <button class="button danger" (click)="deleting.set(!deleting())">
        Delete account
      </button>
      @if (deleting()) {
        <div class="delete-confirm">
          <label
            >Confirm your password<input
              #password
              type="password"
              autocomplete="current-password" /></label
          ><button
            class="button danger"
            [disabled]="busy()"
            (click)="deleteAccount(password.value)"
          >
            Permanently delete everything</button
          ><button class="button secondary" (click)="deleting.set(false)">
            Cancel
          </button>
        </div>
      }
    </section>`,
})
export class Settings {
  s = inject(Store);
  e = inject(Editor);
  fb = inject(FormBuilder);
  router = inject(Router);
  busy = signal(false);
  deleting = signal(false);
  zones = [
    ...new Set([
      this.s.auth.user()?.timezone || "Asia/Kolkata",
      ...Intl.supportedValuesOf("timeZone"),
    ]),
  ].sort();
  form = this.fb.nonNullable.group({
    name: [
      this.s.auth.user()?.name || "",
      [Validators.required, Validators.maxLength(80)],
    ],
    timezone: [
      this.s.auth.user()?.timezone || "Asia/Kolkata",
      Validators.required,
    ],
    currency: [
      this.s.auth.user()?.currency || "INR",
      [Validators.required, Validators.pattern(/^[A-Za-z]{3}$/)],
    ],
    theme: [this.s.auth.user()?.theme || "system", Validators.required],
  });
  async save() {
    if (this.form.invalid) return;
    this.busy.set(true);
    try {
      this.s.auth.setUser(
        await firstValueFrom(
          this.s.api.put<User>("/profile", this.form.getRawValue()),
        ),
      );
      this.s.currency.set(this.s.auth.user()!.currency);
      this.s.notices.show("Your space, a little more you.");
      await this.s.refresh();
    } catch {
      /* Central interceptor displays the failure. */
    } finally {
      this.busy.set(false);
    }
  }
  async exportData() {
    try {
      await this.s.api.download("/profile/export", "lifeos-data.json");
    } catch {
      /* Central interceptor displays the failure. */
    }
  }
  async deleteAccount(password: string) {
    if (
      !password ||
      !confirm(
        "Permanently delete all your LIFEOS data? This cannot be undone.",
      )
    )
      return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.s.api.delete("/profile", { password }));
      this.s.auth.user.set(null);
      await this.router.navigateByUrl("/welcome");
      this.s.notices.show(
        "Your account and personal records have been deleted.",
      );
    } catch {
      /* Central interceptor displays the failure. */
    } finally {
      this.busy.set(false);
    }
  }
}
