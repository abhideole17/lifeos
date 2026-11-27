import { TestBed } from "@angular/core/testing";
import { signal } from "@angular/core";
import { Editor } from "./editor";
import { Store, dateInZone } from "./store";
import { describe, it, expect, beforeEach, vi } from "vitest";
describe("Quick entry rules", () => {
  let editor: Editor;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Store,
          useValue: {
            auth: { user: () => ({ timezone: "Asia/Kolkata" }) },
            currency: () => "INR",
            categories: () => [
              { id: "expense", name: "Food", kind: "EXPENSE" },
              { id: "income", name: "Salary", kind: "INCOME" },
            ],
            accounts: () => [
              { id: "a", name: "Bank", currency: "INR" },
              { id: "b", name: "Savings", currency: "INR" },
            ],
            goals: () => [],
            notices: { show: vi.fn() },
          },
        },
      ],
    });
    editor = TestBed.inject(Editor);
  });
  it("requires a category for expenses and destination for transfers", () => {
    editor.open("transaction");
    expect(editor.form.controls["categoryId"].hasValidator).toBeDefined();
    editor.form.controls["type"].setValue("TRANSFER");
    expect(editor.form.controls["destinationId"].invalid).toBe(true);
    expect(editor.form.controls["categoryId"].valid).toBe(true);
    editor.form.controls["destinationId"].setValue("b");
    expect(editor.form.controls["destinationId"].valid).toBe(true);
  });
  it("rejects zero, negative and over-precise transaction amounts", () => {
    editor.open("transaction");
    for (const amount of ["0", "-1", "0.001"]) {
      editor.form.controls["amount"].setValue(amount);
      expect(editor.form.controls["amount"].invalid).toBe(true);
    }
    editor.form.controls["amount"].setValue("0.10");
    expect(editor.form.controls["amount"].valid).toBe(true);
  });
  it("preserves request keys when editing a transaction", () => {
    editor.open("transaction", {
      id: "existing",
      requestKey: "stable",
      type: "EXPENSE",
      categoryId: "expense",
    });
    expect(editor.form.controls["requestKey"].value).toBe("stable");
  });
  it("handles date rollover in a user timezone", () => {
    expect(dateInZone(new Date("2026-11-26T20:00:00Z"), "Asia/Kolkata")).toBe(
      "2026-11-27",
    );
    expect(
      dateInZone(new Date("2026-11-26T20:00:00Z"), "America/New_York"),
    ).toBe("2026-11-26");
  });
});
