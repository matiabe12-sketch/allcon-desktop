import { designGirder, GIRDER_DEFAULTS, type GirderInputs } from "../girders/prestressed";
import { row, type Benchmark, type BenchmarkRow } from "./types";

/** FHWA NHI-04-043's interior girder (as src/lib/design/girders/nhi-04-043.test.ts). */
export const NHI_043: GirderInputs = {
  ...GIRDER_DEFAULTS,
  shape: "aashto-vi",
  L: 109,
  extraSpans: [{ L: 109, strands: null, harped: null }],
  pierBearingOffset: 1,
  nGirders: 6,
  S: 9 + 8 / 12,
  overhang: 3.521,
  barrierWidth: 3.521 - (1 + 10 / 12),
  skew: 20,
  deckT: 8,
  sacrificial: 0.5,
  haunch: 4,
  fc: 6,
  fci: 4.8,
  fcDeck: 4,
  barrierWeight: 0.65,
  barriersOnExterior: false,
  fws: 30,
  diaphragms: 1,
  diaphragmWeight: 5.0625,
  restraintMoments: "none",
  criteria: "aashto",
  skewShearInterior: true,
  rigidMethod: true,
};

// Table 5.3-1 (kip·ft), span 1 from the abutment's bearing: [location, parapet, FWS, +HL-93 with the example's DF].
const TABLE: [number, number, number, number][] = [
  [22, 144, 193, 1509],
  [44, 183, 246, 2047],
  [66, 118, 159, 1794],
  [99, -176, -236, 297],
  [109, -311, -418, 15],
];

export const prestressedNhi043: Benchmark = {
  id: "prestressed-nhi-04-043",
  group: "Girders",
  tool: "lrfd-girder-check",
  toolName: "LRFD Bridge Design Check",
  title: "Two-span AASHTO Type VI girders made continuous",
  source: "FHWA NHI-04-043, Comprehensive Design Example for Prestressed Concrete (PSC) Girder Superstructure Bridge (2003), Design Step 5.3",
  url: "https://www.fhwa.dot.gov/bridge/Lrfd/pscus053.cfm",
  summary: "Six AASHTO Type VI girders at 9'-8\", two 110 ft spans made continuous for the loads after the deck (creep and shrinkage ignored, as the example does), 20° skew, 8 in deck; the interior girder of span 1.",
  editions: [
    "Distribution factor: the example's 0.796 leaves the 4 in haunch out of eg; the tool includes it (0.806). Live load is therefore compared per lane.",
    "Future wearing surface: the example puts the interior girder's own 9.667 ft on it (0.290 klf); the tool shares the roadway's equally (4.6.2.2.1). FWS moments are compared per klf.",
  ],
  rows: () => {
    const r = designGirder(NHI_043);
    const line = r.spans[0].interior;
    const st = line.stations;
    const interp = (x: number, f: (s: (typeof st)[number]) => number) => {
      let k = 0;
      while (k < st.length - 2 && st[k + 1].x < x) k++;
      const [a, b] = [st[k], st[k + 1]];
      const t = Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x)));
      return f(a) + (f(b) - f(a)) * t;
    };
    const df = line.df.moment;
    const out: BenchmarkRow[] = [
      row("Step 5.3", "Moment distribution factor, interior", 0.796, df, "", { note: "The tool includes the haunch in eg (see the edition notes).", tol: 0.015 }),
      row("Table 5.3-1", "Girder self-weight moment at midspan", 1678, interp(54.5, (s) => s.Mg), "kip·ft"),
      row("Table 5.3-1", "Slab, haunch and diaphragm moment at midspan", 1695 + 137, interp(54.5, (s) => s.Mdeck), "kip·ft"),
    ];
    for (const [x, P, W, LL] of TABLE) {
      const small = { note: "A small moment near the point of contraflexure: the difference is under 3 kip·ft.", tol: 3 / Math.abs(P) };
      const p = interp(x, (s) => s.Mdc2);
      out.push(row("Table 5.3-1", `Parapet moment at ${x} ft`, P, p, "kip·ft", Math.abs(p - P) > 0.02 * Math.abs(P) ? small : { tol: 0.02 }));
      const w = (interp(x, (s) => s.Mdw) * 0.29) / line.loads.wDW;
      out.push(row("Table 5.3-1", `Wearing surface moment at ${x} ft (per the example's 0.290 klf)`, W, w, "kip·ft", Math.abs(w - W) > 0.02 * Math.abs(W) ? { ...small, tol: 3 / Math.abs(W) } : { tol: 0.02 }));
      if (x <= 77) out.push(row("Table 5.3-1", `HL-93 positive moment per lane at ${x} ft`, LL / 0.796, interp(x, (s) => s.Mll) / df, "kip·ft", { tol: 0.02 }));
    }
    const pier = st.find((s) => s.pier && s.x > 1)!;
    out.push(row("Table 5.3-1", "HL-93 negative moment per lane at the pier", -2006 / 0.796, pier.negative!.Mll / df, "kip·ft", { tol: 0.015 }));
    return out;
  },
};
