import { describe, expect, it } from "vitest";
import { parseUnlockToken } from "@/lib/gallery/unlock";

describe("parseUnlockToken", () => {
  it("accepts a uuid token", () => {
    const token = "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e";
    expect(parseUnlockToken(token)).toBe(token);
  });

  it("rejects missing or malformed values", () => {
    expect(parseUnlockToken(undefined)).toBeNull();
    expect(parseUnlockToken("")).toBeNull();
    expect(parseUnlockToken("not-a-token")).toBeNull();
    expect(parseUnlockToken("' or 1=1 --")).toBeNull();
  });
});
