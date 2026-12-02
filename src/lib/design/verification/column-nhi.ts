import { COLUMN_DEFAULTS, designColumn, type ColumnInputs } from "../piers/column";
import { columnSection } from "../piers/column-section";
import { row, type Benchmark } from "./types";

/** FHWA NHI-04-041 Design Step 8.9: the hammerhead pier's column (as src/lib/design/piers/column-nhi.test.ts). */
export const NHI_COLUMN: ColumnInputs = {
  ...COLUMN_DEFAULTS,
  shape: "rectangular",
  T: 186,
  W: 54,
  cover: 2.5,
  bar: 10,
  bars: 76,
  barsT: 31,
  barsL: 9,
  transverse: "ties",
  tieBar: 4,
  tieSpacing: 12,
  legsT: 2,
  legsL: 2,
  fc: 4,
  fy: 60,
  height: 26, // the example's unbraced length, to the bearings on the cap
  ground: 2,
  base: "footing",
  K: { T: 2.1, L: 2.1 },
  wc: 0.15,
  loads: "entered",
  link: null,
  cases: [],
};

export const columnNhi: Benchmark = {
  id: "column-nhi-04-041",
  group: "Piers",
  tool: "pier-column",
  toolName: "Pier Column",
  title: "Hammerhead pier column",
  source: "FHWA NHI-04-041, LRFD Design Example for Steel Girder Superstructure Bridge (2003), Design Step 8.9",
  summary: "A 15'-6\" × 4'-6\" column with 76 #10 bars and #4 ties at 12 in, f'c 4 ksi, K 2.1 and an unbraced length of 26 ft; Strength I at the base 2,435 kip with 9,061 and 1,928 kip·ft.",
  editions: [
    "Ec: 3,640 ksi in the example (33,000 wc^1.5 √f'c); the 10th Edition's 5.4.2.4 gives 3,987 ksi, so Pe is 9.5% higher for the same EI expression.",
    "Biaxial flexure: the example uses the linear Eq. 5.7.4.5-3 at zero axial load; the tool checks by strain compatibility at the factored axial load. Not compared.",
  ],
  rows: () => {
    const sec = columnSection({ shape: "rectangular", T: 186, W: 54, cover: 2.5, bar: 10, bars: 76, barsT: 31, barsL: 9, barsEnd: 0, tieBar: 4, transverse: "ties", fc: 4, fy: 60 });
    const w = 1.25 * 0.15 * (10044 / 144) * 26; // the weight the tool adds at 1.25, taken off the example's axial load
    const r = designColumn({ ...NHI_COLUMN, cases: [{ name: "Strength I", P: 2435 - w, MT: 9061, ML: 1928, HT: 0, HL: 0 }] });
    const [, l] = r.slender;
    const Pe = (Math.PI ** 2 * l.EI0) / (2.1 * 312) ** 2;
    const dL = r.delta.find((x) => x.name === "Strength I")!.L;
    const rho = r.checks.find((c) => c.id === "rho-max")!.demand;
    return [
      row("p. 8-52", "Gross area Ag", 10044, sec.Ag, "in²"),
      row("p. 8-52", "Bar area As", 96.52, sec.Ast, "in²"),
      row("p. 8-53", "Ig, bending along the bridge", 2440692, sec.IgL, "in⁴"),
      row("p. 8-53", "Ig, bending across the bridge", 28956852, sec.IgT, "in⁴"),
      row("p. 8-52", "Reinforcement ratio", 0.0096, rho, ""),
      row("p. 8-56", "φMn along the bridge, zero axial load", 10440, sec.resistance(0, 0, 1)!.phiMn / 12, "kip·ft", { tol: 0.005 }),
      row("p. 8-56", "φMn across the bridge, zero axial load", 36113, sec.resistance(0, 1, 0)!.phiMn / 12, "kip·ft", {
        note: "The example's value comes from commercial column software; the tool's strain-compatibility result is 2.3% lower.",
        tol: 0.025,
      }),
      row("p. 8-54", "Slenderness Kℓu/r along the bridge", 42.03, l.ratio, "", {
        note: "The tool takes r = 0.30 × the dimension, as 5.6.4.3 allows for rectangular members; the example takes √(I/A) = 0.289 ×.",
        tol: 0.04,
      }),
      row("p. 8-55", "Euler buckling load Pe", 81701, Pe, "kip", { note: "The 10th Edition's Ec, 9.5% above the example's (see the edition notes).", tol: 0.1 }),
      row("p. 8-55", "Moment magnifier δs along the bridge", 1.04, dL, "", { tol: 0.005 }),
      row("p. 8-55", "Magnified moment along the bridge", 2008, 1928 * dL, "kip·ft", { tol: 0.005 }),
    ];
  },
};
