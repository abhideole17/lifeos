import { inject, Injectable, signal } from "@angular/core";
import {
  HttpClient,
  HttpErrorResponse,
  HttpInterceptorFn,
} from "@angular/common/http";
import { catchError, throwError, firstValueFrom } from "rxjs";
@Injectable({ providedIn: "root" })
export class Notices {
  message = signal("");
  error = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;
  show(message: string, error = false) {
    this.message.set(message);
    this.error.set(error);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.message.set(""), error ? 10000 : 4000);
  }
}
export const errors: HttpInterceptorFn = (req, next) => {
  const notices = inject(Notices);
  return next(req).pipe(
    catchError((e: HttpErrorResponse) => {
      if (!(e.status === 401 && req.url.endsWith("/auth/me"))) {
        const fields = e.error?.fields as Record<string, string> | undefined;
        notices.show(
          e.status === 0
            ? "Cannot reach LIFEOS. Check your connection and retry."
            : fields
              ? Object.entries(fields)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(" · ")
              : e.error?.detail || "The request could not be completed.",
          true,
        );
      }
      return throwError(() => e);
    }),
  );
};
@Injectable({ providedIn: "root" })
export class Api {
  private http = inject(HttpClient);
  get<T>(path: string, params: Record<string, string | number> = {}) {
    return this.http.get<T>("/api" + path, { params });
  }
  post<T>(path: string, body: unknown) {
    return this.http.post<T>("/api" + path, body);
  }
  put<T>(path: string, body: unknown) {
    return this.http.put<T>("/api" + path, body);
  }
  delete(path: string, body?: unknown) {
    return this.http.delete("/api" + path, { body });
  }
  async download(
    path: string,
    filename: string,
    params: Record<string, string> = {},
  ) {
    const blob = await firstValueFrom(
      this.http.get("/api" + path, { params, responseType: "blob" }),
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  importCsv(content: string) {
    return this.http.post<{ processed: number }>(
      "/api/transactions/csv",
      content,
      { headers: { "Content-Type": "text/csv" } },
    );
  }
}
