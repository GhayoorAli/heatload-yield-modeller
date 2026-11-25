import { describe, expect, it } from "vitest";
import { csvField, roundTo, toCsv } from "./csv";

describe("csv", () => {
  it("quotes fields with commas, quotes and newlines", () => {
    expect(csvField("plain")).toBe("plain");
    expect(csvField('a "b", c')).toBe('"a ""b"", c"');
    expect(csvField("x\ny")).toBe('"x\ny"');
  });

  it("writes empty cells for missing and non-finite values", () => {
    expect(csvField(null)).toBe("");
    expect(csvField(Number.NaN)).toBe("");
    expect(csvField(0)).toBe("0");
  });

  it("builds a header and one line per row with CRLF", () => {
    const csv = toCsv([{ n: "Office Köln 1", v: 1.5 }], [{ header: "Name", value: (r) => r.n }, { header: "Value, kW", value: (r) => r.v }]);
    expect(csv).toBe('Name,"Value, kW"\r\nOffice Köln 1,1.5\r\n');
  });

  it("rounds for export", () => {
    expect(roundTo(3.14159, 2)).toBe(3.14);
    expect(roundTo(null, 2)).toBeNull();
  });
});
