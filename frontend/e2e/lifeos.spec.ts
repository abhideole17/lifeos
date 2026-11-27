import { test, expect, Page, APIRequestContext } from "@playwright/test";
const password = "Disposable-e2e-pass-629!";
async function register(page: Page) {
  await page.goto("/welcome");
  await page.getByLabel("Your name", { exact: true }).fill("E2E Tester");
  await page
    .getByLabel("Email address", { exact: true })
    .fill(`e2e-${crypto.randomUUID()}@lifeos.test`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create your LIFEOS" }).click();
  await expect(
    page.getByRole("heading", { name: "Your life, in perspective." }),
  ).toBeVisible();
  await expect(
    page.getByText("We couldn’t refresh your workspace."),
  ).toHaveCount(0);
}
async function csrf(request: APIRequestContext) {
  const res = await request.get("/api/auth/csrf");
  return (await res.json()).token as string;
}
async function cleanup(page: Page) {
  const token = await csrf(page.request);
  await page.request.delete("/api/profile", {
    data: { password },
    headers: { "X-XSRF-TOKEN": token },
  });
}
async function account(page: Page) {
  await page.getByRole("link", { name: "Transactions", exact: true }).click();
  await page.getByRole("button", { name: "Add account", exact: true }).click();
  await page.getByLabel("Account name", { exact: true }).fill("Everyday bank");
  await page.getByLabel("Opening balance", { exact: false }).fill("1000");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Everyday bank" }),
  ).toBeVisible();
}
test("register, track, spend, plan, report and sign in again", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await register(page);
  await account(page);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page
    .getByLabel("What was it for?", { exact: true })
    .fill("Lunch with a friend");
  await page.getByLabel("Amount", { exact: true }).fill("250.25");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "Lunch with a friend" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Transaction type", exact: true })
    .selectOption("INCOME");
  await page
    .getByLabel("What was it for?", { exact: true })
    .fill("Freelance work");
  await page.getByLabel("Amount", { exact: true }).fill("5000");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "Freelance work" }),
  ).toBeVisible();
  await page.getByLabel("Search transactions").fill("Lunch");
  await expect(page.getByRole("cell", { name: "Freelance work" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("cell", { name: "Lunch with a friend" }),
  ).toBeVisible();
  await page.getByLabel("Search transactions").fill("");
  await expect(
    page.getByRole("cell", { name: "Freelance work" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Time tracking", exact: true }).click();
  await page
    .getByRole("button", { name: "Start activity", exact: true })
    .click();
  await page
    .getByLabel("What are you working on?", { exact: true })
    .fill("Building a better everyday");
  await page.getByRole("button", { name: "Start timer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause timer" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Pause timer" })).toBeVisible();
  await page.getByRole("button", { name: "Pause timer" }).click();
  await expect(
    page.getByRole("button", { name: "Resume timer" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume timer" }).click();
  await expect(page.getByRole("button", { name: "Pause timer" })).toBeVisible();
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await expect(
    page.getByText("completed", { exact: false }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log time", exact: true }).click();
  await page
    .getByLabel("What are you working on?", { exact: true })
    .fill("Yesterday’s reading");
  const end = new Date(Date.now() - 86400000);
  const start = new Date(end.getTime() - 3600000);
  const local = (d: Date) => {
    const v = new Date(d);
    v.setMinutes(v.getMinutes() - v.getTimezoneOffset());
    return v.toISOString().slice(0, 16);
  };
  await page.getByLabel("Start time", { exact: false }).fill(local(start));
  await page.getByLabel("End time", { exact: true }).fill(local(end));
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Yesterday’s reading" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Budgets", exact: true }).click();
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page
    .getByLabel("Budget name", { exact: true })
    .fill("Mindful spending");
  await page.getByLabel("Planned amount", { exact: true }).fill("3000");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Mindful spending" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Goals", exact: true }).click();
  await page.getByRole("button", { name: "Create goal", exact: true }).click();
  await page
    .getByLabel("What would you like to achieve?", { exact: true })
    .fill("Read more books");
  await page.getByLabel("Target value", { exact: true }).fill("12");
  await page.getByLabel("Unit", { exact: false }).fill("books");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Read more books" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Update progress" }).click();
  await page.getByLabel("Current total progress", { exact: false }).fill("3");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("25%", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.locator(".metric").first()).toContainText("5,749.75");
  await expect(page.locator(".metric").nth(1)).toContainText("250.25");
  await page.getByRole("link", { name: "Analytics", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "The bigger picture." }),
  ).toBeVisible();
  await expect(page.locator("app-chart svg").first()).toBeVisible();
  await page.goto("/api/docs");
  await expect(page.getByRole("heading", { name: /LIFEOS API/ })).toBeVisible();
  await page.goto("/dashboard");
  const email = (await (await page.request.get("/api/auth/me")).json()).email;
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in to LIFEOS" }).click();
  await expect(
    page.getByRole("heading", { name: "Your life, in perspective." }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  await cleanup(page);
});
test("a second user cannot read another user’s account or edit a transaction", async ({
  browser,
}) => {
  const one = await browser.newContext();
  const two = await browser.newContext();
  const a = await one.newPage();
  const b = await two.newPage();
  await register(a);
  await account(a);
  const accounts = await (await a.request.get("/api/accounts")).json();
  const cats = await (await a.request.get("/api/categories")).json();
  const token = await csrf(a.request);
  const response = await a.request.post("/api/transactions", {
    headers: { "X-XSRF-TOKEN": token },
    data: {
      type: "EXPENSE",
      amount: "20",
      accountId: accounts[0].id,
      categoryId: cats.find((c: { kind: string }) => c.kind === "EXPENSE").id,
      description: "Private transaction",
      paymentMethod: "UPI",
      date: new Date().toISOString().slice(0, 10),
      requestKey: crypto.randomUUID(),
    },
  });
  expect(response.ok()).toBeTruthy();
  const tx = await response.json();
  await register(b);
  expect(await (await b.request.get("/api/accounts")).json()).toEqual([]);
  const otherToken = await csrf(b.request);
  const forbidden = await b.request.delete(`/api/transactions/${tx.id}`, {
    headers: { "X-XSRF-TOKEN": otherToken },
  });
  expect(forbidden.status()).toBe(404);
  await cleanup(a);
  await cleanup(b);
  await one.close();
  await two.close();
});
test("mobile navigation and keyboard quick entry remain usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await register(page);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Goals", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Make space for what’s next." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Create goal", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await cleanup(page);
});
