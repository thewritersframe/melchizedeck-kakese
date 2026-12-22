import { describe, expect, it } from "vitest";
import { csvCell } from "./csv";

describe("subscriber CSV cells", () => {
  it.each(["=HYPERLINK(\"https://example.com\")", "+2+3", "-2+3", "@SUM(A1:A2)", "\t=1+1"]) (
    "neutralizes a formula-like value: %s",
    (value) => {
      const cell = csvCell(value);
      expect(cell.startsWith("'") || cell.startsWith("\"'")).toBe(true);
    },
  );

  it("leaves ordinary email addresses readable", () => {
    expect(csvCell("reader@example.com")).toBe("reader@example.com");
  });

  it("escapes quotes and delimiters", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
  });
});
