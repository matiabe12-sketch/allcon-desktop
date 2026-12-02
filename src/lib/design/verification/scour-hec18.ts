import { abutmentScour, contractionScour, pierScour, SCOUR_DEFAULTS, type ScourAbutment, type ScourPier } from "../scour/scour";
import { row, type Benchmark } from "./types";

// Bridge scour against HEC-18's worked examples and a CDOT bridge (as src/lib/design/scour/scour.test.ts).

const pier = (o: Partial<ScourPier>): ScourPier => ({ ...SCOUR_DEFAULTS.piers[0], debris: { on: false, shape: "rectangular", W: 0, H: 0 }, wide: false, ...o });
const ab = (o: Partial<ScourAbutment>): ScourAbutment => ({ ...SCOUR_DEFAULTS.abutments[0], ...o });
const printed = "HEC-18 prints its results to 0.1 ft; the difference is rounding.";

export const scourHec18: Benchmark = {
  id: "scour-hec18-examples",
  group: "Hydraulics",
  tool: "bridge-scour",
  toolName: "Bridge Scour",
  title: "HEC-18 worked examples: contraction, pier and abutment scour",
  source: "FHWA HEC-18, Evaluating Scour at Bridges, 5th Edition (FHWA-HIF-12-003, 2012), Chapters 6 to 8",
  summary: "Pressure-flow contraction scour (Examples 1 and 3), the CSU pier equation with skew and debris (Examples 1, 2 and 7), and NCHRP 24-20 abutment scour (Examples 3 and 4).",
  rows: () => {
    const base = { mode: "auto" as const, Q1: 2000, W1: 40, y1: 10, S1: 0.01, Q2: 2800, W2: 40, y0: 10, armor: false };
    const c1 = contractionScour({ ...base, mode: "clear" }, { on: true, hu: 10, hb: 8, T: 3, Qb: 2800 }, 15);
    const c3 = contractionScour({ ...base, mode: "live", Q2: 2200, y1: 12 }, { on: true, hu: 12, hb: 8, T: 3, Qb: 2200 }, 1.0);
    const p = pier({ shape: "round", a: 4, L: 59, bed: "plane" });
    const p1 = pierScour(p, { y1: 10.2, V1: 11.02, angle: 0 }, 7.3);
    const p2 = pierScour(p, { y1: 10.2, V1: 11.02, angle: 20 }, 7.3);
    const flow7 = { y1: 11.5, V1: 9, angle: 0 };
    const p7 = pier({ shape: "round", a: 2.5, L: 2.5, bed: "plane" });
    const p7t = pierScour({ ...p7, debris: { on: true, shape: "triangular", W: 20, H: 4 } }, flow7, 1);
    const a3 = abutmentScour(ab({ type: "wingwall", LBf: 0.85 }), { q1: 57, q2: 57 * 1.4, y1: 10, y0: 10 }, { D50: 1, tauc: 0, nFloodplain: 0.025 });
    const a4 = abutmentScour(ab({ type: "spill-through", LBf: 0.6 }), { q1: 5.7, q2: 10.1, y1: 3.5, y0: 3.5 }, { D50: 0.3048, tauc: 0, nFloodplain: 0.025 });
    return [
      row("Ch. 6, Example 1", "Clear-water contraction depth y2", 10.5, c1.yClear, "ft", { tol: 0.01 }),
      row("Ch. 6, Example 1", "Pressure flow: flow separation thickness t", 2.77, c1.pressure!.t, "ft"),
      row("Ch. 6, Example 1", "Pressure flow scour ys", 5.27, c1.pressure!.ys, "ft"),
      row("Ch. 6, Example 3", "Overtopping: separation thickness t", 3.05, c3.pressure!.t, "ft"),
      row("Ch. 6, Example 3", "Overtopping: scour ys", 8.05, c3.pressure!.ys, "ft"),
      row("Ch. 7, Example 1", "Froude number", 0.61, p1.Fr, "", { tol: 0.01 }),
      row("Ch. 7, Example 1", "Pier scour, round nose, no skew", 9.9, p1.ys, "ft", { note: printed, tol: 0.01 }),
      row("Ch. 7, Example 2", "Skew factor K2 at 20°", 2.86, p2.K2, ""),
      row("Ch. 7, Example 2", "Pier scour at 20°", 28.3, p2.ys, "ft", { tol: 0.02 }),
      row("Ch. 7, Example 7", "Debris: effective width a*d (triangular)", 3.78, p7t.ad ?? NaN, "ft"),
      row("Ch. 7, Example 7", "Debris: pier scour", 8.9, p7t.ys, "ft", { note: printed, tol: 0.01 }),
      row("Ch. 8, Example 3", "Wingwall abutment, condition (a): yc", 13.3, a3.yc, "ft", { tol: 0.01 }),
      row("Ch. 8, Example 3", "Wingwall abutment scour ys", 12.6, a3.ys, "ft", { note: "The amplification factor α is read from HEC-18's Figure 8.9; the tool's digitized curve and the example's reading differ slightly.", tol: 0.04 }),
      row("Ch. 8, Example 4", "Spill-through abutment, condition (b): yc", 6.6, a4.yc, "ft", { tol: 0.01 }),
      row("Ch. 8, Example 4", "Spill-through abutment scour ys", 10.4, a4.ys, "ft", { note: "α read from HEC-18's Figure 8.12, as above.", tol: 0.04 }),
    ];
  },
};

export const scourFloydHill: Benchmark = {
  id: "scour-floyd-hill",
  group: "Hydraulics",
  tool: "bridge-scour",
  toolName: "Bridge Scour",
  title: "I-70 Floyd Hill West, Clear Creek: pier and abutment scour",
  source: "CDOT, I-70 Floyd Hill West Section, Bridge Hydraulics Report, Appendix G (2023), worked in FHWA's Hydraulic Toolbox 5.2",
  summary: "A 4.5 ft round caisson at 56° to the flow, clear-water, for the 200- and 500-year floods; a spill-through abutment by NCHRP 24-20 in condition (a), D50 0.4 mm.",
  rows: () => {
    const caisson = pier({ shape: "round", a: 4.5, L: 4.5, bed: "clear" });
    const p200 = pierScour(caisson, { y1: 6.68, V1: 14.59, angle: 56 }, 0.4);
    const p500 = pierScour(caisson, { y1: 7.1, V1: 15.53, angle: 56 }, 0.4);
    const a = abutmentScour({ ...SCOUR_DEFAULTS.abutments[0], type: "spill-through", LBf: 228.19 / 75.8 }, { q1: 96.41, q2: 99.95, y1: 6.66, y0: 6.83 }, { D50: 0.4, tauc: 0, nFloodplain: 0.035 });
    return [
      row("200-year", "Pier: Froude number", 0.99, p200.Fr, ""),
      row("200-year", "Pier: skew factor K2", 1.24, p200.K2, ""),
      row("200-year", "Pier scour", 14.04, p200.ys, "ft"),
      row("500-year", "Pier: Froude number", 1.03, p500.Fr, ""),
      row("500-year", "Pier scour", 14.54, p500.ys, "ft"),
      row("200-year", "Abutment: yc", 6.87, a.yc, "ft"),
      row("200-year", "Abutment: amplification factor α", 1.45, a.alpha, "", { note: "Read at the steep end of HEC-18's Figure 8.11, where a small change in q2/q1 moves α a lot.", tol: 0.025 }),
      row("200-year", "Abutment scour", 3.11, a.ys, "ft", { note: "Follows α (above); within 0.15 ft.", tol: 0.05 }),
    ];
  },
};
