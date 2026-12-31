import { createHmac } from "node:crypto";

// One home or phone is handed a whole block of IPv6 addresses (a /64) and can
// use any of them, so the block is what counts as one sender.
export function senderNetwork(address: string): string {
  const ip = address.trim().toLowerCase();
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip;

  const [start, end] = ip.split("::");
  const before = start ? start.split(":") : [];
  const after = end ? end.split(":") : [];
  const gap = ip.includes("::") ? Array<string>(Math.max(0, 8 - before.length - after.length)).fill("0") : [];
  return [...before, ...gap, ...after]
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":");
}

/**
 * Tells senders of the website's forms apart without keeping their address:
 * the same connection always gives the same answer, and it can't be turned
 * back into an address without the secret.
 */
export function enquirySender(forwardedFor: string | null, secret: string): string {
  const address = forwardedFor?.split(",")[0].trim();
  if (!address) return "unknown";
  return createHmac("sha256", secret).update(`enquiry:${senderNetwork(address)}`).digest("hex");
}
