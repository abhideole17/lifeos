import {
  Component,
  ElementRef,
  inject,
  effect,
  viewChild,
} from "@angular/core";
import { ReactiveFormsModule } from "@angular/forms";
import { DatePipe } from "@angular/common";
import { Editor } from "../core/editor";
import { Icon } from "./icon";
@Component({
  selector: "app-editor",
  standalone: true,
  imports: [ReactiveFormsModule, Icon, DatePipe],
  template: ` <dialog
    #dialog
    class="editor-dialog"
    aria-labelledby="editor-title"
    (cancel)="cancel($event)"
    (click)="backdrop($event)"
  >
    @if (e.state(); as state) {
      <form [formGroup]="e.form" (ngSubmit)="e.submit()">
        <header class="dialog-head">
          <div>
            <span class="eyebrow">A MORE INTENTIONAL EVERYDAY</span>
            <h2 id="editor-title">{{ state.title }}</h2>
            <p>{{ state.subtitle }}</p>
          </div>
          <button
            type="button"
            class="icon-button"
            aria-label="Close dialog"
            (click)="e.close()"
          >
            <app-icon name="close" />
          </button>
        </header>
        <div class="dialog-body">
          <div class="form-grid">
            @for (field of e.fields(); track field.key) {
              @if (e.show(field)) {
                <label
                  [class.full]="
                    field.type === 'textarea' ||
                    field.key === 'description' ||
                    field.key === 'name'
                  "
                >
                  <span
                    >{{ field.label }}
                    @if (!field.required) {
                      <small>Optional</small>
                    }
                  </span>
                  @switch (field.type) {
                    @case ("select") {
                      <select [formControlName]="field.key">
                        @for (opt of field.options; track opt.value) {
                          <option [value]="opt.value">{{ opt.label }}</option>
                        }
                      </select>
                    }
                    @case ("textarea") {
                      <textarea
                        rows="3"
                        [formControlName]="field.key"
                        [attr.maxlength]="field.max"
                      ></textarea>
                    }
                    @default {
                      <input
                        [type]="
                          field.type === 'number'
                            ? 'text'
                            : field.type || 'text'
                        "
                        [formControlName]="field.key"
                        [attr.inputmode]="
                          field.type === 'number' ? 'decimal' : null
                        "
                        [attr.min]="field.min"
                        [attr.maxlength]="field.max"
                      />
                    }
                  }
                  @if (field.help) {
                    <small>{{ field.help }}</small>
                  }
                  @if (
                    e.form.controls[field.key].touched &&
                    e.form.controls[field.key].invalid
                  ) {
                    <small class="field-error"
                      >Enter a valid {{ field.label.toLowerCase() }}.</small
                    >
                  }
                </label>
              }
            }
          </div>
          @if (state.kind === "progress" && e.history().length) {
            <div class="history">
              <h3>Progress history</h3>
              @for (item of e.history(); track item["id"]) {
                <div>
                  <strong>{{ item["value"] }}</strong
                  ><span>{{ item["note"] }}</span
                  ><small>{{
                    str(item["recorded_at"]) | date: "mediumDate"
                  }}</small>
                </div>
              }
            </div>
          }
        </div>
        <footer class="dialog-foot">
          <button
            type="button"
            class="button secondary"
            (click)="e.close()"
            [disabled]="e.saving()"
          >
            Cancel</button
          ><button type="submit" class="button primary" [disabled]="e.saving()">
            {{
              e.saving()
                ? "Saving…"
                : state.kind === "start"
                  ? "Start timer"
                  : "Save changes"
            }}
          </button>
        </footer>
      </form>
    }
  </dialog>`,
})
export class EditorComponent {
  e = inject(Editor);
  dialog = viewChild<ElementRef<HTMLDialogElement>>("dialog");
  constructor() {
    effect(() => {
      const open = !!this.e.state();
      const dialog = this.dialog()?.nativeElement;
      if (!dialog) return;
      if (open && !dialog.open) dialog.showModal();
      else if (!open && dialog.open) dialog.close();
    });
  }
  cancel(event: Event) {
    event.preventDefault();
    this.e.close();
  }
  backdrop(event: MouseEvent) {
    if (event.target === this.dialog()?.nativeElement) {
      const rect = this.dialog()!.nativeElement.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        this.e.close();
    }
  }
  str(value: unknown) {
    return String(value || "");
  }
}
