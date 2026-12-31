import { describe, expect, it } from "vitest";
import { APP_URL, SITE_URL, addressKind, isWebsitePage, resetLinkOrigin, rightAddress } from "@/lib/addresses";

const SITE = "vaultexplatform.vercel.app";
const APP = "vaultexapp.vercel.app";
const FIRST_APP = "guardu-iqhm.vercel.app";
const PREVIEW = "guardu-iqhm-git-feat-website-vtrxapps-projects.vercel.app";

describe("the two addresses", () => {
  it("knows which is which", () => {
    expect(addressKind(SITE)).toBe("website");
    expect(addressKind(APP)).toBe("app");
    expect(addressKind(FIRST_APP)).toBe("app");
    expect(addressKind(PREVIEW)).toBe("both");
    expect(addressKind("localhost:3000")).toBe("both");
    expect(addressKind(null)).toBe("both");
  });

  it("sends the app's pages from the website to the app", () => {
    for (const page of ["/login", "/login/forgot-password", "/manager/log/export", "/auth/confirm", "/reset-password", "/home"]) {
      expect(rightAddress(SITE, page)).toBe(APP_URL);
      expect(rightAddress(APP, page)).toBeNull();
      expect(rightAddress(PREVIEW, page)).toBeNull();
    }
  });

  it("sends the website's pages from the app to the website", () => {
    for (const page of ["/contact", "/privacy", "/terms", "/request-a-demo"]) {
      expect(rightAddress(APP, page)).toBe(SITE_URL);
      expect(rightAddress(FIRST_APP, page)).toBe(SITE_URL);
      expect(rightAddress(SITE, page)).toBeNull();
      expect(rightAddress(PREVIEW, page)).toBeNull();
    }
  });

  it("leaves the front page, the demo and mistyped pages where they are", () => {
    for (const host of [SITE, APP, FIRST_APP, PREVIEW]) {
      for (const page of ["/", "/demo", "/guardians", "/nothing-here"]) expect(rightAddress(host, page)).toBeNull();
    }
  });

  it("doesn't open the website's front page on the app's address", () => {
    expect(isWebsitePage(APP, "/")).toBe(false);
    expect(isWebsitePage(PREVIEW, "/")).toBe(true);
    expect(isWebsitePage(PREVIEW, "/manager")).toBe(false);
  });
});

describe("password reset links", () => {
  it("lead back to the address they were asked for from", () => {
    expect(resetLinkOrigin(APP)).toBe(`https://${APP}`);
    expect(resetLinkOrigin(FIRST_APP)).toBe(`https://${FIRST_APP}`);
    expect(resetLinkOrigin("localhost:3000")).toBe("http://localhost:3000");
  });

  it("never lead to an address that isn't ours", () => {
    for (const host of ["evil.com", "localhost.evil.com", `${APP}.evil.com`, `evil.com/${APP}`, `${APP}:8080`, "", null]) {
      expect(resetLinkOrigin(host)).toBe(APP_URL);
    }
  });
});
