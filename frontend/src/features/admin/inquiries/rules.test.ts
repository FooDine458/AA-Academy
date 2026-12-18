import { describe, expect, it } from "vitest";

import {
  canSetInquiryStatus,
  matchesInquiryFilters,
  messagePreview,
  parseInquiryFilters,
} from "./rules";

describe("parseInquiryFilters", () => {
  it("keeps valid status and topic values and drops unknown ones", () => {
    const valid = parseInquiryFilters(new URLSearchParams("status=open&topic=corporate"));
    expect(valid).toEqual({ status: "open", topic: "corporate" });

    const invalid = parseInquiryFilters(new URLSearchParams("status=archived&topic=billing"));
    expect(invalid).toEqual({ status: "", topic: "" });
  });
});

describe("matchesInquiryFilters", () => {
  const inquiry = { status: "open" as const, topic: "training" as const };

  it("matches when filters are empty or match the inquiry", () => {
    expect(matchesInquiryFilters(inquiry, { status: "", topic: "" })).toBe(true);
    expect(matchesInquiryFilters(inquiry, { status: "open", topic: "training" })).toBe(true);
  });

  it("rejects non-matching status or topic", () => {
    expect(matchesInquiryFilters(inquiry, { status: "closed", topic: "" })).toBe(false);
    expect(matchesInquiryFilters(inquiry, { status: "", topic: "events" })).toBe(false);
  });
});

describe("canSetInquiryStatus", () => {
  it("only allows changing to the other status", () => {
    expect(canSetInquiryStatus("open", "closed")).toBe(true);
    expect(canSetInquiryStatus("closed", "open")).toBe(true);
    expect(canSetInquiryStatus("open", "open")).toBe(false);
    expect(canSetInquiryStatus("closed", "closed")).toBe(false);
  });
});

describe("messagePreview", () => {
  it("collapses whitespace and truncates long messages", () => {
    expect(messagePreview("Hello\n  world\tthere", 40)).toBe("Hello world there");
    expect(messagePreview("a ".repeat(60), 20)).toBe("a a a a a a a a a a…");
  });
});
