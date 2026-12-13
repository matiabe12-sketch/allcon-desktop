import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, evaluateSheet, type SheetItem, type Value } from "@/lib/calcs/evaluate";
import { layout } from "@/lib/calcs/library/templates";
import { readingOrder } from "@/lib/calcs/types";
import { I05VA_GIRDER } from "../bridge/i05va.fixture";
import { I18BC_GIRDER } from "../bridge/i18bc.fixture";
import { BARS, DesignError } from "../walls/cip";
import { continuousBeam } from "./continuous";
import { BRM_MIN_WEARING, LRFR_DEFAULTS, minReinforcementK, rateGirder, ratingDesign, ratingHaunch, ratingInputs, topTension } from "./lrfr";
import { lrfrCalcLines } from "./lrfr-calc";
import { designGirder, GIRDER_DEFAULTS, pierBarDevelopment, pierBarFy, pierBarShare, roadwayWidth, shearResistanceOf, type GirderInputs } from "./prestressed";

// The deck's bars over a pier of girders made continuous, the negative moment they resist, and its rating:
// - CDOT BDM 5.5.1.7: the moment at the face of support (the pier's centerline for the typical pin detail); the
//   deck's continuous top bars bundled with the bars added over the pier; no bottom bars where partial-depth
//   precast deck panels are permitted. BDM 9.6.2: only the top bars unless the plans prohibit stay-in-place forms.
// - CDOT BRM 9A-2 IV: a rating takes the negative moment at the pier's centerline, with the primary negative moment
//   reinforcement and only the top layer of the slab's distribution reinforcement, within the effective width.
// - MBE 6A.5.6: a section short of the minimum reinforcement has its resistance reduced by K = Mr / Mmin.
// - CDOT BRM 15-2, 1.1 and Table 1-1: a rating's dead loads (163 pcf precast, 150 pcf cast in place, 3 in of asphalt).

const near = (a: number, b: number, rel = 1e-3, abs = 1e-6) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThanOrEqual(rel * Math.abs(b) + abs);
const ON = { ...LRFR_DEFAULTS, on: true };
// Two 120 ft spans, the bearings 1 ft either side of the pier's centerline: the continuous beam's spans are 121 ft.
const two: GirderInputs = { ...GIRDER_DEFAULTS, pierBearingOffset: 1, extraSpans: [{ L: 120, strands: null, harped: null }] };
// As plans show them: #8 at 6 in over the pier bundled with the top mat's #4 at 6 in, 2 in clear under #5 transverse bars, no bottom mat.
const PLAN = { topBar: 8, topSpacing: 6, contBar: 4, contSpacing: 6, botBar: 5, botSpacing: 0, coverTop: 2.625, coverBottom: 1 };
const pierOf = (d: ReturnType<typeof designGirder>, side: "interior" | "exterior" = "interior") => d.spans[0][side].stations.find((s) => s.pier)!;

describe("the deck's bars over a pier", () => {
  it("counts the deck's continuous top bars with the bars added over the pier (CDOT BDM 5.5.1.7)", () => {
    const n = designGirder({ ...two, pierBars: PLAN }).spans[0].interior.negativeSection!;
    const [b8, b4] = [BARS[8], BARS[4]];
    // In the 96 in effective width: 16 #8 and 16 #4.
    near(n.layers.top.As, 16 * b8.area, 1e-9);
    near(n.layers.cont!.As, 16 * b4.area, 1e-9);
    expect(n.layers.bottom).toBeNull();
    near(n.As, 15.84, 1e-9);
    // Both under the same cover, their tops level: the smaller bar's center is the higher.
    const y8 = 80.5 - 2.625 - b8.dia / 2;
    const y4 = 80.5 - 2.625 - b4.dia / 2;
    near(n.layers.top.y, y8, 1e-9);
    near(n.layers.cont!.y, y4, 1e-9);
    near(n.dt, y4, 1e-9);
    // By hand: the BT-72's 26 in bottom flange in compression, a = T / (0.85 f′c b).
    const a = (n.As * 60) / (0.85 * 8.5 * 26);
    const Mn = (16 * b8.area * 60 * (y8 - a / 2) + 16 * b4.area * 60 * (y4 - a / 2)) / 12;
    near(n.Mn, Mn, 0.01);
    expect(n.phi).toBe(0.9);
    // Bundled: the layer's bar spacing is the closer of the two.
    expect(n.sTop).toBe(6);
    expect(designGirder({ ...two, pierBars: { ...PLAN, contSpacing: 12 } }).spans[0].interior.negativeSection!.sTop).toBe(6);
    expect(designGirder({ ...two, pierBars: { ...PLAN, contSpacing: 4 } }).spans[0].interior.negativeSection!.sTop).toBe(4);
  });

  it("checks crack control at the bundled layer's spacing", () => {
    const d = designGirder({ ...two, pierBars: { ...PLAN, contSpacing: 4 } });
    expect(d.spans[0].interior.checks.find((c) => c.id === "crack-control")!.demand).toBe(4);
  });

  it("takes a bottom mat spacing of 0 as no bottom mat, and continuous bars need a size", () => {
    const pb = GIRDER_DEFAULTS.pierBars;
    const g = designGirder({ ...two, pierBars: { ...pb, botSpacing: 0 } }).spans[0].interior;
    near(g.negativeSection!.As, (BARS[pb.topBar].area * 96) / pb.topSpacing, 1e-9);
    expect(g.negativeSection!.layers.bottom).toBeNull();
    expect(g.negativeSection!.bottomOut).toBeNull();
    // Nothing more to leave out for a rating: the same section.
    expect(g.negativeSectionTop).toBe(g.negativeSection);
    expect(() => designGirder({ ...two, pierBars: { ...pb, contBar: 2, contSpacing: 6 } })).toThrow(DesignError);
  });

  it("CDOT: leaves the bottom mat out where deck panels are permitted (BDM 5.5.1.7)", () => {
    const cdot: GirderInputs = { ...two, criteria: "cdot", humidity: 55, tContinuity: 90 };
    const pb = cdot.pierBars;
    const top = (BARS[pb.topBar].area * 96) / pb.topSpacing;
    const bot = (BARS[pb.botBar].area * 96) / pb.botSpacing;
    const panels = designGirder({ ...cdot, deckPanels: true }).spans[0].interior.negativeSection!;
    near(panels.As, top, 1e-9);
    expect(panels.bottomOut).toBe("panels");
    const formed = designGirder({ ...cdot, deckPanels: false }).spans[0].interior.negativeSection!;
    near(formed.As, top + bot, 1e-9);
    expect(formed.bottomOut).toBeNull();
    // Other criteria take the bottom mat as entered.
    near(designGirder({ ...two, deckPanels: true }).spans[0].interior.negativeSection!.As, top + bot, 1e-9);
  });

  it("a rating's section is the top layer alone (CDOT BRM 9A-2 IV)", () => {
    const g = designGirder({ ...two, pierBars: { ...GIRDER_DEFAULTS.pierBars, contBar: 4, contSpacing: 6 } }).spans[0].interior;
    const pb = GIRDER_DEFAULTS.pierBars;
    const top = (BARS[pb.topBar].area * 96) / pb.topSpacing + (BARS[4].area * 96) / 6;
    near(g.negativeSection!.As, top + (BARS[pb.botBar].area * 96) / pb.botSpacing, 1e-9);
    near(g.negativeSectionTop!.As, top, 1e-9);
    expect(g.negativeSectionTop!.bottomOut).toBe("rating");
    expect(g.negativeSectionTop!.phiMn).toBeLessThan(g.negativeSection!.phiMn);
  });
});

describe("where the negative moment over a pier is taken (CDOT BDM 5.5.1.7)", () => {
  // Two equal spans L: a uniform load w gives −wL²/8 at the pier; 1 ft away, at the bearing, w·(120·1/2) − (wL²/8)·(120/121).
  const atPier = -(121 ** 2) / 8;
  const atBearing = 60 - (121 * 120) / 8;

  it("at the bearings' centerline by AASHTO's criteria, with the pier's centerline kept for a rating", () => {
    const d = designGirder(two);
    const g = d.spans[0].interior;
    const st = pierOf(d);
    expect(g.negAtPier).toBe(false);
    near(st.negative!.Mdc2, g.loads.wDC2 * atBearing);
    near(st.negative!.Mdw, g.loads.wDW * atBearing);
    near(st.negativePier!.Mdc2, g.loads.wDC2 * atPier);
    near(st.negativePier!.Mdw, g.loads.wDW * atPier);
    // HL-93 at the pier's centerline: the beam's own envelope at its support.
    near(st.negativePier!.Mll / st.negativePier!.df, continuousBeam([121, 121]).liveEnvelope(0, 121).Mneg, 1e-9);
    expect(st.negativePier!.Mu).toBeLessThan(st.negative!.Mu);
    // The check takes the bearing's.
    near(g.checks.find((c) => c.id === "neg-flexure")!.demand, -st.negative!.Mu, 1e-9);
  });

  it("at the pier's centerline by CDOT's criteria (the typical pin detail), or the bearings' when chosen (an integral pier)", () => {
    const cdot: GirderInputs = { ...two, criteria: "cdot", humidity: 55, tContinuity: 90 };
    const d = designGirder(cdot);
    const g = d.spans[0].interior;
    const st = pierOf(d);
    expect(g.negAtPier).toBe(true);
    expect(st.negativePier).toBe(st.negative);
    near(st.negative!.Mdc2, g.loads.wDC2 * atPier);
    near(g.checks.find((c) => c.id === "neg-flexure")!.demand, -st.negative!.Mu, 1e-9);
    // The girder's own weight and the deck's stay on the simple span: nothing over the pier.
    expect(st.Mg).toBe(0);
    expect(st.Mdeck).toBe(0);
    const integral = designGirder({ ...cdot, negMomentAt: "bearing" });
    expect(integral.spans[0].interior.negAtPier).toBe(false);
    near(pierOf(integral).negative!.Mdc2, integral.spans[0].interior.loads.wDC2 * atBearing);
    near(pierOf(integral).negativePier!.Mdc2, integral.spans[0].interior.loads.wDC2 * atPier);
    // And the pier's centerline can be chosen under any criteria.
    expect(designGirder({ ...two, negMomentAt: "pier" }).spans[0].interior.negAtPier).toBe(true);
  });

  it("carries the pedestrians' part where each moment is taken, also where a joint isn't fully effective", () => {
    const walk: GirderInputs = { ...two, sidewalk: { width: 0, dc: 0.2, pl: 0.15 } };
    const st = pierOf(designGirder(walk));
    near(st.negative!.pl!, 0.15 * atBearing);
    near(st.negativePier!.pl!, 0.15 * atPier);
    expect(st.pl!.Mneg).toBe(st.negative!.pl);
    // Simple spans enveloped with the continuous beam: the negative moment is still the continuous beam's.
    near(pierOf(designGirder({ ...walk, continuity: "envelope" })).negativePier!.pl!, 0.15 * atPier);
  });
});

describe("the rating over a pier (CDOT BRM, MBE)", () => {
  it("MBE 6A.5.6: K = Mr / Mmin, not more than 1.0, with Mmin the lesser of Mcr and 1.33 Mu", () => {
    expect(minReinforcementK(800, 1000, 900)).toBeCloseTo(0.8, 12); // Mcr governs Mmin
    expect(minReinforcementK(800, 1000, -700)).toBeCloseTo(800 / (1.33 * 700), 12); // 1.33 Mu governs, a hogging moment
    expect(minReinforcementK(800, 1000, 500)).toBe(1); // 1.33 Mu = 665, met
    expect(minReinforcementK(1200, 1000, 2000)).toBe(1);
    expect(minReinforcementK(800, 1000, 0)).toBe(1);
  });

  it("carries the dead loads of BRM 1.1 and Table 1-1 (BRM 15-2)", () => {
    const ri = ratingInputs({ ...two, fws: 25 });
    expect([ri.wcLoad, ri.wcDeckLoad, ri.fws]).toEqual([0.163, 0.15, 36.67]);
    expect(BRM_MIN_WEARING).toBe(36.67); // 3 in of asphalt at 146.667 pcf
    // A thicker wearing surface stays.
    expect(ratingInputs({ ...two, fws: 50 }).fws).toBe(50);
    const rd = ratingDesign(two);
    const g = rd.design.spans[0].interior;
    near(g.loads.wg, (g.g.A / 144) * 0.163, 1e-9);
    // A haunch worked out from the camber stays the design's: the deck's load changes only by its unit weight
    // (CDOT's criteria take a 4.5 ksi deck at 150 pcf with its reinforcement, as Table 1-1 does).
    const cdot: GirderInputs = { ...two, criteria: "cdot", humidity: 55, tContinuity: 90, haunchMode: "computed" };
    const ownC = designGirder(cdot);
    const ratedC = ratingDesign(cdot, ownC).design;
    for (const side of ["interior", "exterior"] as const) {
      near(ratedC.spans[1][side].loads.wDeck, ownC.spans[1][side].loads.wDeck, 2e-4);
      near(ratedC.spans[1][side].loads.wg / ownC.spans[1][side].loads.wg, 0.163 / 0.155, 1e-9);
    }
    // Where the design's loads are already the rating's, the loads stay; the section still gains the haunch (BRM 9A).
    const own = designGirder(ri);
    const again = ratingDesign(ri, own).design;
    near(again.spans[0].interior.loads.wg, own.spans[0].interior.loads.wg, 1e-9);
    near(again.spans[0].interior.loads.wDeck, own.spans[0].interior.loads.wDeck, 1e-9);
    expect(again.spans[0].interior.comp.hh).toBeGreaterThan(own.spans[0].interior.comp.hh);
  });

  // Light bars over the pier (#6 at 7 in), short of the cracking moment, with a bottom mat the rating leaves out; no restraint moments.
  const light: GirderInputs = { ...two, restraintMoments: "none", pierBars: { topBar: 6, topSpacing: 7, botBar: 5, botSpacing: 6, coverTop: 2.5, coverBottom: 1 }, rating: ON };

  it("rates the negative moment at the pier's centerline, the top layer alone, reduced by K", () => {
    const rd = ratingDesign(light);
    const q = rateGirder(rd.inputs, rd.design, ON);
    const a = q.hl93.inventoryStrength;
    expect(a.limit).toBe("Strength, flexure (negative)");
    const line = rd.design.spans[a.span][a.girder];
    const st = line.stations.find((s) => Math.abs(s.x - a.x) < 1e-9)!;
    expect(st.pier).toBe(true);
    const n = st.negativePier!;
    const sec = line.negativeSectionTop!;
    expect(sec.layers.bottom).toBeNull();
    expect(line.negativeSection!.layers.bottom).not.toBeNull();
    // Mcr is the lesser of the two here: Mmin = Mcr.
    expect(sec.Mcr).toBeLessThan(1.33 * -n.Mu);
    const K = sec.phiMn / sec.Mcr;
    expect(K).toBeLessThan(1);
    expect(n.Mr).toBe(0);
    const dead = -(1.25 * n.Mdc2 + 1.5 * n.Mdw + n.Mr);
    const rf = (K * sec.phiMn - dead) / (1.75 * -n.Mll);
    expect(rf).toBeGreaterThan(0);
    near(a.rf, rf, 1e-9);
    // A legal truck over the same pier: its own envelope at the pier's centerline.
    const t3 = q.ratings.find((v) => v.name === "CO Type 3")!;
    expect(t3.rf.limit).toBe("Strength, flexure (negative)");
  });

  it("works the rating out in the calc package as the engine rates it", () => {
    for (const i of [light, { ...two, criteria: "cdot" as const, humidity: 55, tContinuity: 90, deckPanels: true, pierBars: PLAN, rating: ON }]) {
      const own = designGirder(i);
      const rd = ratingDesign(i, own);
      const rated = rateGirder(rd.inputs, rd.design, ON);
      const regions = readingOrder(layout(lrfrCalcLines(i, own), { x: 0, y: 0 }));
      const items = regions.flatMap((r): SheetItem[] => (r.kind === "text" || r.kind === "image" ? [] : [r as SheetItem]));
      const values = new Map<string, Value>();
      const results = evaluateSheet(items, DEFAULT_SETTINGS, values);
      expect(regions.filter((r) => results.get(r.id)?.kind === "error")).toEqual([]);
      const value = (start: string) => values.get(regions.find((x) => x.kind === "math" && x.latex.startsWith(start))!.id) as number;
      expect(value("RF_{inv}")).toBeCloseTo(rated.hl93.inventoryStrength.rf, 2);
      // The reported operating factor is truncated to two decimals (BRM 1.14).
      expect(Math.floor(value("RF_{op}") * 100 + 1e-9) / 100).toBeCloseTo(rated.hl93.operating.rf, 9);
      // The chapter says what the rating carries, in the package's lead-in style.
      const notes = regions.flatMap((r) => (r.kind === "text" ? [r.text] : []));
      expect(notes.some((t) => t.startsWith("Loads:- The dead loads take the unit weights of BRM Table 1-1 (BRM 15-2)"))).toBe(true);
      expect(notes.some((t) => t.startsWith("Over the piers:- The negative moment is taken at the centerline of the pier."))).toBe(true);
    }
  });
});

// The plans' bars of two CDOT bridges with deck panels: the pier's bars bundled with the top mat's #4 at 6 in, 2 in
// clear under the #5 transverse bars, no bottom mat counted.
describe("the plans' bars over the piers of I-05-VA and I-18-BC", () => {
  const byHand = (n: NonNullable<ReturnType<typeof designGirder>["spans"][number]["interior"]["negativeSection"]>) => (n.mats.reduce((s, m) => s + m.As * 60 * (m.y - n.flex.a / 2), 0) / 12) * n.phi;

  it("I-05-VA: #8 at 6 in with #4 at 6 in, within 2% of the designer's resistance", () => {
    const d = designGirder(I05VA_GIRDER);
    const int = d.spans[0].interior.negativeSection!;
    const ext = d.spans[0].exterior.negativeSection!;
    expect(d.spans[0].interior.comp.beff).toBeCloseTo(96, 6);
    near(int.As, (96 / 6) * (0.79 + 0.2), 1e-9); // 15.84 in²
    near(ext.As, (d.spans[0].exterior.comp.beff / 6) * (0.79 + 0.2), 1e-9);
    expect(int.layers.bottom).toBeNull();
    expect(d.spans[0].interior.negAtPier).toBe(true);
    // The block stays in the bottom flange's constant width: the bars' forces about its mid-depth.
    near(int.phiMn, byHand(int), 2e-3);
    // The designer's φMn is 4,164.7 kip·ft with the bars' center 2 in from the top (d = 60 in); the plans' 2 in clear
    // under the #5 transverse bars puts it lower.
    expect(int.phiMn / 4164.7).toBeGreaterThan(0.98);
    expect(int.phiMn / 4164.7).toBeLessThan(1);
    // A rating has nothing more to leave out.
    expect(d.spans[0].interior.negativeSectionTop).toBe(d.spans[0].interior.negativeSection);
  });

  it("I-18-BC: #9 at 6 in with #4 at 6 in", () => {
    const d = designGirder(I18BC_GIRDER);
    for (const side of ["interior", "exterior"] as const) {
      const g = d.spans[0][side];
      const n = g.negativeSection!;
      near(n.As, (g.comp.beff / 6) * (1.0 + 0.2), 1e-9);
      expect(n.layers.bottom).toBeNull();
      expect(n.sTop).toBe(6);
      near(n.phiMn, byHand(n), 2e-3);
      expect(g.checks.find((c) => c.id === "neg-flexure")!.ok).toBe(true);
    }
  });
});

// Shear is checked at the first point of each zone of lighter stirrups (5.7.3.3), with that zone's stirrups.
describe("check points where the stirrups thin out", () => {
  it("adds a point at each zone's start, from both ends of a continuous span, with the lighter stirrups", () => {
    // The defaults: #5 at 3.5 in for 1.75 ft, #5 at 6 for 10.5 ft, #4 at 12 for 30 ft, then #4 at 18.
    const d = designGirder(two);
    const line = d.spans[0].interior;
    const at = (x: number) => line.stations.find((s) => Math.abs(s.x - x) < 1e-6);
    for (const [x, av, s] of [[12.25, 0.4, 12], [42.25, 0.4, 18], [two.L - 12.25, 0.4, 12], [two.L - 42.25, 0.4, 18]] as const) {
      const st = at(x)!;
      expect(st, `a point at ${x} ft`).toBeTruthy();
      expect(st.label).toMatch(/^Stirrups change to #4 @ 1[28]"/);
      expect([st.shear!.Av, st.shear!.s]).toEqual([av, s]);
    }
    // 1.75 ft is inside the critical section, so it carries no shear check; nothing is added where stirrups don't thin.
    expect(at(1.75)?.shear).toBeUndefined();
    // The zone's first point has the zone's largest shear, so no later point of the zone has a lower Vs or a higher Vu.
    const first = at(42.25)!;
    const later = line.stations.filter((s) => s.x > 42.25 && s.x <= two.L / 2 && s.shear);
    expect(later.length).toBeGreaterThan(0);
    for (const s of later) expect(Math.abs(s.Vu)).toBeLessThanOrEqual(Math.abs(first.Vu) + 1e-6);
  });

  it("I-05-VA and I-18-BC: the plans' D20 web stirrups (0.40 in²) past the full-height #4 bars", () => {
    expect(I05VA_GIRDER.stirrups.map((z) => [z.spacing, +(z.legs * ((z.bundle?.bars ?? 1) * 0.2 + (z.bundle?.wire ?? 0))).toFixed(2)])).toEqual([[3, 0.8], [4, 0.8], [6, 0.8], [6, 0.4], [12, 0.4], [18, 0.4]]);
    // The first 20 sets: 6 at 3 in, 11 at 4 in and 3 at 6 in.
    near(I05VA_GIRDER.stirrups.slice(0, 3).reduce((n, z) => n + (z.length * 12) / z.spacing, 0), 20, 1e-9);
    expect(I18BC_GIRDER.stirrups.map((z) => [z.spacing, +(z.legs * ((z.bundle?.bars ?? 1) * 0.2 + (z.bundle?.wire ?? 0))).toFixed(2)])).toEqual([[3, 0.8], [4, 0.8], [6, 0.8], [9, 0.4]]);
    // The first 30 sets: 4 at 3 in, 6 at 4 in and 20 at 6 in.
    near(I18BC_GIRDER.stirrups.slice(0, 3).reduce((n, z) => n + (z.length * 12) / z.spacing, 0), 30, 1e-9);
  });
});

// The shear's resistance goes with the moment that comes with the shear (MBE 6A.5.8; AASHTO 5.7.3.4.2).
describe("the moment that comes with the largest shear", () => {
  it("simple span by hand: the truck's rear axle on the section, the lane load from there to the far end", () => {
    const L = 100;
    const x = 25;
    const e = continuousBeam([L]).liveEnvelope(0, x, 0.33);
    // Left reaction = the shear at x (nothing to its left): truck 32, 32 and 8 kip at x, x + 14 and x + 28.
    const Vt = (32 * (L - x) + 32 * (L - x - 14) + 8 * (L - x - 28)) / L;
    const Vl = (0.64 * (L - x) ** 2) / (2 * L);
    near(e.V, Vt * 1.33 + Vl, 2e-3);
    near(e.Mv, (Vt * 1.33 + Vl) * x, 5e-3);
    expect(e.Mv).toBeLessThanOrEqual(e.Mpos + 1e-6);
  });

  it("is negative next to a pier and positive farther out; the deck's bars are the tension steel only where it is negative", () => {
    const d = designGirder(two);
    const line = d.spans[1].interior; // from the pier into span 2
    const checked = line.stations.filter((s) => s.shear && s.x < line.L / 2);
    expect(checked.length).toBeGreaterThan(4);
    for (const s of checked) {
      expect(s.MuV, `at ${s.x} ft`).toBeDefined();
      const top = s.longitudinal?.side === "top";
      // The deck's bars only where both the negative envelope and the moment with the shear are negative.
      expect(top).toBe(!!s.negative?.inRegion && s.negative.Mu < 0 && s.MuV! < 0);
      // The moment with the shear lies inside the envelopes.
      expect(s.MuV!).toBeLessThanOrEqual(s.Mu + 1e-6);
    }
    expect(checked[0].MuV!).toBeLessThan(0);
    expect(checked[checked.length - 1].MuV!).toBeGreaterThan(0);
    // At least one point in the negative moment region now takes the strands' side.
    expect(checked.some((s) => s.negative?.inRegion && s.negative.Mu < 0 && s.MuV! >= 0 && s.longitudinal?.side !== "top")).toBe(true);
  });
});

// CDOT BRM 9A (the haunch used for the section properties, the rest as load) and MBE Eq. 6A.5.8-1.
describe("a rating's section and stirrups", () => {
  it("counts the least haunch in the composite section and keeps the design's haunch as load", () => {
    expect(ratingHaunch({ haunch: 2 })).toBe(2);
    expect(ratingHaunch({ haunch: 2 }, { D1: 6.25, D2: 6.7, D2over: 5.9 })).toBe(5.9);
    expect(ratingHaunch({ haunch: 2 }, { D1: 3, D2: 3.5, D2over: 4 })).toBe(3);
    expect(ratingHaunch({ haunch: 2 }, { D1: 1, D2over: -0.5 })).toBe(0);
    const own = designGirder(two);
    const rd = ratingDesign(two, own);
    const line = rd.design.spans[0].interior;
    expect(own.spans[0].interior.comp.hh).toBe(0); // the design check leaves the haunch out of the section
    near(line.comp.hh, ratingHaunch(two, own.spans[0].interior.haunch));
    expect(line.comp.hh).toBeGreaterThan(0);
    near(line.comp.h, own.spans[0].interior.comp.h + line.comp.hh);
    // The deck's and haunch's weight is the design's at the rating's unit weight: the same haunch as load.
    near(line.haunch.design, own.spans[0].interior.haunch.design);
  });

  it("averages the stirrups over the crack where it crosses a spacing change, by hand", () => {
    const own = designGirder(two);
    const rd = ratingDesign(two, own);
    for (const [k, line] of [rd.design.spans[0].interior, rd.design.spans[1].interior].entries()) {
      const mine = own.spans[k].interior;
      const at = line.stations.filter((s) => s.shear && s.label.startsWith("Stirrups change"));
      expect(at.length).toBeGreaterThan(0);
      for (const s of at) {
        const sh = s.shear!;
        // The design check takes the zone at the point.
        const d = mine.stations.find((q) => Math.abs(q.x - s.x) < 1e-6)!.shear!;
        near(d.AvS, d.Av / d.s);
        // At a spacing change the crack lies half in each zone (when it stays inside the two): the mean of the two.
        near(sh.crack, sh.dv / Math.tan((sh.theta * Math.PI) / 180) / 12);
        expect(sh.AvS).toBeGreaterThan(sh.Av / sh.s);
        near(sh.Vs, (sh.AvS * two.fy * sh.dv) / Math.tan((sh.theta * Math.PI) / 180));
      }
      // Well inside one zone the average is the zone's own.
      const midspan = line.stations.filter((s) => s.shear).reduce((a, b) => (Math.abs(b.x - line.L / 2) < Math.abs(a.x - line.L / 2) ? b : a)).shear!;
      near(midspan.AvS, midspan.Av / midspan.s);
    }
    // Default girder, first change: 12.25 ft from the end, between two zones the crack stays within.
    const s0 = rd.design.spans[0].interior.stations.find((s) => s.shear && s.label.startsWith("Stirrups change") && Math.abs(s.x - 12.25) < 1e-6)!;
    const z = two.stirrups;
    const area = (q: (typeof z)[number]) => 2 * BARS[q.bar].area;
    let acc = 0;
    const k = z.findIndex((q) => (acc += q.length) > 12.25 - 1e-9);
    const lighter = z[k + 1] ?? z[k];
    const heavier = z[k];
    if (s0.shear!.crack / 2 <= Math.min(heavier.length, lighter.length || Infinity)) near(s0.shear!.AvS, (area(heavier) / heavier.spacing + area(lighter) / lighter.spacing) / 2, 2e-2);
  });

  it("says both in the rating chapter", () => {
    const rd = ratingDesign(two);
    const q = rateGirder(rd.inputs, rd.design, { ...LRFR_DEFAULTS, on: true });
    const txt = lrfrCalcLines(two, rd.design, q).map((l) => ("text" in l ? l.text : "")).join("\n");
    expect(txt).toContain("Section:- The composite section counts the least haunch along the girder");
    expect(txt).toContain("MBE Eq. 6A.5.8-1");
  });
});

// The bars added over a pier with their lengths (alternate bars staggered), each counted as developed (5.10.8.2.1).
describe("staggered pier bars", () => {
  it("counts each half of the bars by its length beyond the point, by hand", () => {
    near(pierBarDevelopment(1.0, 60, 4), (2.4 * 1.0 * 60) / 2 / 12); // #8, f′c 4 ksi: 72 in
    const b = { shortLength: 22.5, longLength: 37.5 };
    expect(pierBarShare({}, 30, 6)).toBe(1); // no lengths given: all the bars
    expect(pierBarShare(b, 0, 6)).toBe(1);
    expect(pierBarShare(b, 16.5, 6)).toBe(1); // the short half is still fully developed 6 ft from its end
    near(pierBarShare(b, 19.5, 6), 0.5 * 0.5 + 0.5);
    expect(pierBarShare(b, 22.5, 6)).toBe(0.5);
    near(pierBarShare(b, 34.5, 6), 0.25);
    expect(pierBarShare(b, 37.5, 6)).toBe(0);
    expect(pierBarShare({ shortLength: 37.5, longLength: 22.5 }, 30, 6)).toBe(0.5); // either order
  });

  it("adds a point where each half ends and checks every point against the bars developed there", () => {
    const st: GirderInputs = { ...two, pierBars: { ...two.pierBars, shortLength: 10, longLength: 20 } };
    const plain = designGirder(two).spans[1].interior;
    const line = designGirder(st).spans[1].interior;
    const ends = line.stations.filter((s) => /pier bars end/i.test(s.label));
    expect(ends.map((s) => Math.round((s.x + line.shift) * 100) / 100).sort((a, b) => a - b)).toEqual([10, 20]);
    const ld = pierBarDevelopment(BARS[st.pierBars.topBar].dia, st.fy, st.fcDeck);
    for (const s of line.stations.filter((q) => q.negative && q.negative.Mu < 0)) {
      const n = s.negativePier ?? s.negative!;
      const dp = s.pier ? 0 : s.x + line.shift;
      near(n.bars!, pierBarShare(st.pierBars, dp, ld), 1e-9, 1e-9);
      // All the bars: the pier section's resistance; fewer: less.
      if (n.bars === 1) near(n.phiMn!, plain.negativeSection!.phiMn, 1e-6);
      else expect(n.phiMn!).toBeLessThan(plain.negativeSection!.phiMn);
    }
    // At the pier nothing changes.
    const p = line.stations.find((s) => s.pier)!;
    near((p.negativePier ?? p.negative!).phiMn!, plain.negativeSection!.phiMn, 1e-6);
    // The rating takes each point's own resistance and says so.
    const rd = ratingDesign(st);
    const q = rateGirder(rd.inputs, rd.design, { ...LRFR_DEFAULTS, on: true });
    expect(q.hl93.inventory.rf).toBeGreaterThan(0);
    expect(lrfrCalcLines(st, rd.design, q).map((l) => ("text" in l ? l.text : "")).join("\n")).toContain("Pier bars:- The bars added over the pier are staggered");
  });
});

// The deck bars' own yield (stainless or high-strength bars), the roadway beside a one-sided sidewalk, and the
// rating's shear resistance and longitudinal reinforcement check (MBE 6A.5.8).
describe("deck bar yield, roadway width and the rating's shear", () => {
  it("takes the deck bars' own yield over the piers, not over 100 ksi", () => {
    expect(pierBarFy(two)).toBe(two.fy);
    expect(pierBarFy({ ...two, pierBars: { ...two.pierBars, fy: 75 } })).toBe(75);
    expect(pierBarFy({ ...two, pierBars: { ...two.pierBars, fy: 120 } })).toBe(100);
    const base = designGirder(two).spans[1].interior.negativeSection!;
    const hi = designGirder({ ...two, pierBars: { ...two.pierBars, fy: 100 } }).spans[1].interior.negativeSection!;
    expect(base.fy).toBe(two.fy);
    expect(hi.fy).toBe(100);
    expect(hi.As).toBeCloseTo(base.As, 9); // the same bars
    expect(hi.phiMn).toBeGreaterThan(1.3 * base.phiMn); // toward 100/60 of the resistance, less the deeper block
    expect(hi.phiMn).toBeLessThan((100 / two.fy) * base.phiMn);
    // At 100 ksi the strain limits are 0.004 and 0.008 (5.6.2.1): this section falls between them, by hand.
    expect(hi.flex.et).toBeGreaterThan(0.004);
    expect(hi.flex.et).toBeLessThan(0.008);
    near(hi.phi, 0.75 + (0.15 * (hi.flex.et - 0.004)) / 0.004, 1e-9);
    expect(base.phi).toBe(0.9);
  });

  it("measures the roadway curb to curb with a sidewalk on one side", () => {
    const deck = (two.nGirders - 1) * two.S + 2 * two.overhang;
    near(roadwayWidth(two), deck - 2 * two.barrierWidth);
    near(roadwayWidth({ ...two, sidewalk: { width: 0, dc: 0.2, pl: 0.1, left: 6, right: 0 } }), deck - 2 * two.barrierWidth - 6);
    near(roadwayWidth({ ...two, sidewalk: { width: 5, dc: 0.2, pl: 0.1 } }), deck - 2 * two.barrierWidth - 10);
  });

  it("gives a rating each vehicle's own shear resistance and the longitudinal reinforcement check", () => {
    const rd = ratingDesign(two);
    const line = rd.design.spans[1].interior;
    const st = line.stations.find((s) => s.phiVn && shearResistanceOf(s))!;
    const res = shearResistanceOf(st)!;
    // The design's own loading gives the design's resistance back; a heavier one gives less.
    const M = res.side === "negative" ? -st.negative!.Mu : st.Mu;
    near(res.at(M, st.Vu), st.phiVn!, 1e-6);
    expect(res.at(1.5 * M, 1.5 * st.Vu)).toBeLessThanOrEqual(st.phiVn! + 1e-9);
    const q = rateGirder(rd.inputs, rd.design, { ...LRFR_DEFAULTS, on: true });
    expect(q.longitudinal).not.toBeNull();
    expect(q.longitudinal!.worst.capacity).toBeGreaterThan(0);
    expect(rateGirder(rd.inputs, rd.design, { ...LRFR_DEFAULTS, on: true, shear: false }).longitudinal).toBeNull();
    const text = lrfrCalcLines(two, rd.design, q).map((l) => ("text" in l ? l.text : "")).join("\n");
    expect(text).toContain("Shear resistance:- ");
    expect(text).toContain("Longitudinal reinforcement:- ");
  });
});

describe("Service III at the top of a girder near a pier (AASHTO 5.12.3.3.6)", () => {
  const g: GirderInputs = { ...GIRDER_DEFAULTS, extraSpans: [{ L: GIRDER_DEFAULTS.L, strands: GIRDER_DEFAULTS.strands, harped: GIRDER_DEFAULTS.harped }] };
  const rd = ratingDesign(g, designGirder(g));
  const off = rateGirder(rd.inputs, rd.design, { ...LRFR_DEFAULTS, on: true });
  const on = rateGirder(rd.inputs, rd.design, { ...LRFR_DEFAULTS, on: true, topTension: true });

  it("is reported, and governs only when asked", () => {
    expect(off.topTension).not.toBeNull();
    expect(off.topTension!.governs).toBe(false);
    expect(off.hl93.inventoryService.limit).toBe("Service III, tension");
    expect(on.topTension!.rf).toBeCloseTo(off.topTension!.rf, 9);
    expect(on.hl93.inventoryService.rf).toBeCloseTo(Math.min(off.hl93.inventoryService.rf, off.topTension!.rf), 9);
    expect(on.hl93.inventory.rf).toBeLessThanOrEqual(off.hl93.inventory.rf);
  });

  it("is RF = (fR + fD) / (0.80 fL) with Table 5.9.2.3.1b-1's limits at f′c", () => {
    const line = rd.design.spans[0][off.topTension!.girder];
    const st = line.stations.find((s) => Math.abs(s.x - off.topTension!.x) < 1e-9)!;
    const t = topTension(rd.inputs, line, st, false)!;
    expect(t.fL).toBeGreaterThan(0);
    expect(t.fR).toBeCloseTo(t.bars ? 0.24 * Math.sqrt(rd.inputs.fc) : Math.min(0.0948 * Math.sqrt(rd.inputs.fc), 0.2), 9);
    expect(t.rf).toBeCloseTo((t.fR + t.fD) / (0.8 * t.fL), 9);
    expect(t.bars).toBe(t.As * t.fs >= t.T);
    expect(t.fs).toBeLessThanOrEqual(30);
  });

  it("is absent on a simple span", () => {
    const d = ratingDesign(GIRDER_DEFAULTS, designGirder(GIRDER_DEFAULTS));
    expect(rateGirder(d.inputs, d.design, { ...LRFR_DEFAULTS, on: true, topTension: true }).topTension).toBeNull();
  });
});
