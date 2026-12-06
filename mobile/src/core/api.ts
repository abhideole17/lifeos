export type Transport = (url: string, init?: RequestInit) => Promise<Response>;
export interface SessionStorage {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
  clear(): Promise<void>;
}
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Explicit encrypted cookie storage avoids depending on Android's process-local cookie jar. */
export class LifeosApi {
  private cookies: Record<string, string> = {};
  private ready: Promise<void>;
  private generation = 0;
  private writeQueue: Promise<unknown> = Promise.resolve();
  private storageQueue: Promise<unknown> = Promise.resolve();
  private base: string;
  private transport: Transport;
  private storage: SessionStorage;
  onExpired: () => void = () => {};
  constructor(base: string, transport: Transport, storage: SessionStorage) {
    const origin = new URL(base);
    if (
      origin.protocol !== "https:" ||
      origin.username ||
      origin.password ||
      origin.search ||
      origin.hash ||
      origin.pathname !== "/"
    ) {
      throw new Error(
        "The LIFEOS server must be an HTTPS origin without credentials or a path.",
      );
    }
    this.base = origin.origin;
    this.transport = transport;
    this.storage = storage;
    this.ready = storage.read().then((saved) => {
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.origin === this.base)
            for (const key of ["LIFEOS_SESSION", "XSRF-TOKEN"]) {
              if (
                typeof parsed.cookies?.[key] === "string" &&
                /^[A-Za-z0-9%_.~-]+$/.test(parsed.cookies[key])
              )
                this.cookies[key] = parsed.cookies[key];
            }
        } catch {
          /* Invalid persisted state starts signed out. */
        }
      }
    });
  }
  async clear() {
    await this.ready;
    this.generation++;
    this.cookies = {};
    await this.persist(null);
  }
  private persist(value: string | null) {
    const operation = () =>
      value === null ? this.storage.clear() : this.storage.write(value);
    const result = this.storageQueue.then(operation, operation);
    this.storageQueue = result.catch(() => {});
    return result;
  }
  async hasSession() {
    await this.ready;
    return Boolean(this.cookies.LIFEOS_SESSION);
  }
  async csrf() {
    await this.request("/auth/csrf");
  }
  async request<T = unknown>(
    path: string,
    method = "GET",
    body?: unknown,
  ): Promise<T> {
    const execute = () => this.perform<T>(path, method, body, true);
    if (method === "GET") return execute();
    // Serialize mutations so CSRF rotation and logout cannot race with other writes.
    const result = this.writeQueue.then(execute, execute);
    this.writeQueue = result.catch(() => {});
    return result;
  }
  private async perform<T>(
    path: string,
    method: string,
    body: unknown,
    refreshCsrf: boolean,
  ): Promise<T> {
    await this.ready;
    if (
      !path.startsWith("/") ||
      path.startsWith("//") ||
      path.split("?")[0].includes("://") ||
      path.split("?")[0].includes("..") ||
      /[\r\n]/.test(path)
    )
      throw new Error("Invalid API path.");
    if (method !== "GET" && !this.cookies["XSRF-TOKEN"])
      await this.perform("/auth/csrf", "GET", undefined, false);
    const epoch = this.generation;
    const controller = new AbortController();
    // Free Render cold starts can exceed a minute. Never automatically retry a network mutation.
    const timeout = setTimeout(() => controller.abort(), 180000);
    let response: Response;
    try {
      response = await this.transport(`${this.base}/api${path}`, {
        method,
        credentials: "omit",
        redirect: "error",
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(Object.keys(this.cookies).length
            ? {
                Cookie: Object.entries(this.cookies)
                  .map(([k, v]) => `${k}=${v}`)
                  .join("; "),
              }
            : {}),
          ...(method !== "GET" && this.cookies["XSRF-TOKEN"]
            ? { "X-XSRF-TOKEN": decodeURIComponent(this.cookies["XSRF-TOKEN"]) }
            : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      throw new ApiError(
        0,
        error instanceof Error && error.name === "AbortError"
          ? "The server took too long to respond. It may be waking up; please retry."
          : "Cannot reach LIFEOS. Check your connection. The free server can take a few minutes to wake up.",
      );
    } finally {
      clearTimeout(timeout);
    }
    if (epoch !== this.generation)
      throw new ApiError(401, "Your session changed. Please sign in again.");
    const headers = response.headers as Headers & {
      getSetCookie?: () => string[];
    };
    const setCookies =
      headers.getSetCookie?.() ??
      headers
        .get("set-cookie")
        ?.split(/,(?=\s*(?:LIFEOS_SESSION|XSRF-TOKEN)=)/) ??
      [];
    for (const cookie of setCookies) {
      const [pair] = cookie.trim().split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i);
      const value = pair.slice(i + 1);
      if (!["LIFEOS_SESSION", "XSRF-TOKEN"].includes(name)) continue;
      if (!value || /max-age=0(?:;|$)/i.test(cookie)) delete this.cookies[name];
      else if (/^[A-Za-z0-9%_.~-]+$/.test(value)) this.cookies[name] = value;
    }
    if (setCookies.length)
      await this.persist(
        JSON.stringify({ origin: this.base, cookies: this.cookies }),
      );
    if (response.status === 401 && !path.startsWith("/auth/")) {
      await this.clear();
      this.onExpired();
    }
    if (response.status === 403 && method !== "GET" && refreshCsrf) {
      await this.perform("/auth/csrf", "GET", undefined, false);
      return this.perform<T>(path, method, body, false);
    }
    const text = await response.text();
    if (epoch !== this.generation)
      throw new ApiError(401, "Your session changed. Please sign in again.");
    let result: unknown;
    try {
      result = text ? JSON.parse(text) : null;
    } catch {
      throw new ApiError(
        response.status,
        "The server returned an unexpected response. Please retry.",
      );
    }
    if (!response.ok) {
      const problem = result as {
        detail?: string;
        fields?: Record<string, string>;
      } | null;
      const message = problem?.fields
        ? Object.entries(problem.fields)
            .map(([k, v]) => `${k}: ${v}`)
            .join("\n")
        : problem?.detail;
      throw new ApiError(
        response.status,
        message || `The request could not be completed (${response.status}).`,
      );
    }
    return result as T;
  }
}
