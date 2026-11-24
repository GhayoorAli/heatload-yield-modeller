import { describe, expect, it } from "vitest";
import { MAX_COMPARE, parseCompareIds } from "./waves";

describe("parseCompareIds", () => {
  it("parses, deduplicates and limits ids", () => {
    expect(parseCompareIds("3,1,3,x,7")).toEqual([3, 1, 7]);
    expect(parseCompareIds(["1,2", "3,4,5"])).toHaveLength(MAX_COMPARE);
    expect(parseCompareIds(undefined)).toEqual([]);
  });
});
