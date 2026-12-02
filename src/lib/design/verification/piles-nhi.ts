import { axialResistance, flexuralResistance, HP_SECTIONS } from "../foundations/hpile";
import { designPiles, PILE_DEFAULTS, type PileInputs } from "../foundations/piles";
import { row, type Benchmark } from "./types";

/** FHWA NHI-04-041's pier footing on 20 HP 12x53 piles (as src/lib/design/foundations/piles-nhi.test.ts). */
export const NHI_PIER_FOOTING: PileInputs = {
  ...PILE_DEFAULTS,
  section: "HP12x53",
  Fy: 50,
  nB: 5,
  nL: 4,
  sB: 5,
  sL: 3,
  edge: 1.5,
  capT: 42,
  embed: 12,
  colShape: "rectangular",
  colB: 186,
  colL: 54,
  fc: 4,
  fy: 60,
  cover: 3,
  barsB: { bar: 9, spacing: 6 },
  barsL: { bar: 9, spacing: 6 },
  Df: 5.5,
  cases: [{ name: "Strength I", limit: "strength", P: 3583, MB: 5287, ML: 2921, HB: 0, HL: 0 }],
};

export const pilesNhi: Benchmark = {
  id: "piles-nhi-04-041",
  group: "Foundations",
  tool: "pile-foundation",
  toolName: "Pile Foundation",
  title: "Pier footing on HP 12x53 piles",
  source: "FHWA NHI-04-041, LRFD Design Example for Steel Girder Superstructure Bridge (2003), Design Steps 8.10, 8.11 and P",
  summary: "A 23 × 12 × 3.5 ft footing on 5 × 4 HP 12x53 piles (Fy 50 ksi) at 5 and 3 ft, under the hammerhead pier's Strength I forces (3,583 kip; 5,287 and 2,921 kip·ft).",
  editions: [
    "Flexure of an H-pile: the example takes Mn = Mp; the 10th Edition applies flange local buckling to rolled shapes too (6.12.2.2.1), and HP 12x53's flanges are noncompact.",
    "Axial: the example's Pn = Fy As; the 10th Edition reduces the slender flanges' effective width (6.9.4.2.2b).",
    "Punching shear: the same equation; the tool's dv is the bound max(0.9 de, 0.72 h), about 6% less than the example's.",
  ],
  rows: () => {
    const r = designPiles(NHI_PIER_FOOTING);
    const punch = r.checks.find((c) => c.id === "cap-punch-col")!;
    const s = HP_SECTIONS["HP12x53"];
    const ax = axialResistance(s, 50, 0);
    const fx = flexuralResistance(s, 50, "x");
    const fy = flexuralResistance(s, 50, "y");
    const R = r.capCases[0].R;
    return [
      row("p. 8-66", "Largest pile load on the rigid cap", 290.45, Math.max(...R), "kip"),
      row("Step 8.11", "Bars' effective depth, lower layer", 38.44, r.dB, "in"),
      row("Step 8.11", "Bars' effective depth, upper layer", 37.31, r.dL, "in"),
      row("p. 8-67", "Punching shear load (14 piles outside the perimeter)", 2509, punch.demand, "kip"),
      row("p. 8-65", "Punching shear resistance", 4082, punch.capacity, "kip", {
        note: "The tool's dv is max(0.9 de, 0.72 h) without de − a/2, about 6% less than the example's 36.40 in; conservative.",
        tol: 0.085,
      }),
      row("p. P-78", "Pile axial: Fy As", 775, ax.Po, "kip"),
      row("p. P-79", "Pile nominal axial resistance Pn", 775, ax.Pn, "kip", { note: "The 10th Edition's effective width for the slender flanges (6.9.4.2.2b): 769 kip.", tol: 0.01 }),
      row("Step P", "Plastic moment, strong axis", 308.3, fx.Mp / 12, "kip·ft"),
      row("Step P", "Nominal moment, strong axis", 308.3, fx.Mn / 12, "kip·ft", { note: "Flange local buckling by the 10th Edition (A6.3.2): 272.4 kip·ft. The example takes Mn = Mp.", tol: 0.12 }),
      row("Step P", "Plastic moment, weak axis", 134.2, fy.Mp / 12, "kip·ft"),
      row("Step P", "Nominal moment, weak axis", 134.2, fy.Mn / 12, "kip·ft", { note: "Flange local buckling by the 10th Edition's Eq. 6.12.2.2.1c-1: 111.6 kip·ft. The example takes Mn = Mp.", tol: 0.17 }),
    ];
  },
};
