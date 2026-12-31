import { describe, expect, it } from "vitest";
import { enquirySender, senderNetwork } from "@/lib/enquiry-sender";

describe("senderNetwork", () => {
  it("keeps an IPv4 address whole, however it is written", () => {
    expect(senderNetwork("203.0.113.7")).toBe("203.0.113.7");
    expect(senderNetwork("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("treats a whole IPv6 block as one sender", () => {
    for (const ip of ["2001:db8:0:12::1", "2001:0DB8:0000:0012:aaaa:bbbb:cccc:dddd", "2001:db8::12:0:0:0:9"]) {
      expect(senderNetwork(ip)).toBe("2001:db8:0:12");
    }
    expect(senderNetwork("2001:db8:0:13::1")).not.toBe("2001:db8:0:12");
  });

  it("reads shortened addresses", () => {
    expect(senderNetwork("::1")).toBe("0:0:0:0");
    expect(senderNetwork("2001:db8::")).toBe("2001:db8:0:0");
  });
});

describe("enquirySender", () => {
  it("tells connections apart without giving the address away", () => {
    const sender = enquirySender("203.0.113.7", "secret");
    expect(sender).toMatch(/^[0-9a-f]{64}$/);
    expect(enquirySender("203.0.113.7, 10.0.0.1", "secret")).toBe(sender);
    expect(enquirySender("203.0.113.8", "secret")).not.toBe(sender);
    expect(enquirySender("203.0.113.7", "another")).not.toBe(sender);
  });

  it("manages without an address", () => {
    expect(enquirySender(null, "secret")).toBe("unknown");
    expect(enquirySender("", "secret")).toBe("unknown");
  });
});
