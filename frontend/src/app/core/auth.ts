import { Injectable, inject, signal } from "@angular/core";
import { Router, CanActivateFn } from "@angular/router";
import { firstValueFrom, catchError, throwError } from "rxjs";
import { HttpErrorResponse, HttpInterceptorFn } from "@angular/common/http";
import { Api } from "./api";
import { User } from "./models";
@Injectable({ providedIn: "root" })
export class Auth {
  private api = inject(Api);
  private router = inject(Router);
  user = signal<User | null>(null);
  private initialized = false;
  async initialize() {
    if (this.initialized) return;
    try {
      await firstValueFrom(this.api.get("/auth/csrf"));
      this.setUser(await firstValueFrom(this.api.get<User>("/auth/me")));
    } catch {
      this.user.set(null);
    }
    this.initialized = true;
  }
  async signIn(mode: string, body: unknown) {
    await firstValueFrom(this.api.get("/auth/csrf"));
    const user = await firstValueFrom(
      this.api.post<User>("/auth/" + mode, body),
    );
    this.setUser(user);
    await this.router.navigateByUrl("/dashboard");
  }
  async logout() {
    try {
      await firstValueFrom(this.api.post("/auth/logout", {}));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) return;
    }
    this.user.set(null);
    await this.router.navigateByUrl("/welcome");
  }
  setUser(user: User) {
    this.user.set(user);
    this.theme(user.theme);
  }
  theme(theme: string) {
    document.documentElement.dataset["theme"] =
      theme === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : theme;
  }
}
export const sessionExpiry: HttpInterceptorFn = (request, next) => {
  const auth = inject(Auth);
  const router = inject(Router);
  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if (
        error.status === 401 &&
        !request.url.includes("/auth/") &&
        auth.user()
      ) {
        auth.user.set(null);
        void router.navigateByUrl("/welcome");
      }
      return throwError(() => error);
    }),
  );
};
export const authenticated: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.initialize();
  return auth.user() ? true : router.createUrlTree(["/welcome"]);
};
