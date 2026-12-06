import { test } from "node:test";
import assert from "node:assert/strict";
import { LifeosApi, ApiError } from "./api.ts";
function memory(initial: string | null = null) {
  let saved = initial;
  return {
    read: async () => saved,
    write: async (value: string) => {
      saved = value;
    },
    clear: async () => {
      saved = null;
    },
    value: () => saved,
  };
}
function json(data: unknown, status = 200, cookies: string[] = []) {
  const headers = new Headers({ "Content-Type": "application/json" });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(JSON.stringify(data), { status, headers });
}
test("CSRF and rotated session cookies are explicit, scoped and persisted without passwords", async () => {
  const saved = memory();
  const calls: { path: string; init?: RequestInit }[] = [];
  const client = new LifeosApi(
    "https://lifeos.test",
    async (path, init) => {
      calls.push({ path, init });
      if (path.endsWith("/csrf"))
        return json({ token: "first" }, 200, [
          "XSRF-TOKEN=first; Secure; Path=/",
        ]);
      return json({ id: "one" }, 200, [
        "XSRF-TOKEN=rotated; Secure; Path=/",
        "LIFEOS_SESSION=opaque-session; Secure; HttpOnly; Path=/",
      ]);
    },
    saved,
  );
  await client.request("/auth/login", "POST", { password: "not-stored" });
  assert.equal(calls.length, 2);
  assert.equal(
    (calls[1].init?.headers as Record<string, string>)["X-XSRF-TOKEN"],
    "first",
  );
  assert.equal(calls[1].init?.credentials, "omit");
  assert.equal(calls[1].init?.redirect, "error");
  assert.equal(JSON.parse(saved.value()!).cookies["XSRF-TOKEN"], "rotated");
  assert.ok(!saved.value()?.includes("not-stored"));
  assert.equal(await client.hasSession(), true);
  const other = new LifeosApi(
    "https://another.test",
    async () => json({}),
    saved,
  );
  assert.equal(await other.hasSession(), false);
});
test("expired authentication clears storage and notifies the interface", async () => {
  const storage = memory(
    JSON.stringify({
      origin: "https://lifeos.test",
      cookies: { LIFEOS_SESSION: "expired" },
    }),
  );
  const api = new LifeosApi(
    "https://lifeos.test",
    async () => json({ detail: "Please sign in" }, 401),
    storage,
  );
  let expired = 0;
  api.onExpired = () => expired++;
  await assert.rejects(
    api.request("/accounts"),
    (e: unknown) => e instanceof ApiError && e.status === 401,
  );
  assert.equal(expired, 1);
  assert.equal(storage.value(), null);
  assert.equal(await api.hasSession(), false);
});
test("network errors never retry mutations; unsafe API destinations are rejected", async () => {
  const storage = memory(
    JSON.stringify({
      origin: "https://lifeos.test",
      cookies: { "XSRF-TOKEN": "token" },
    }),
  );
  let calls = 0;
  const api = new LifeosApi(
    "https://lifeos.test",
    async () => {
      calls++;
      throw new Error("offline");
    },
    storage,
  );
  await assert.rejects(
    api.request("/transactions", "POST", { amount: "1.00" }),
  );
  assert.equal(calls, 1);
  await assert.rejects(api.request("//other.test"));
  assert.equal(calls, 1);
  assert.throws(() => new LifeosApi("http://lifeos.test", fetch, storage));
});
test("CSRF rejection is refreshed and retried only once", async () => {
  let writes = 0,
    checks = 0;
  const api = new LifeosApi(
    "https://lifeos.test",
    async (path) => {
      if (path.endsWith("/csrf")) {
        checks++;
        return json({ token: "token" }, 200, ["XSRF-TOKEN=token; Secure"]);
      }
      writes++;
      return writes === 1
        ? json({ detail: "Request verification failed" }, 403)
        : json({ id: "saved" });
    },
    memory(),
  );
  assert.deepEqual(await api.request("/accounts", "POST", {}), { id: "saved" });
  assert.equal(writes, 2);
  assert.equal(checks, 2);
});
test("a response arriving after sign-out cannot repopulate a session", async () => {
  let finish: (value: Response) => void = () => {};
  let begin: () => void = () => {};
  const started = new Promise<void>((resolve) => {
    begin = resolve;
  });
  const api = new LifeosApi(
    "https://lifeos.test",
    () => {
      begin();
      return new Promise<Response>((done) => {
        finish = done;
      });
    },
    memory(),
  );
  const pending = api.request("/auth/me");
  await started;
  await api.clear();
  finish(json({ id: "old" }, 200, ["LIFEOS_SESSION=old"]));
  await assert.rejects(pending);
  assert.equal(await api.hasSession(), false);
});
