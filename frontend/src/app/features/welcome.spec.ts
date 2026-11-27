import { TestBed } from "@angular/core/testing";
import { Welcome } from "./welcome";
import { Auth } from "../core/auth";
import { describe, it, expect, beforeEach, vi } from "vitest";
describe("Registration and sign-in forms", () => {
  const signIn = vi.fn().mockResolvedValue(undefined);
  beforeEach(() => {
    signIn.mockClear();
    TestBed.configureTestingModule({
      imports: [Welcome],
      providers: [{ provide: Auth, useValue: { signIn } }],
    });
  });
  it("requires a name, valid email and strong-length password for registration", () => {
    const component = TestBed.createComponent(Welcome).componentInstance;
    component.form.setValue({
      name: "Person",
      email: "bad",
      password: "short",
    });
    expect(component.form.invalid).toBe(true);
    component.form.setValue({
      name: "Person",
      email: "person@example.com",
      password: "a long enough password",
    });
    expect(component.form.valid).toBe(true);
  });
  it("does not send invalid data", async () => {
    const component = TestBed.createComponent(Welcome).componentInstance;
    await component.submit();
    expect(signIn).not.toHaveBeenCalled();
    expect(component.submitted()).toBe(true);
  });
  it("allows existing short passwords only in login mode", () => {
    const c = TestBed.createComponent(Welcome).componentInstance;
    c.mode(false);
    c.form.setValue({
      name: "",
      email: "person@example.com",
      password: "existing",
    });
    expect(c.form.valid).toBe(true);
  });
  it("shows a saving state and clears it on API failure", async () => {
    signIn.mockRejectedValueOnce(new Error("unavailable"));
    const c = TestBed.createComponent(Welcome).componentInstance;
    c.form.setValue({
      name: "Person",
      email: "person@example.com",
      password: "a long enough password",
    });
    await c.submit();
    expect(c.busy()).toBe(false);
    expect(signIn).toHaveBeenCalledOnce();
  });
});
