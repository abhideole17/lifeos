import { TestBed } from "@angular/core/testing";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import {
  provideHttpClientTesting,
  HttpTestingController,
} from "@angular/common/http/testing";
import { Api, errors, Notices } from "./api";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
describe("API and centralized errors", () => {
  let api: Api;
  let http: HttpTestingController;
  let notices: Notices;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errors])),
        provideHttpClientTesting(),
      ],
    });
    api = TestBed.inject(Api);
    http = TestBed.inject(HttpTestingController);
    notices = TestBed.inject(Notices);
  });
  afterEach(() => http.verify());
  it("passes filter values as encoded query parameters", () => {
    api.get("/transactions", { q: "rent & utilities", page: 2 }).subscribe();
    const req = http.expectOne((r) => r.url === "/api/transactions");
    expect(req.request.params.get("q")).toBe("rent & utilities");
    expect(req.request.params.get("page")).toBe("2");
    req.flush({ items: [] });
  });
  it("makes field validation errors actionable", () => {
    api.post("/transactions", {}).subscribe({ error: () => {} });
    http
      .expectOne("/api/transactions")
      .flush(
        { fields: { amount: "must be positive" } },
        { status: 400, statusText: "Bad Request" },
      );
    expect(notices.message()).toBe("amount: must be positive");
    expect(notices.error()).toBe(true);
  });
  it("does not turn unauthenticated initialization into an alarming toast", () => {
    api.get("/auth/me").subscribe({ error: () => {} });
    http
      .expectOne("/api/auth/me")
      .flush(
        { detail: "Please sign in" },
        { status: 401, statusText: "Unauthorized" },
      );
    expect(notices.message()).toBe("");
  });
  it("keeps storage errors visible to the user", () => {
    api.get("/accounts").subscribe({ error: () => {} });
    http
      .expectOne("/api/accounts")
      .flush(
        { detail: "Storage is temporarily unavailable" },
        { status: 503, statusText: "Unavailable" },
      );
    expect(notices.message()).toContain("Storage");
  });
});
