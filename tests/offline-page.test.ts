import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const SCRIPT = readFileSync("public/offline.html", "utf8").match(/<script>([\s\S]*)<\/script>/)![1];

type Network = () => Promise<Response>;
const VAULTEX = () => new Response(JSON.stringify({ name: "Vaultex" }));
const answersAfter =
  (ms: number, answer = VAULTEX): Network =>
  () =>
    new Promise((resolve) => setTimeout(() => resolve(answer()), ms));
const gone: Network = () => Promise.reject(new TypeError("Failed to fetch"));

// Runs the real script from public/offline.html against a stand-in for the page.
function start(first: Network, address = { pathname: "/manager", search: "" }) {
  let network = first;
  const listeners: Record<string, () => void> = {};
  const element = () => ({
    textContent: "",
    classList: { toggle() {} },
    setAttribute() {},
    addEventListener: (name: string, listener: () => void) => (listeners[name] = listener),
  });
  const parts: Record<string, ReturnType<typeof element>> = { label: element(), status: element(), retry: element() };
  const reload = vi.fn();
  const replace = vi.fn();
  const tell = vi.fn();
  const fetch = (_: string, { signal }: { signal: AbortSignal }) =>
    Promise.race([
      network(),
      new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")))),
    ]);
  new Function("document", "window", "navigator", "location", "fetch", SCRIPT)(
    { documentElement: element(), getElementById: (id: string) => parts[id], hidden: false },
    { addEventListener() {} },
    { serviceWorker: { controller: { postMessage: tell } } },
    { ...address, reload, replace },
    fetch,
  );
  return {
    tap: () => listeners.click(),
    change: (next: Network) => (network = next),
    label: () => parts.label.textContent,
    status: () => parts.status.textContent,
    reload,
    replace,
    tell,
  };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("Try again opens the page on a connection too slow to answer the check", async () => {
  const page = start(answersAfter(12_000));
  page.tap();
  expect(page.label()).toBe("Trying…");
  await vi.advanceTimersByTimeAsync(5000);
  expect(page.tell).toHaveBeenCalledWith({ type: "vaultex-patient" });
  expect(page.reload).toHaveBeenCalledTimes(1);
  // The page gets its full minute, without being started again.
  await vi.advanceTimersByTimeAsync(50_000);
  expect(page.reload).toHaveBeenCalledTimes(1);
  expect(page.label()).toBe("Trying…");
});

test("Try again says so when there's no connection", async () => {
  const page = start(gone);
  page.tap();
  await vi.advanceTimersByTimeAsync(1200);
  expect(page.reload).not.toHaveBeenCalled();
  expect(page.label()).toBe("Try again");
  expect(page.status()).toContain("Still no connection");
});

test("a Wi-Fi sign-in page isn't taken for the internet", async () => {
  const page = start(async () => new Response("<h1>Hotel Wi-Fi</h1>"));
  page.tap();
  await vi.advanceTimersByTimeAsync(20_000);
  expect(page.reload).not.toHaveBeenCalled();
});

test("a lost attempt is started again once the connection is back", async () => {
  const page = start(() => new Promise(() => {}));
  page.tap();
  await vi.advanceTimersByTimeAsync(11_000);
  expect(page.reload).toHaveBeenCalledTimes(1);
  page.change(answersAfter(100));
  await vi.advanceTimersByTimeAsync(5000);
  expect(page.reload).toHaveBeenCalledTimes(2);
  // A page that's just slow to build isn't started over and over.
  await vi.advanceTimersByTimeAsync(40_000);
  expect(page.reload).toHaveBeenCalledTimes(2);
});

test("the page opens by itself when the internet is back", async () => {
  const page = start(gone);
  await vi.advanceTimersByTimeAsync(5000);
  expect(page.reload).not.toHaveBeenCalled();
  page.change(answersAfter(100));
  await vi.advanceTimersByTimeAsync(5200);
  expect(page.reload).toHaveBeenCalledTimes(1);
});

test("a download that failed goes back to its page instead of downloading over and over", async () => {
  const page = start(gone, { pathname: "/manager/log/export", search: "?from=2026-12-01&to=2026-12-27" });
  page.change(answersAfter(100));
  await vi.advanceTimersByTimeAsync(5200);
  expect(page.replace).toHaveBeenCalledExactlyOnceWith("/manager/log?from=2026-12-01&to=2026-12-27");
  expect(page.reload).not.toHaveBeenCalled();
});
