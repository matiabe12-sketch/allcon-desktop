import { describe, expect, it } from "vitest";
import { nodeLpSolver } from "../stm/lp-node";
import { BENCHMARKS } from "./registry";
import { difference } from "./types";

// The Verification page's benchmarks, run as the page runs them. The page states each difference as it is; here each
// row's tolerance only guards against a tool drifting from what the page was written against.

describe("Verification benchmarks", () => {
  it("have unique ids, a source and rows", () => {
    expect(new Set(BENCHMARKS.map((b) => b.id)).size).toBe(BENCHMARKS.length);
    for (const b of BENCHMARKS) expect(b.source.length).toBeGreaterThan(10);
  });

  it.each(BENCHMARKS.map((b) => [b.id, b] as const))("%s", async (_, b) => {
    const rows = await b.rows({ lp: nodeLpSolver });
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(Number.isFinite(r.computed), `${r.item}: computed ${r.computed}`).toBe(true);
      const tol = r.tol ?? 0.01;
      // Values near zero: compare to 0.0005 in absolute terms, as the source's rounding allows.
      const ok = Math.abs(difference(r)) <= tol || Math.abs(r.computed - r.published) <= 0.0005;
      expect(ok, `${r.ref} ${r.item}: published ${r.published}, computed ${r.computed} (${(difference(r) * 100).toFixed(2)}%, allowed ${(tol * 100).toFixed(2)}%)`).toBe(true);
      // A difference over 2% must say why.
      if (Math.abs(difference(r)) > 0.02) expect(r.note, `${r.ref} ${r.item}: a ${(difference(r) * 100).toFixed(1)}% difference without a note`).toBeTruthy();
    }
  });
});
