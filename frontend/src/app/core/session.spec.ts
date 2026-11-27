import { TestBed } from "@angular/core/testing";
import { signal } from "@angular/core";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import {
  provideHttpClientTesting,
  HttpTestingController,
} from "@angular/common/http/testing";
import { Router } from "@angular/router";
import { NEVER } from "rxjs";
import { describe, it, expect, vi } from "vitest";
import { Auth, sessionExpiry } from "./auth";
import { Api, Notices } from "./api";
import { Store } from "./store";
describe("Client identity boundaries", () => {
  it("returns an expired session to sign-in", () => {
    const user = signal({ id: "previous-user" });
    const navigateByUrl = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([sessionExpiry])),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { user } },
        { provide: Router, useValue: { navigateByUrl } },
      ],
    });
    TestBed.inject(Api)
      .get("/accounts")
      .subscribe({ error: () => {} });
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne("/api/accounts")
      .flush(
        { detail: "expired" },
        { status: 401, statusText: "Unauthorized" },
      );
    expect(user()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith("/welcome");
    http.verify();
  });
  it("clears previous workspace data before a new account can load", () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: Api, useValue: { get: () => NEVER } },
        {
          provide: Auth,
          useValue: {
            user: () => ({
              id: "next-user",
              currency: "INR",
              timezone: "Asia/Kolkata",
            }),
          },
        },
        { provide: Notices, useValue: { show: vi.fn() } },
      ],
    });
    const store = TestBed.inject(Store);
    store.accounts.set([
      {
        id: "private",
        name: "Old account",
        type: "BANK",
        currency: "INR",
        openingBalance: "1000.00",
        balance: "1000.00",
      },
    ]);
    store.query.set("private previous search");
    store.initialize();
    expect(store.accounts()).toEqual([]);
    expect(store.summary()).toBeNull();
    expect(store.transactions().items).toEqual([]);
    expect(store.query()).toBe("");
  });
});
