import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const OFFLINE_HTML = readFileSync("public/offline.html", "utf8");

type FetchEvent = { request: { url: string; method: string; mode: string }; respondWith: (r: Promise<Response>) => void };

// Runs the real public/sw.js against a stand-in for the phone.
function start(network: () => Promise<Response>) {
  const listeners: Record<string, (event: never) => void> = {};
  const caches = {
    open: async () => ({ match: async () => new Response(OFFLINE_HTML) }),
    match: async () => undefined,
  };
  new Function("self", "caches", "fetch", readFileSync("public/sw.js", "utf8"))(
    { addEventListener: (name: string, listener: () => void) => (listeners[name] = listener) },
    caches,
    network,
  );
  return {
    tell: (type: string) => listeners.message({ data: { type } } as never),
    open(path: string, method = "GET") {
      let page!: Promise<Response>;
      const request = { url: `https://vaultex.test${path}`, method, mode: "navigate" };
      listeners.fetch({ request, respondWith: (r) => (page = r) } satisfies FetchEvent as never);
      return page.then((response) => response.text());
    },
  };
}

const answersAfter = (ms: number) => () =>
  new Promise<Response>((resolve) => setTimeout(() => resolve(new Response("the page")), ms));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

async function after<T>(ms: number, result: Promise<T>) {
  await vi.advanceTimersByTimeAsync(ms);
  return result;
}

test("a page that answers in time is left alone", async () => {
  expect(await after(8000, start(answersAfter(3000)).open("/manager"))).toBe("the page");
});

test("no internet shows the offline page", async () => {
  const phone = start(() => Promise.reject(new TypeError("Failed to fetch")));
  expect(await after(0, phone.open("/manager"))).toContain('data-reason="offline"');
});

test("a page that takes too long shows the slow page", async () => {
  expect(await after(8000, start(answersAfter(20_000)).open("/manager"))).toContain('<html lang="en" data-reason="slow">');
});

test("trying again waits for a slow page instead of giving up on it twice", async () => {
  const phone = start(answersAfter(20_000));
  phone.tell("vaultex-patient");
  expect(await after(20_000, phone.open("/manager"))).toBe("the page");
  // Only that once: the next slow page is called slow again.
  expect(await after(8000, phone.open("/manager/log"))).toContain('data-reason="slow"');
});

test.each([
  ["a form being sent", "/login", "POST"],
  ["a sign-in link that works once", "/auth/confirm?token_hash=abc", "GET"],
  ["the log download", "/manager/log/export?from=2026-01-01", "GET"],
])("never gives up on %s", async (_, path, method) => {
  expect(await after(20_000, start(answersAfter(20_000)).open(path, method))).toBe("the page");
});
