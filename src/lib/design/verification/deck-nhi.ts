import { DECK_DEFAULTS, designDeck, type DeckInputs } from "../decks/deck";
import { row, type Benchmark } from "./types";

/** FHWA NHI-04-041's deck (the same as src/lib/design/decks/deck-nhi.test.ts). The 0.5 in integral wearing surface
 * is in t (its weight) and in the top cover (2.5 in); the example leaves it out of the bottom bars' depth, so it is
 * added to the bottom cover. */
export const NHI_DECK: DeckInputs = {
  ...DECK_DEFAULTS,
  nGirders: 5,
  S: 9.75,
  overhang: 3.9375,
  t: 8.5,
  tEdge: 9,
  tFlange: 9,
  flange: 12, // bf = 1.0 ft (the example's assumption)
  dSection: 3, // bf / 4 from the web (4.6.2.1.6, steel girders)
  barrierWidth: 17.25,
  barrierWeight: 0.53,
  barrierCg: 6.16,
  wearing: 2.5,
  gammaWS: 0.14,
  utilities: 0,
  fc: 4,
  fy: 60,
  gammaC: 0.15,
  coverTop: 2.5,
  coverBot: 1.5,
  exposure: 1,
  topBars: { bar: 5, spacing: 6 },
  botBars: { bar: 5, spacing: 8 },
  topLong: { bar: 4, spacing: 10 },
  botLong: { bar: 5, spacing: 10 },
  overhangBars: { bar: 5, spacing: 6 }, // one more #5 bundled with each top bar
  Mc: 28.21, // Mco, the parapet's moment at its base
  T: 5.92, // Rw / (Lc + 2H) = 117.40 / (12.84 + 2 × 3.5)
  Fv: 18,
  Lv: 18,
  la: 0.5,
  rail: { type: "custom", testLevel: "TL-4", steel: "A1035" },
};

export const deckNhi: Benchmark = {
  id: "deck-nhi-04-041",
  group: "Decks",
  tool: "deck-slab",
  toolName: "Deck Slab",
  title: "Concrete deck on five steel girders",
  source: "FHWA NHI-04-041, LRFD Design Example for Steel Girder Superstructure Bridge (2003), Design Step 2",
  summary: "An 8.5 in deck (0.5 in integral wearing surface) on five girders at 9'-9\", 3'-11¼\" overhangs 9 in thick, 0.53 klf parapets, f'c 4 ksi; #5 @ 8 in bottom and #5 @ 6 in top bars.",
  editions: [
    "Crack control: the example uses the Z factor; the 10th Edition the spacing limit of 5.6.7. Only the bars' service stress is comparable, and it is not compared here.",
    "Ec: the example takes 3,640 ksi (n = 8); the 10th's Eq. 5.4.2.4-1 gives 4,266 ksi.",
    "Overhang Case 3: the tool takes 3.6.1.3.4's 1.0 klf line load 1 ft from the barrier where the overhang is short; the example puts a wheel over a 45 + 10X strip. Only dead loads are compared.",
  ],
  rows: () => {
    const r = designDeck(NHI_DECK);
    const g = r.geometry.girders;
    const S = NHI_DECK.S;
    const at = (bay: number, f: number) => g[bay] + 0.25 + f * (S - 0.5); // the example's 0.0 points: bf/4 into each bay
    const parapet = designDeck({ ...NHI_DECK, gammaC: 1e-9 }).moments.DC;
    const slab = designDeck({ ...NHI_DECK, barrierWeight: 0, wearing: 0 }).moments.DC;
    const neg = r.live(g[3] + 0.25, -1);
    const statics = "The tool's parapet moments follow the statics; the example's Table 2-1 comes from a model whose parapet moments are 5–9% lower (its own hand calculations at the overhang agree with the tool).";
    return [
      row("AASHTO Table 4.6.2.1.3-1", "Positive moment strip width", 90.35, r.geometry.stripPos * 12, "in"),
      row("AASHTO Table 4.6.2.1.3-1", "Negative moment strip width", 77.25, r.geometry.stripNeg * 12, "in"),
      row("Table 2-1", "Slab moment, bay 1 at 0.0", -0.74, slab(at(0, 0)), "kip·ft/ft", { tol: 0.02 }),
      row("Table 2-1", "Slab moment, bay 1 at 0.4", 0.36, slab(at(0, 0.4)), "kip·ft/ft", { tol: 0.03 }),
      row("Table 2-1", "Parapet moment, bay 1 at 0.0", -1.66, parapet(at(0, 0)), "kip·ft/ft", { note: statics, tol: 0.06 }),
      row("Table 2-1", "Parapet moment, bay 1 at 0.4", -0.82, parapet(at(0, 0.4)), "kip·ft/ft", { note: statics, tol: 0.08 }),
      row("Table 2-2", "Live load moment, positive (with IM)", 6.49, r.pos.MLL, "kip·ft/ft", { note: "The tool's 37.67 kip·ft per strip (one truck, m = 1.2) matches an independent continuous-beam solution on the girder centerlines to 0.01%. The example's 36.76 comes from a finite element model it doesn't describe; neither a different section, a spread tire load nor supports at the flange reproduce it. AASHTO Table A4-1 gives 6.74 for this deck, above both.", tol: 0.03 }),
      row("Table 2-2", "Live load moment, negative at girder 4 (with IM)", -6.07, neg, "kip·ft/ft"),
      row("Step 2.8", "Bottom bars: depth de", 6.69, r.bottom.de, "in"),
      row("Step 2.8", "Bottom bars: stress block depth a", 0.68, r.bottom.a, "in"),
      row("Step 2.8", "Bottom bars: neutral axis c", 0.8, r.bottom.c, "in"),
      row("Step 2.10", "Top bars: depth de", 5.69, r.top.de, "in"),
      row("Step 2.10", "Top bars: neutral axis c", 1.07, r.top.c, "in"),
      row("Step 2.14", "Top bars: nominal moment Mn", 16.22, r.top.Mn, "kip·ft/ft"),
      row("Step 2.14", "Top bars: factored resistance Mr", 14.6, r.top.MR, "kip·ft/ft"),
      row("Case 1A", "Overhang Case 1A: factored moment at the parapet face", 28.97, r.overhang.case1.Mu, "kip·ft/ft"),
      row("Case 1A", "Overhang Case 1A: resistance with the axial tension", 32.05, r.overhang.case1.MR, "kip·ft/ft", {
        note: "The example takes C = As fy − T about the bars; the tool reduces As by T / (2 fy), which comes out 1.3% lower.",
        tol: 0.015,
      }),
      row("Step 2.16", "Distribution steel, % of the main steel", 0.67, r.long.pct, ""),
      row("Step 2.16", "Distribution steel required", 0.31, r.long.distRequired, "in²/ft"),
    ];
  },
};
