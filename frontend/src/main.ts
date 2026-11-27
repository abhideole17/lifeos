import { bootstrapApplication } from "@angular/platform-browser";
import { provideRouter, withComponentInputBinding } from "@angular/router";
import {
  provideHttpClient,
  withInterceptors,
  withXsrfConfiguration,
} from "@angular/common/http";
import { Component, inject } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { routes } from "./app/routes";
import { errors, Notices } from "./app/core/api";
import { sessionExpiry } from "./app/core/auth";
import { EditorComponent } from "./app/shared/editor";
@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet, EditorComponent],
  template: `<router-outlet /><app-editor />
    @if (notices.message()) {
      <div
        class="toast"
        [class.toast-error]="notices.error()"
        role="status"
        aria-live="polite"
      >
        {{ notices.message()
        }}<button
          aria-label="Dismiss notification"
          (click)="notices.message.set('')"
        >
          ×
        </button>
      </div>
    }`,
})
class App {
  notices = inject(Notices);
}
bootstrapApplication(App, {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(
      withInterceptors([sessionExpiry, errors]),
      withXsrfConfiguration({
        cookieName: "XSRF-TOKEN",
        headerName: "X-XSRF-TOKEN",
      }),
    ),
  ],
}).catch((error) => console.error("LIFEOS could not start", error));
