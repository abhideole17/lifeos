import { Component, inject, signal } from "@angular/core";
import { ReactiveFormsModule, FormBuilder, Validators } from "@angular/forms";
import { Auth } from "../core/auth";
import { Icon } from "../shared/icon";
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, Icon],
  template: ` <main class="welcome">
    <section class="welcome-story">
      <a class="brand" href="/dashboard"
        ><span class="brand-mark">L<span></span></span>LIFEOS<span
          class="brand-period"
          >.</span
        ></a
      >
      <div class="story-copy">
        <span class="eyebrow light">TIME. MONEY. A LITTLE MORE INTENTION.</span>
        <h1>
          A life well spent<br />starts with<br /><em>a little clarity.</em>
        </h1>
        <p>
          Bring your days and your finances into focus.<br />Make more room for
          what matters to you.
        </p>
        <div class="story-pill">
          <app-icon name="time" /><span>Your time</span
          ><span class="pill-divider"></span><app-icon name="wallet" /><span
            >Your money</span
          ><span class="pill-divider"></span><app-icon name="goals" /><span
            >Your direction</span
          >
        </div>
      </div>
      <footer>Designed for your everyday. Built around you.</footer>
      <div class="orbit orbit-one"></div>
      <div class="orbit orbit-two"></div>
    </section>
    <section class="welcome-form">
      <div class="welcome-form-inner">
        <span class="eyebrow">YOUR PERSONAL OPERATING SYSTEM</span>
        <h2>
          {{ register() ? "A fresh perspective." : "Good to have you back." }}
        </h2>
        <p>
          {{
            register()
              ? "Start making sense of your time and money."
              : "A little check-in. A clearer day ahead."
          }}
        </p>
        <div class="auth-tabs">
          <button [class.active]="!register()" (click)="mode(false)">
            Sign in</button
          ><button [class.active]="register()" (click)="mode(true)">
            Create an account
          </button>
        </div>
        <form [formGroup]="form" (ngSubmit)="submit()">
          @if (register()) {
            <label
              >Your name<input
                formControlName="name"
                autocomplete="name"
                placeholder="What should we call you?"
            /></label>
          }
          <label
            >Email address<input
              type="email"
              formControlName="email"
              autocomplete="email"
              placeholder="you@example.com" /></label
          ><label
            >Password<input
              type="password"
              formControlName="password"
              [autocomplete]="register() ? 'new-password' : 'current-password'"
              placeholder="Enter your password"
          /></label>
          @if (register()) {
            <small>At least 12 characters. Your data stays yours.</small>
          }
          @if (submitted() && form.invalid) {
            <p class="field-error" role="alert">
              Enter a valid email{{
                register()
                  ? ", your name, and a password of 12–72 characters"
                  : " and password"
              }}.
            </p>
          }
          <button
            class="button primary auth-submit"
            [disabled]="busy()"
            type="submit"
          >
            {{
              busy()
                ? "One moment…"
                : register()
                  ? "Create your LIFEOS"
                  : "Sign in to LIFEOS"
            }}
          </button>
        </form>
        <div class="auth-assurance">
          <app-icon name="check" /> Private by design. No ads. No noise.
        </div>
      </div>
      <footer>Make every day a little more intentional.</footer>
    </section>
  </main>`,
})
export class Welcome {
  auth = inject(Auth);
  fb = inject(FormBuilder);
  register = signal(true);
  busy = signal(false);
  submitted = signal(false);
  form = this.fb.nonNullable.group({
    name: ["", Validators.required],
    email: ["", [Validators.required, Validators.email]],
    password: [
      "",
      [Validators.required, Validators.minLength(12), Validators.maxLength(72)],
    ],
  });
  mode(register: boolean) {
    this.register.set(register);
    this.submitted.set(false);
    this.form.controls.name.setValidators(
      register ? [Validators.required, Validators.maxLength(80)] : [],
    );
    this.form.controls.password.setValidators(
      register
        ? [
            Validators.required,
            Validators.minLength(12),
            Validators.maxLength(72),
          ]
        : [Validators.required, Validators.maxLength(72)],
    );
    this.form.controls.name.updateValueAndValidity();
    this.form.controls.password.updateValueAndValidity();
  }
  async submit() {
    this.submitted.set(true);
    if (this.form.invalid) return;
    this.busy.set(true);
    try {
      await this.auth.signIn(
        this.register() ? "register" : "login",
        this.form.getRawValue(),
      );
    } catch {
      /* Central interceptor displays the failure. */
    } finally {
      this.busy.set(false);
    }
  }
}
