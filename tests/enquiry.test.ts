import { describe, expect, it } from "vitest";
import { checkEnquiry, EMPTY_ENQUIRY, enquiryWhatsAppMessage, readEnquiry } from "@/lib/enquiry";

const demo = { ...EMPTY_ENQUIRY, name: "Rudo", estate: "Msasa Ridge", contact: "rudo@example.com" };

describe("checkEnquiry", () => {
  it("accepts a demo request with just the needed answers", () => {
    expect(checkEnquiry("demo", demo)).toEqual({});
  });

  it("accepts a phone number instead of an email", () => {
    for (const contact of ["077 000 1234", "+27 82 000 1234", "263770001234"]) {
      expect(checkEnquiry("demo", { ...demo, contact })).toEqual({});
    }
  });

  it("says what is wrong with each missing answer", () => {
    expect(Object.keys(checkEnquiry("demo", EMPTY_ENQUIRY)).sort()).toEqual(["contact", "estate", "name"]);
    expect(Object.keys(checkEnquiry("question", EMPTY_ENQUIRY)).sort()).toEqual(["contact", "message", "name"]);
  });

  it("tells a mistyped email apart from a mistyped number", () => {
    expect(checkEnquiry("demo", { ...demo, contact: "rudo@example" }).contact).toContain("email");
    expect(checkEnquiry("demo", { ...demo, contact: "12345" }).contact).toContain("number");
  });

  it("refuses answers longer than the database accepts", () => {
    expect(checkEnquiry("demo", { ...demo, message: "a".repeat(2001) }).message).toContain("2,000");
    expect(checkEnquiry("demo", { ...demo, message: "a".repeat(2000) })).toEqual({});
  });
});

describe("readEnquiry", () => {
  it("trims answers and treats missing ones and files as empty", () => {
    const form = new FormData();
    form.set("name", "  Rudo  ");
    form.set("message", new File(["x"], "x.txt"));
    expect(readEnquiry(form)).toEqual({ ...EMPTY_ENQUIRY, name: "Rudo" });
  });
});

describe("enquiryWhatsAppMessage", () => {
  it("leaves the estate out when there isn't one", () => {
    expect(enquiryWhatsAppMessage("demo", demo)).toContain("Rudo from Msasa Ridge.");
    expect(enquiryWhatsAppMessage("question", { name: "Rudo", estate: "" })).toContain("this is Rudo.");
  });
});
