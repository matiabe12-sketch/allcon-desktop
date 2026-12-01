import { describe, expect, it } from "vitest";
import { copyRegions, moveWith } from "./anchor";
import { CalcDocument } from "./document";
import { layout } from "./library/templates";
import type { MathRegion, TextRegion } from "./types";

// A reference note is tied to its math line, so the worksheet keeps it on that line's baseline.

const math: MathRegion = { id: "m1", kind: "math", x: 0, y: 0, latex: "a\\coloneq1" };
const note: TextRegion = { id: "n1", kind: "text", x: 440, y: 0, text: "AASHTO 5.6.3", style: "note", width: 230, anchor: "m1" };

describe("reference notes on their math line", () => {
  it("ties each beside-the-line reference to its math in a generated package", () => {
    const out = layout([{ math: "a\\coloneq1", ref: "AASHTO 5.6.3" }, { math: "b\\coloneq2" }], { x: 0, y: 0 });
    const ref = out.find((r) => r.kind === "text") as TextRegion;
    expect(ref.anchor).toBe(out[0].id);
    expect(out[0].kind).toBe("math");
  });
  it("doesn't tie a note set above math too wide to sit beside it", () => {
    const out = layout([{ math: "a\\coloneq1", ref: "Above", wide: true }], { x: 0, y: 0 });
    expect((out.find((r) => r.kind === "text") as TextRegion).anchor).toBeUndefined();
  });
  it("unties a note moved without its math, and keeps the tie when both move", () => {
    expect(moveWith(note, new Set(["n1"])).kind === "text" && "anchor" in moveWith(note, new Set(["n1"]))).toBe(false);
    expect(moveWith(note, new Set(["n1", "m1"]))).toBe(note);
    expect(moveWith(math, new Set(["m1"]))).toBe(math);
  });
  it("ties a pasted note to the pasted math, or to nothing", () => {
    const both = copyRegions([math, note], (r) => ({ x: r.x, y: r.y + 100 }));
    expect((both[1] as TextRegion).anchor).toBe(both[0].id);
    expect(both[0].id).not.toBe("m1");
    const alone = copyRegions([note], (r) => ({ x: r.x, y: r.y }));
    expect("anchor" in alone[0]).toBe(false);
  });
  it("aligns without an undo step, but is saved", () => {
    const doc = new CalcDocument({ format: "conkit-calc", version: 1, paper: "letter", settings: {} as never, header: { project: "", title: "", by: "", checked: "", date: "", number: "" }, regions: [math, note] });
    doc.settle({ ...note, y: 3.4 });
    expect(doc.regions.get("n1")!.y).toBe(3.4);
    expect(doc.canUndo).toBe(false);
    expect(doc.unsaved).toBe(true);
  });
});
