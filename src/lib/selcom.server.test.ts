import { describe, expect, it } from "vitest";
import { resolveTrustedOrigin } from "./selcom.server";

const PREVIEW_ORIGIN = "https://id-preview--1a55176a-6f28-4b9c-8d4e-5352ea616957.lovable.app";
const DEFAULT_ORIGIN = "https://melchizedeck-kakese.lovable.app";

describe("checkout return origins", () => {
  it("keeps the production Vercel origin", () => {
    expect(resolveTrustedOrigin("https://melchizedeck-kakese.vercel.app", null, null)).toBe("https://melchizedeck-kakese.vercel.app");
  });

  it("uses a trusted request host when Origin is hostile", () => {
    expect(resolveTrustedOrigin("https://attacker.example", "id-preview--1a55176a-6f28-4b9c-8d4e-5352ea616957.lovable.app", "https")).toBe(PREVIEW_ORIGIN);
  });

  it("falls back to the known site when both headers are untrusted", () => {
    expect(resolveTrustedOrigin("https://attacker.example", "attacker.example", "https")).toBe(DEFAULT_ORIGIN);
    expect(resolveTrustedOrigin("https://melchizedeck-kakese.vercel.app.attacker.example", null, null)).toBe(DEFAULT_ORIGIN);
  });

  it("allows local checkout testing only over HTTP localhost", () => {
    expect(resolveTrustedOrigin(null, "localhost:8080", "http")).toBe("http://localhost:8080");
    expect(resolveTrustedOrigin("http://attacker.example", null, null)).toBe(DEFAULT_ORIGIN);
  });
});
