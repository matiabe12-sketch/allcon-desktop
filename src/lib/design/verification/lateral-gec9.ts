import { analyzeLateral } from "../foundations/lateral";
import { toLayers, type SoilLayer } from "../foundations/piles";
import { row, type Benchmark } from "./types";

const layer = (name: string, thickness: number, kind: SoilLayer["kind"], gamma: number, k: number, su = 0, e50 = 0): SoilLayer => ({ name, thickness, kind, gamma, phi: 30, k, su, e50, qu: 0, Em: 0, rqd: 0 });

export const lateralGec9: Benchmark = {
  id: "lateral-gec9-b1",
  group: "Foundations",
  tool: "drilled-shaft",
  toolName: "Drilled Shaft (p–y analysis)",
  title: "Single shaft under lateral load, free head",
  source: "FHWA GEC 9, Design and Analysis of Laterally Loaded Deep Foundations (FHWA-HIF-18-031, 2018), Example B.1",
  summary: "A 54 in shaft, 45 ft long with its top 1.5 ft above ground, in sand over soft clay over sand (Reese sand, Matlock soft clay); uncracked, Ec Ig.",
  rows: () => {
    const EI = 57 * Math.sqrt(4000) * ((Math.PI * 54 ** 4) / 64);
    const layers = [
      { thickness: 1.5, model: { kind: "none" as const } },
      ...toLayers([layer("1", 13.5, "sand", 115, 90), layer("2", 15, "sand", 52.6, 60), layer("3", 10, "soft-clay", 47.6, 0, 300, 0.02), layer("4", 10, "sand", 57.6, 80)]),
    ];
    const strength = analyzeLateral({ length: 45, D: 54, EI, Q: 12, head: { kind: "free", H: 14, M: 672 }, layers });
    const service = analyzeLateral({ length: 45, D: 54, EI, Q: 9, head: { kind: "free", H: 3, M: 144 }, layers });
    const pyNote = "Both are numerical p–y solutions of the same soil profile; small differences in the p–y curves and the discretization remain.";
    return [
      row("Strength", "Largest moment in the shaft", 727, strength.Mmax, "kip·ft", { note: pyNote, tol: 0.03 }),
      row("Strength", "Largest shear in the shaft", 35.5, strength.Vmax, "kip", { note: `${pyNote} The shear, a derivative of the deflected shape, differs more than the moment.`, tol: 0.08 }),
      row("Service", "Deflection at the top", 0.03, service.y0, "in", { note: "The manual gives 0.03 in, to two places.", tol: 0.25 }),
    ];
  },
};
