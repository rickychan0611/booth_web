import { describe, expect, it } from "vitest";
import { buildShareCaption, eventHashtag, normalizeHashtag, toHashtag } from "@/lib/social";

describe("toHashtag", () => {
  it("joins the event name into one tag, keeping digits", () => {
    expect(toHashtag("7CD Xmas Party 2026")).toBe("7CDXmasParty2026");
  });

  it("drops punctuation and capitalises each word", () => {
    expect(toHashtag("sarah & tom's wedding — 2026!")).toBe("SarahTomSWedding2026");
    expect(toHashtag("Café Night")).toBe("CaféNight");
  });

  it("returns null when nothing is left", () => {
    expect(toHashtag("  !!! ")).toBeNull();
    expect(toHashtag("")).toBeNull();
    expect(toHashtag(null)).toBeNull();
  });

  it("caps very long names", () => {
    expect(toHashtag("word ".repeat(40))!.length).toBe(60);
  });
});

describe("normalizeHashtag", () => {
  it("strips # and symbols but keeps the admin's casing", () => {
    expect(normalizeHashtag("#7cd_party 2026")).toBe("7cdparty2026");
    expect(normalizeHashtag(" # ")).toBeNull();
  });
});

describe("eventHashtag", () => {
  it("prefers the admin override", () => {
    expect(eventHashtag("7CD Xmas Party 2026", "#SevenCD")).toBe("SevenCD");
  });

  it("falls back to the event name", () => {
    expect(eventHashtag("7CD Xmas Party 2026", "")).toBe("7CDXmasParty2026");
    expect(eventHashtag("7CD Xmas Party 2026")).toBe("7CDXmasParty2026");
  });
});

describe("buildShareCaption", () => {
  it("tags Vibo and the event", () => {
    expect(buildShareCaption({ eventName: "7CD Xmas Party 2026", hashtag: "7CDXmasParty2026" })).toBe(
      "Had a blast at 7CD Xmas Party 2026! 📸 Photo booth by @vibobooth #vibobooth #7CDXmasParty2026",
    );
  });

  it("words videos differently and skips a missing or duplicate tag", () => {
    expect(buildShareCaption({ eventName: "Gala", hashtag: null, isVideo: true })).toBe(
      "My video from Gala! 🎥 Photo booth by @vibobooth #vibobooth",
    );
    expect(buildShareCaption({ eventName: "Gala", hashtag: "ViboBooth" })).toBe(
      "Had a blast at Gala! 📸 Photo booth by @vibobooth #vibobooth",
    );
  });
});
