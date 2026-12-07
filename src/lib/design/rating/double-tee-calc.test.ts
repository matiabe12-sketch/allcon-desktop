import type { Unit } from "mathjs";
import { describe, expect, it } from "vitest";
import { WORKSHEET_TOLERANCE } from "../calc-style";
import { DEFAULT_SETTINGS, evaluateSheet, type SheetItem, type Value } from "@/lib/calcs/evaluate";
import { layout } from "@/lib/calcs/library/templates";
import { readingOrder } from "@/lib/calcs/types";
import fixtures from "./cdot-bridges.json";
import { DT_DEFAULTS, dtInputsFromBridgeFile, rateDoubleTee, type DtInputs } from "./double-tee";
import { dtRatingCalcLines } from "./double-tee-calc";
import { applyStandard, checkStandard } from "./dt-standard";

// The rating's calc package, worked out by Calcs, agrees with the rating engine.

function workOut(inputs: DtInputs) {
  const lines = dtRatingCalcLines(inputs, "Test bridge");
  const regions = readingOrder(layout(lines, { x: 0, y: 0 }));
  const items = regions.flatMap((r): SheetItem[] => (r.kind === "text" || r.kind === "image" ? [] : [r as SheetItem]));
  const values = new Map<string, Value>();
  const results = evaluateSheet(items, DEFAULT_SETTINGS, values);
  const errors = regions.flatMap((r) => (results.get(r.id)?.kind === "error" ? [`${r.kind === "math" ? r.latex : r.kind}: ${(results.get(r.id) as { message: string }).message}`] : []));
  // The one-strand-fewer checks (subscript f) are meant to fail; they are kept apart.
  const result = (id: string) => (results.get(id) as { result?: string }).result ?? "";
  const ifs = regions.flatMap((r) => (r.kind === "math" && r.latex.startsWith("\\operatorname{if}") ? [r] : []));
  const checks = ifs.filter((r) => !/,f\}/.test(r.latex)).map((r) => result(r.id));
  const fewerChecks = ifs.filter((r) => /,f\}/.test(r.latex)).map((r) => result(r.id));
  const value = (start: string, unit?: string) => {
    const r = regions.find((x) => x.kind === "math" && x.latex.startsWith(start));
    if (!r) throw new Error(`No region ${start}`);
    const v = values.get(r.id);
    return unit ? (v as Unit).toNumber(unit) : (v as number);
  };
  return { errors, checks, fewerChecks, value, text: lines.flatMap((l) => ("text" in l ? [l.text] : [])).join("\n") };
}

const close = (a: number, b: number, rel = 1e-6) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(Math.max(rel, WORKSHEET_TOLERANCE) * Math.max(1, Math.abs(b)));

/** A bridge built to the 1982 standard's 44 ft, 30'-6" row, with the standard's harped prestress. */
const standardBuilt = (() => {
  const b: DtInputs = {
    ...DT_DEFAULTS,
    bridge: { ...DT_DEFAULTS.bridge, yearBuilt: 1984 },
    span: 44,
    structureLength: 45,
    units: { count: 4, spacing: 91.25, flangeWidth: 91.25, depth: 37, flangeThk: 7, stemSpacing: 60, stemTop: 8, stemBot: 5, exteriorTrimmed: false, layout: null, jointGap: 0 },
    deck: { ...DT_DEFAULTS.deck, present: false },
    roadway: { railToRail: 30.5, railFaceOffset: 15, curbToCurb: 28, curbFaceOffset: 15 },
  };
  return applyStandard(b, checkStandard(b).row!);
})();

const cases: [string, DtInputs][] = [
  ["a bridge built to the 1982 standard", standardBuilt],
  ["the defaults, final tension ignored (BRM 1.7.2)", { ...DT_DEFAULTS, options: { ...DT_DEFAULTS.options, ignoreTension: true } }],
  ["the defaults", DT_DEFAULTS],
  ["the defaults, known strands, shear rated", { ...DT_DEFAULTS, prestress: { mode: "known", strands: 12 }, options: { ...DT_DEFAULTS.options, checkShear: true } }],
  ["a skewed multi-beam deck, by the lever rule", { ...DT_DEFAULTS, skew: 50, deck: { ...DT_DEFAULTS.deck, present: false } }],
  ["a bridge built in 1996, designed for HS25", { ...DT_DEFAULTS, span: 22, structureLength: 23, bridge: { ...DT_DEFAULTS.bridge, yearBuilt: 1996 } }],
  ["a short span designed before the 1.6 development multiplier", { ...DT_DEFAULTS, span: 22, structureLength: 23 }],
  ["a multi-beam deck built in 1970, designed by the slab rule", { ...DT_DEFAULTS, span: 24, structureLength: 25, deck: { ...DT_DEFAULTS.deck, present: false } }],
  ["a multi-beam deck built in 1982, designed by the 1977 formula", { ...DT_DEFAULTS, span: 24, structureLength: 25, bridge: { ...DT_DEFAULTS.bridge, yearBuilt: 1982 }, deck: { ...DT_DEFAULTS.deck, present: false } }],
  ["a skewed multi-beam deck built in 1982, lever rule and the 1977 formula", { ...DT_DEFAULTS, span: 24, structureLength: 25, skew: 50, bridge: { ...DT_DEFAULTS.bridge, yearBuilt: 1982 }, deck: { ...DT_DEFAULTS.deck, present: false } }],
  ...(fixtures as unknown as { name: string; bridge: Record<string, unknown> }[]).map((f): [string, DtInputs] => [f.name, dtInputsFromBridgeFile(f.bridge)]),
];

describe("double-tee rating calc package", () => {
  for (const [name, inputs] of cases) {
    it(`works out ${name} with no errors, matching the engine`, () => {
      const r = rateDoubleTee(inputs);
      const c = workOut(inputs);
      expect(c.errors).toEqual([]);
      const hs = r.ratings[0];
      const hsFlex = hs.per.reduce((a, p) => (p.flexInv.inv < a.flexInv.inv ? p : a));
      close(c.value("RF_{inv,HS}\\coloneq"), hsFlex.flexInv.inv);
      // Operating at the same point (with minimum steel, k depends on the level, so the operating minimum may be elsewhere).
      close(c.value("RF_{opr,HS}\\coloneq"), hsFlex.points.find((p) => p.check === "flexure" && Math.abs(p.x - hsFlex.flexInv.x) < 1e-9)!.opr!);
      close(c.value("P_j\\coloneq", "kip"), r.solve.Pj);
      close(c.value("I_m\\coloneq"), r.impact);
      // Service at the same point and girder.
      const svc = (check: string) => hsFlex.points.find((p) => p.check === check && Math.abs(p.x - hsFlex.flexInv.x) < 1e-9)!.inv;
      if (inputs.options.ignoreTension && inputs.prestress.mode === "back-calculate") expect(c.text).toMatch(/final tension limit is ignored/);
      else close(c.value("RF_{t,HS}\\coloneq"), svc("tension"));
      close(c.value("RF_{c1,HS}\\coloneq"), svc("compression"));
      close(c.value("RF_{c2,HS}\\coloneq"), svc("compression-ll"));
      // The worked example (CO Type 3, or the first legal vehicle): its operating flexure rating.
      for (const v of [r.ratings.find((q) => q.name === "CO Type 3") ?? r.ratings[1]].filter(Boolean)) {
        const p = v.per.reduce((a, q) => (q.flexOpr.opr! < a.flexOpr.opr! ? q : a));
        const code = { "CO Type 3": "T3", "CO Type 3S2": "T3S2", "CO Type 3-2": "T32", "CO SU6": "SU6", "CO SU7": "SU7", "CO Permit": "PMT", "CO Mod Tandem": "MT" }[v.name] ?? v.name;
        close(c.value(`RF_{opr,${code}}\\coloneq`), p.flexOpr.opr!);
      }
      expect(c.checks.filter((x) => x.includes("NG"))).toEqual([]);
      // With one strand fewer, at least one of the checks shown fails (the block is left out otherwise).
      if (c.fewerChecks.length) expect(c.fewerChecks.some((x) => x.includes("NG"))).toBe(true);
      // No one is credited by name.
      expect(c.text).not.toMatch(/\b[A-Z][a-z]+'s (rule|sheet|era table|approach|model|setup|checklist)/);
      // References are design codes (AASHTO, MBE, CDOT BRM/BDM), never the software or background files.
      const refs = [c.text, ...dtRatingCalcLines(inputs, "Test bridge").flatMap((l) => ("ref" in l && l.ref ? [l.ref] : []))].join("\n");
      expect(refs).not.toMatch(/ALLCON|sample BrR|sample model|BrR model\)|B-17-DL|TELLRD|rating scripts|reference sheet|bridge file|BrR's value|as BrR\b/i);
    });
  }
});

describe("strand location note", () => {
  it("says where a back-calculated bridge's strands are placed, and why the 1982 standard doesn't apply", () => {
    const aur07 = dtInputsFromBridgeFile((fixtures as unknown as { name: string; bridge: Record<string, unknown> }[]).find((f) => f.name === "AUR07.0-H.0")!.bridge);
    const note = workOut(aur07).text.split("\n").find((t) => t.startsWith("Strand location"));
    expect(note).toMatch(/2 strands per row per stem, the first row 2 in above the bottom, rows at 2 in\. For \d+ strands this gives a centroid of [\d.]+ in\.$/);
    expect(note).toContain("the CDOH Double-T Standard (rev. 3-1-82) does not cover this bridge built in 1970 with 24\" deep units on a 33 ft span");
  });
});

describe("the strength-only note of a back-calculated rating", () => {
  const texts = (i: DtInputs) => dtRatingCalcLines(i, "Test").flatMap((l) => ("text" in l && typeof l.text === "string" ? [l.text] : []));
  const base: DtInputs = { ...DT_DEFAULTS, span: 29, structureLength: 30, loads: { ...DT_DEFAULTS.loads, asphalt: 0 }, options: { ...DT_DEFAULTS.options, solveForService: true } };
  it("gives the strands and the lowest rating by strength alone, citing BRM 1.7.2(A)", () => {
    const note = texts(base).find((t) => t.startsWith("Strength alone:-"));
    expect(note).toBeDefined();
    expect(note).toContain("BRM 1.7.2(A)");
  });
  it("is left out when the service tension isn't solved for", () => {
    expect(texts({ ...base, options: { ...base.options, solveForService: false } }).some((t) => t.startsWith("Strength alone:-"))).toBe(false);
  });
});
