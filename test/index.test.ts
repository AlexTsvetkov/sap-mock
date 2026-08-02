import { describe, it, expect } from "vitest";
import { MockServer } from "../src/index.js";

describe("MockServer", () => {
  const subject = new MockServer();

  it("describes itself", () => {
    expect(subject.describe().startsWith("sap-mock")).toBe(true);
  });

  it("accepts non-blank input", () => {
    expect(subject.accepts("cart-123")).toBe(true);
    expect(subject.accepts(" ")).toBe(false);
    expect(subject.accepts(null)).toBe(false);
  });
});
