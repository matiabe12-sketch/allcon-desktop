import { designSteelGirder, shearC, STEEL_DEFAULTS, type SteelGirderInputs } from "../girders/steel";
import { appendixA6 } from "../girders/steel-appendix";
import { nonprismaticBeam } from "../girders/steel-beam";
import { bearingStiffener } from "../girders/steel-details";
import { plasticMoment, sectionProps, type DeckSection, type SteelSegment } from "../girders/steel-section";
import { row, type Benchmark, type BenchmarkRow } from "./types";

// The steel girder check against published designs (as src/lib/design/girders/steel.test.ts and
// steel-benchmarks.test.ts).

const plate = (b: number, t: number) => ({ b, t });
const seg = (length: number, top: [number, number], D: number, tw: number, bot: [number, number]): SteelSegment => ({ length, kind: "plate", D, tw, top: plate(...top), bottom: plate(...bot) });

export const steelFhwa2a: Benchmark = {
  id: "steel-fhwa-2a",
  group: "Girders",
  tool: "steel-girder-check",
  toolName: "Steel Girder Check",
  title: "Two-span continuous plate girder (90 + 90 ft)",
  source: "FHWA Steel Bridge Design Handbook, Design Example 2A: Two-Span Continuous Straight Composite Steel I-Girder Bridge (2015)",
  summary: "Four plate girders at 10 ft, 42 × 7/16 in web, two 90 ft spans; the example's girder is allcon's default.",
  editions: [
    "The example follows the 5th Edition (2010); the provisions compared here are unchanged in the 10th.",
    "The pier section fails negative flexure by 6.10.8 alone, as the example finds; it is designed with Appendices A6 and B6, as the example does.",
  ],
  rows: () => {
    const r = designSteelGirder(STEEL_DEFAULTS);
    const at = (X: number) => r.stations.find((s) => Math.abs(s.X - X) < 0.01)!;
    const shear = r.checks.find((c) => c.id === "shear")!;
    return [
      row("Distribution", "Interior girder, moment", 0.734, r.df.spans[0].interior.moment, ""),
      row("Distribution", "Interior girder, shear", 0.952, r.df.spans[0].interior.shear, ""),
      row("Distribution", "Exterior girder, moment (rigid cross-section)", 0.86, r.df.spans[0].exterior.moment, ""),
      row("Strength I", "Positive moment at 36 ft", 4192, at(36).Mpos, "kip·ft", {
        note: "The example analyzes every load on the short-term composite section; the tool carries the girder and deck weight (DC1) on the steel alone (6.10.1.5), which puts DC1 about 5% lower.",
        tol: 0.02,
      }),
      row("Strength I", "Negative moment at the pier", 5365, -at(90).Mneg, "kip·ft", { tol: 0.02 }),
      row("Strength I", "Shear at the abutment", 257, at(0).Vu, "kip"),
      row("Strength I", "Shear at the pier", 337, at(90).Vu, "kip"),
      row("Dead load", "DC2 moment at 36 ft", 147, at(36).M.dc2, "kip·ft"),
      row("Dead load", "DW moment at 36 ft", 120, at(36).M.dw, "kip·ft"),
      row("Shear", "Ratio C of the 7/16 in web", 0.494, shearC(42, 0.4375, 50, 5), "", { tol: 0.002 }),
      row("Shear", "Shear buckling resistance Vcr", 263.2, shear.capacity, "kip"),
      row("Deflection", "Live load deflection", 0.61, r.deflections[0].deflection, "in", { note: "The section stiffness is the example's (48,795 against its 48,806 in⁴). Its 0.917 in for the truck is about 2% above what its own sections give on a continuous beam (0.901 in at 0.47 L, uncracked as it states; 0.905 with the positive section throughout); its analysis model isn't given.", tol: 0.03 }),
    ];
  },
};

type Seg = [number, number, number, [number, number], [number, number]];
/** An NSBA standard plan: 8 ft spacing, five girders, 37 ft deck, 8 in slab, 20° skew, their dead loads. */
const nsba = (spans: number[], segs: Seg[], crossFrames: number, dc1 = 0.93, stiffeners: SteelGirderInputs["stiffeners"] = []): SteelGirderInputs => ({
  ...STEEL_DEFAULTS,
  braces: [],
  appendixA6: false,
  redistribution: false,
  spans,
  nGirders: 5,
  S: 8,
  overhang: 2.5,
  barrierWidth: 1.5,
  skew: 20,
  deckT: 8,
  sacrificial: 0,
  haunch: 4,
  haunchTo: "web",
  n: 0,
  bars: { pct: 1, top: 2 / 3, topCover: 2.5, bottomCover: 1.75, fy: 60 },
  segments: segs.map(([length, D, tw, top, bot]) => ({ length, kind: "plate", D, tw, top: plate(...top), bottom: plate(...bot) })),
  crossFrames,
  stiffeners,
  loads: { ...STEEL_DEFAULTS.loads, mode: "entered", dc1, dc2: 0.3, dw: 0.16 },
  skewShearInterior: true,
});

export const NSBA_PLANS: { name: string; inputs: SteelGirderInputs; reactions: number[][] }[] = [
  { name: "one 100 ft span", inputs: nsba([100], [[100, 42, 0.5, [15, 1], [16, 1.25]]], 25, 0.92), reactions: [[71, 8, 76, 28]] },
  {
    name: "two 100 ft spans",
    inputs: nsba([100, 100], [[70, 42, 0.5, [16, 1], [18, 1.25]], [60, 42, 0.5, [22, 1.25], [22, 1.75]], [70, 42, 0.5, [16, 1], [18, 1.25]]], 20),
    reactions: [[51, 6, 73, 24], [190, 20, 122, 64]],
  },
  {
    name: "two 130 ft spans",
    inputs: nsba(
      [130, 130],
      [[91, 54, 0.5, [16, 1], [18, 1.25]], [19, 54, 0.5, [22, 1], [22, 1]], [40, 54, 0.5, [22, 1.5], [22, 1.75]], [19, 54, 0.5, [22, 1], [22, 1]], [91, 54, 0.5, [16, 1], [18, 1.25]]],
      22,
      0.93,
      [{ from: 103, to: 157, spacing: 162 }],
    ),
    reactions: [[67, 8, 75, 31], [248, 27, 133, 83]],
  },
];

export const steelNsba: Benchmark = {
  id: "steel-nsba-standard-plans",
  group: "Girders",
  tool: "steel-girder-check",
  toolName: "Steel Girder Check",
  title: "Standard plans, 8 ft girder spacing: reactions",
  source: "AISC/NSBA Standard Plans for Steel Bridges (January 2025, AASHTO 10th Edition)",
  summary: "Five plate girders at 8 ft, 8 in slab, 20° skew, in three of the plans' layouts. The plans tabulate each girder's unfactored reactions per load; every check also passes close to its limit in the tool.",
  rows: () => {
    const note = "The plans give reactions to the nearest kip, so a difference under about 1.5 kip is rounding.";
    const out: BenchmarkRow[] = [];
    for (const p of NSBA_PLANS) {
      const r = designSteelGirder(p.inputs);
      p.reactions.forEach(([dc, dw, truck, lane], k) => {
        const x = r.reactions[k];
        const where = `${p.name}, ${k === 0 ? "abutment" : "pier"}`;
        const add = (what: string, published: number, computed: number) => {
          const tol = Math.max(0.01, 1.5 / published);
          out.push(row(where, `Reaction, ${what}`, published, computed, "kip", Math.abs(computed / published - 1) > 0.02 ? { note, tol } : { tol }));
        };
        add("DC", dc, x.dc);
        add("DW", dw, x.dw);
        add("design truck (with IM)", truck, x.truck);
        add("design lane", lane, x.lane);
      });
    }
    return out;
  },
};

export const steelCaltrans: Benchmark = {
  id: "steel-caltrans-bdp-6-2",
  group: "Girders",
  tool: "steel-girder-check",
  toolName: "Steel Girder Check",
  title: "Three-span continuous plate girder (110 + 165 + 125 ft)",
  source: "Caltrans Bridge Design Practice, Chapter 6.2, Steel Plate Girder (October 2022)",
  summary: "Five girders at 12 ft, 78 × 5/8 in web, a 9⅛ in deck. Compared without the California amendments (the permit truck and their Mn formula).",
  editions: ["The example follows the AASHTO 8th Edition with California amendments; those amendments are left out of the comparison."],
  rows: () => {
    const b = nonprismaticBeam([110, 165, 125], () => 1, 80, []).beam;
    const deck: DeckSection = { beff: 144, ts: 9.125, tGross: 9.125, haunch: 4.125 - 1, n: 8, fc: 3.6, fy: 60, bars: [] };
    const pos = seg(0, [18, 1], 78, 0.625, [18, 1.75]);
    const neg = seg(0, [18, 2], 78, 0.625, [18, 2]);
    const pm = plasticMoment(pos, deck, true);
    const a6 = appendixA6({ D: 78, tw: 0.625, bfc: 18, tfc: 2, bft: 18, tft: 2, Dc: 39, Dcp: 39, Mp: 15961 * 12, Myc: 14221 * 12, Myt: 14221 * 12, SxcElastic: 3413, Fyc: 50, Fyt: 50, Fyw: 50, Rh: 1, Lb: 330, Cb: 1.51, rolled: false });
    const r = designSteelGirder({
      ...STEEL_DEFAULTS,
      spans: [110, 165, 125],
      nGirders: 5,
      S: 12,
      overhang: 5,
      barrierWidth: 1.75,
      deckT: 9.125,
      sacrificial: 0,
      haunch: 4.125,
      n: 8,
      fcDeck: 3.6,
      girder: "interior",
      braces: [],
      appendixA6: false,
      redistribution: false,
      segments: [{ ...pos, length: 77 }, { ...neg, length: 82.5 }, { ...pos, length: 66 }, { ...neg, length: 87 }, { ...pos, length: 87.5 }],
    });
    const lane = "One lane of HL-93 with 33% dynamic load allowance.";
    return [
      row("Table 6.2.7-1", "DC1 moment (2.0 klf), span 1 at 44 ft", 1329, b.uniformAll(0, 44, 2).M, "kip·ft"),
      row("Table 6.2.7-1", "DC1 moment, bent 2", -3959, b.uniformAll(0, 110, 2).M, "kip·ft"),
      row("Table 6.2.7-1", "DC1 moment, span 2 at midspan", 2615, b.uniformAll(1, 82.5, 2).M, "kip·ft"),
      row("Table 6.2.7-1", "DC1 moment, bent 3", -4422, b.uniformAll(1, 165, 2).M, "kip·ft"),
      row("Table 6.2.7-2", "Live load, positive moment span 1", 2713, b.liveEnvelope(0, 44).Mpos, "kip·ft", { note: lane }),
      row("Table 6.2.7-2", "Live load, positive moment span 2", 3455, b.liveEnvelope(1, 82.5).Mpos, "kip·ft", { note: lane }),
      row("Table 6.2.7-2", "Live load, negative moment bent 2", -3426, b.liveEnvelope(0, 110).Mneg, "kip·ft", { note: lane }),
      row("Table 6.2.7-2", "Live load, negative moment bent 3", -3563, b.liveEnvelope(1, 165).Mneg, "kip·ft", { note: lane }),
      row("Table 6.2.7-2", "Live load, shear at the abutment", 116.2, b.liveEnvelope(0, 0).V, "kip", { note: "The example loads the lane on span 1 only (116.6 kip by that rule); AASHTO 3.6.1.3.1 puts it on every part of the influence line that adds, here span 3's too, which the tool does.", tol: 0.025 }),
      row("Table 6.2.7-6", "Distribution factor, moment, span 1", 0.9, r.df.spans[0].interior.moment, ""),
      row("Table 6.2.7-6", "Distribution factor, moment, span 2", 0.805, r.df.spans[1].interior.moment, ""),
      row("Table 6.2.7-6", "Distribution factor, shear, span 2", 1.082, r.df.spans[1].interior.shear, ""),
      row("Span 2", "Composite plastic moment Mp", 21203, pm.Mp / 12, "kip·ft"),
      row("Span 2", "Plastic neutral axis depth Dp", 12.75, pm.Dp, "in"),
      row("Appendix A6, bent 3", "Web plastification factor Rpc", 1.033, a6.Rpc, ""),
      row("Appendix A6, bent 3", "Lateral-torsional buckling resistance Mnc", 14690, a6.Mnc / 12, "kip·ft"),
    ];
  },
};

export const steelNhi041: Benchmark = {
  id: "steel-nhi-04-041",
  group: "Girders",
  tool: "steel-girder-check",
  toolName: "Steel Girder Check",
  title: "Two-span continuous plate girder (120 + 120 ft)",
  source: "FHWA NHI-04-041, LRFD Design Example for Steel Girder Superstructure Bridge (2003), Design Steps 3 and 5",
  summary: "A 54 × ½ in web with flanges stepped at 84 and 96 ft, an 8 in slab 103 in wide, n = 8.",
  editions: [
    "Shear buckling ratio C: the example (2nd Edition) uses 1.52 in Eq. 6.10.9.3.2-6; the 10th Edition uses 1.57.",
    "Bearing stiffeners: the 10th Edition's bearing resistance is 1.4 Apn Fys; the example's is Apn Fys.",
    "The example's dead load moments (Table 3-7) come from an analysis whose stiffness it doesn't give, so they are not compared.",
  ],
  rows: () => {
    const deck: DeckSection = { beff: 103, ts: 8, tGross: 8.5, haunch: 3.5 - 0.625, n: 8, fc: 4, fy: 60, bars: [] };
    const p = seg(0, [14, 0.625], 54, 0.5, [14, 0.875]);
    const q = seg(0, [14, 2.5], 54, 0.5, [14, 2.75]);
    const dq = { ...deck, haunch: 3.5 - 2.5 };
    const pm = plasticMoment(p, deck, true);
    const st = bearingStiffener({ bt: 5.5, tp: 0.6875, Fys: 50, clip: 1, pairsEnd: 1, pairsPier: 1, gap: 0 }, 1, 54, 0.5);
    return [
      row("Table 3-4", "Positive section I, steel alone", 22114.8, sectionProps(p, "steel", null).I, "in⁴"),
      row("Table 3-4", "Positive section I, long-term composite (3n)", 48998.7, sectionProps(p, "3n", deck).I, "in⁴"),
      row("Table 3-4", "Positive section I, short-term composite (n)", 66340.3, sectionProps(p, "n", deck).I, "in⁴"),
      row("Table 3-5", "Pier section I, steel alone", 65426.6, sectionProps(q, "steel", null).I, "in⁴"),
      row("Table 3-5", "Pier section I, 3n", 97918.3, sectionProps(q, "3n", dq).I, "in⁴"),
      row("Table 3-5", "Pier section I, n", 130196.1, sectionProps(q, "n", dq).I, "in⁴"),
      row("Step 3.8", "Positive section plastic moment Mp", 7419, pm.Mp / 12, "kip·ft"),
      row("Step 3.8", "Plastic neutral axis depth in the slab", 6.85, pm.Dp, "in"),
      row("Step 3.11", "Shear buckling ratio C, pier web (D/tw 108)", 0.378, shearC(54, 0.5, 50, 5), "", { note: "The 10th Edition's 1.57 in place of the example's 1.52: 0.390.", tol: 0.04 }),
      row("Step 5.2", "Bearing stiffener moment of inertia Is", 87.22, st.Is, "in⁴"),
      row("Step 5.2", "Bearing stiffener radius of gyration", 2.69, st.r, "in"),
      row("Step 5.2", "Bearing stiffener axial resistance Pn", 593.3, st.Pn, "kip"),
      row("Step 5.2", "Bearing stiffener bearing resistance", 309.4, st.Rr, "kip", { note: "The 10th Edition's 1.4 Apn Fys (6.10.11.2.3): 433 kip.", tol: 0.41 }),
    ];
  },
};
