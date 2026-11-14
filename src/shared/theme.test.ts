import { describe, expect, it } from "vitest";
import { parseThemePreference } from "./theme";

describe("theme preference", () => {
  it.each(["light", "dark"] as const)(
    "mempertahankan pilihan %s",
    (preference) => {
      expect(parseThemePreference(preference)).toBe(preference);
    },
  );
  it.each([null, undefined, "", "system", "invalid", 1])(
    "mengikuti sistem untuk nilai %s",
    (value) => {
      expect(parseThemePreference(value)).toBe("system");
    },
  );
});
