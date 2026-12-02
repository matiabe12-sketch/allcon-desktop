import { emptyModel, type Dof6, type Model } from "@/lib/bridge/model";
import { analyze } from "@/lib/bridge/solver";
import { Frame } from "../frame";
import { row, type Benchmark, type BenchmarkRow } from "./types";

// The analysis engines against closed-form solutions (kip, ft). These are exact in theory, so any difference is
// round-off.

const E = 4000 * 144; // ksf
const G = E / 2.4;
const FIX: Dof6<boolean> = [true, true, true, true, true, true];
const PIN: Dof6<boolean> = [true, true, true, true, false, false];
const ROLLER: Dof6<boolean> = [false, true, true, false, false, false];
const TEXT = "Timoshenko & Gere / standard beam tables";

/** A straight beam along X, n elements. */
function beam(L: number, n: number, sec: Partial<Model["sections"][0]> = {}): Model {
  const m = emptyModel();
  m.materials.push({ id: 1, name: "C", E, G, density: 0.15, alpha: 6e-6 });
  m.sections.push({ id: 1, name: "S", A: 4, Asy: 0, Asz: 0, J: 1.2, Iy: 2, Iz: 0.5, ...sec });
  for (let k = 0; k <= n; k++) m.nodes.push({ id: k + 1, x: (L * k) / n, y: 0, z: 0 });
  for (let k = 0; k < n; k++) m.elements.push({ id: k + 1, type: "beam", mat: 1, sec: 1, n1: k + 1, n2: k + 2 });
  m.loadCases.push({ name: "LC", type: "USER" });
  return m;
}
const uniform = (m: Model, w: number) => m.elements.forEach((e) => m.loads.push({ case: "LC", kind: "uniform", element: e.id, dir: "GZ", w }));

export const analysis3d: Benchmark = {
  id: "analysis-frame-3d",
  group: "Analysis engines",
  tool: null,
  toolName: "Bridge model: 3D frame analysis",
  title: "3D frame solver against closed-form solutions",
  source: "Closed-form beam solutions (Timoshenko & Gere, Mechanics of Materials; AISC Manual beam diagrams)",
  summary: "Beam elements with shear deformation, releases, supports and springs, solved by the direct stiffness method. Beams of 100 ft (EI as entered), uniform loads, point loads, torsion and shear deformation.",
  rows: () => {
    const out: BenchmarkRow[] = [];
    const w = 2;
    const L = 100;
    const EI = E * 2;
    {
      const m = beam(L, 10);
      m.supports.push({ node: 1, fixed: PIN }, { node: 11, fixed: ROLLER });
      uniform(m, -w);
      const a = analyze(m);
      out.push(row("Simple span, uniform", "Midspan moment wL²/8", (w * L * L) / 8, a.forcesAt(0, 4, 1).My, "kip·ft"));
      out.push(row("Simple span, uniform", "Midspan deflection 5wL⁴/384EI", (5 * w * L ** 4) / (384 * EI), -a.cases[0].displacements[5][2], "ft"));
      out.push(row("Simple span, uniform", "Reaction wL/2", (w * L) / 2, a.cases[0].reactions[0].R[2], "kip"));
    }
    {
      const P = 10;
      const m = beam(L, 4);
      m.supports.push({ node: 1, fixed: FIX });
      m.loads.push({ case: "LC", kind: "nodal", node: 5, F: [0, 0, -P, 0, 0, 0] });
      const a = analyze(m);
      out.push(row("Cantilever, tip load", "Tip deflection PL³/3EI", (P * L ** 3) / (3 * EI), -a.cases[0].displacements[4][2], "ft"));
      out.push(row("Cantilever, tip load", "Tip rotation PL²/2EI", (P * L ** 2) / (2 * EI), Math.abs(a.cases[0].displacements[4][4]), "rad"));
      out.push(row("Cantilever, tip load", "Fixed-end moment PL", P * L, Math.abs(a.forcesAt(0, 0, 0).My), "kip·ft"));
    }
    {
      const m = beam(L, 10);
      m.supports.push({ node: 1, fixed: FIX }, { node: 11, fixed: FIX });
      uniform(m, -w);
      const a = analyze(m);
      out.push(row("Fixed–fixed, uniform", "End moment wL²/12", (w * L * L) / 12, -a.forcesAt(0, 0, 0).My, "kip·ft"));
      out.push(row("Fixed–fixed, uniform", "Midspan moment wL²/24", (w * L * L) / 24, a.forcesAt(0, 4, 1).My, "kip·ft"));
      out.push(row("Fixed–fixed, uniform", "Midspan deflection wL⁴/384EI", (w * L ** 4) / (384 * EI), -a.cases[0].displacements[5][2], "ft"));
    }
    {
      const m = beam(L, 10);
      m.supports.push({ node: 1, fixed: FIX }, { node: 11, fixed: ROLLER });
      uniform(m, -w);
      const a = analyze(m);
      out.push(row("Propped cantilever, uniform", "Fixed-end moment wL²/8", (w * L * L) / 8, -a.forcesAt(0, 0, 0).My, "kip·ft"));
      out.push(row("Propped cantilever, uniform", "Prop reaction 3wL/8", (3 * w * L) / 8, a.cases[0].reactions[1].R[2], "kip"));
    }
    {
      const m = beam(2 * L, 20);
      m.supports.push({ node: 1, fixed: PIN }, { node: 11, fixed: ROLLER }, { node: 21, fixed: ROLLER });
      uniform(m, -w);
      const a = analyze(m);
      out.push(row("Two equal spans, uniform", "Interior reaction 5wL/4", (5 * w * L) / 4, a.cases[0].reactions[1].R[2], "kip"));
      out.push(row("Two equal spans, uniform", "Moment over the pier wL²/8", (w * L * L) / 8, -a.forcesAt(0, 9, 1).My, "kip·ft"));
    }
    {
      const T = 5;
      const m = beam(L, 4);
      m.supports.push({ node: 1, fixed: FIX });
      m.loads.push({ case: "LC", kind: "nodal", node: 5, F: [0, 0, 0, T, 0, 0] });
      const a = analyze(m);
      out.push(row("Cantilever, end torque", "Twist TL/GJ", (T * L) / (G * 1.2), a.cases[0].displacements[4][3], "rad"));
    }
    {
      const P = 10;
      const Ls = 10;
      const As = 2;
      const m = beam(Ls, 4, { Asz: As });
      m.supports.push({ node: 1, fixed: FIX });
      m.loads.push({ case: "LC", kind: "nodal", node: 5, F: [0, 0, -P, 0, 0, 0] });
      const a = analyze(m);
      out.push(row("Short cantilever, shear deformation", "Tip deflection PL³/3EI + PL/GAs", (P * Ls ** 3) / (3 * EI) + (P * Ls) / (G * As), -a.cases[0].displacements[4][2], "ft"));
    }
    return out.map((r) => ({ ...r, tol: 1e-6, note: r.note ?? undefined }));
  },
};

export const analysis2d: Benchmark = {
  id: "analysis-frame-2d",
  group: "Analysis engines",
  tool: null,
  toolName: "Plane frame (bents, culverts, walls)",
  title: "2D frame solver against closed-form solutions",
  source: TEXT,
  summary: "The plane-frame solver behind the bent, culvert and wall tools: a 10 ft beam in four elements and a portal frame. It works with relative stiffnesses, so forces are compared.",
  rows: () => {
    const nodes = [0, 2.5, 5, 7.5, 10].map((x) => ({ x, y: 0 }));
    const els = [0, 1, 2, 3].map((k) => ({ i: k, j: k + 1, A: 1, I: 1 }));
    const udl = { dist: els.map((_, k) => ({ el: k, dir: "y" as const, s0: 0, s1: 2.5, q0: -1, q1: -1 })) };
    const ff = new Frame(nodes, els, [{ node: 0, ux: true, uy: true, rz: true }, { node: 4, ux: true, uy: true, rz: true }]).solve(udl);
    const ss = new Frame(nodes, els, [{ node: 0, ux: true, uy: true }, { node: 4, uy: true }]).solve(udl);
    // A triangular load 0 → 2 kip/ft from x = 1 to 6 ft on the simple span: 5 kip at x = 13/3.
    const tri = new Frame(nodes, els, [{ node: 0, ux: true, uy: true }, { node: 4, uy: true }]).solve({ dist: [0, 1, 2].map((k) => ({ el: k, dir: "y" as const, s0: 1 - 2.5 * k, s1: 6 - 2.5 * k, q0: 0, q1: -2 })) });
    const RA = (5 * (10 - 13 / 3)) / 10;
    // A fixed-base portal, columns 10 ft and beam 20 ft of equal EI, a lateral load H at the beam: by slope deflection
    // the base moments are H h (3k + 1) / (2 (6k + 1)), k = (I/L)beam / (I/h)column = 0.5: H h × 5/16. (H h / 4 for a
    // rigid beam, H h / 2 for a pinned one.)
    const H = 10;
    const portal = new Frame(
      [{ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 20, y: 10 }, { x: 20, y: 0 }],
      [{ i: 0, j: 1, A: 1e6, I: 1 }, { i: 1, j: 2, A: 1e6, I: 1 }, { i: 3, j: 2, A: 1e6, I: 1 }],
      [{ node: 0, ux: true, uy: true, rz: true }, { node: 3, ux: true, uy: true, rz: true }],
    ).solve({ nodal: [{ node: 1, fx: H }] });
    return [
      row("Fixed–fixed, uniform", "End moment wL²/12", -100 / 12, ff[0].Mi, "kip·ft", { tol: 1e-6 }),
      row("Fixed–fixed, uniform", "Midspan moment wL²/24", 100 / 24, ff[1].Mj, "kip·ft", { tol: 1e-6 }),
      row("Simple span, uniform", "Midspan moment wL²/8", 100 / 8, ss[1].Mj, "kip·ft", { tol: 1e-6 }),
      row("Simple span, partial triangular load", "Moment at midspan, by statics", RA * 5 - 3.2 * (5 - (1 + 8 / 3)), tri[1].Mj, "kip·ft", { tol: 1e-6 }),
      row("Fixed-base portal, lateral load", "Base moment H h (3k + 1) / (2(6k + 1)), k = 0.5", (H * 10 * 2.5) / 8, Math.abs(portal[0].Mi), "kip·ft", { note: "Axial deformation is suppressed (large A), as the closed form assumes.", tol: 1e-4 }),
    ];
  },
};
