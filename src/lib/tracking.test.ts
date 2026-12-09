import { describe, expect, it } from "vitest";
import { gaPagePath, isPrivateTrackingPath } from "@/lib/tracking";

describe("gaPagePath", () => {
  it("hides a guest's private photo link", () => {
    expect(gaPagePath("/gallery/MW6rH-JGuYgGWlUN_LPGiAFpuxq4pXQVn1EGSbNas4U")).toBe("/gallery/photo");
  });

  it("keeps public pages as they are", () => {
    expect(gaPagePath("/gallery/event/5177ed9e-922e-4e89-a998-a7a87c217ae8")).toBe(
      "/gallery/event/5177ed9e-922e-4e89-a998-a7a87c217ae8",
    );
    expect(gaPagePath("/")).toBe("/");
    expect(gaPagePath("/find-your-image")).toBe("/find-your-image");
  });
});

describe("isPrivateTrackingPath (Meta)", () => {
  it("blocks guest photo links and staff pages, allows the event gallery", () => {
    expect(isPrivateTrackingPath("/gallery/abc123")).toBe(true);
    expect(isPrivateTrackingPath("/admin/events")).toBe(true);
    expect(isPrivateTrackingPath("/gallery/event/abc")).toBe(false);
    expect(isPrivateTrackingPath("/")).toBe(false);
  });
});
