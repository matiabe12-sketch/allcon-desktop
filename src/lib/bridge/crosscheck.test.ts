import { describe, expect, it } from "vitest";
import { Frame, type DistLoad, type FrameSupport } from "@/lib/design/frame";
import { emptyModel, type Dof6, type Model } from "./model";
import { analyze, localAxes } from "./solver";

// allcon's two frame solvers checked against each other on randomly generated plane frames: the 2D one
// (src/lib/design/frame.ts: Cholesky on a profile, its own element and load derivation) and the 3D one
// (./solver.ts: Timoshenko elements, skyline LDLᵀ after reverse Cuthill–McKee, releases by condensation).
// They share no code, so a mistake in either shows up as a disagreement. Every frame is built in the
// X–Z plane for the 3D solver (held out of plane) and in the x–y plane for the 2D one.
//
// Sign conventions, both: M positive with tension on the right going from the element's first node to its
// second (sagging for a beam drawn left to right); N compression + in the 2D solver, tension + in the 3D.
// Elements always run left to right or upward. Every force is compared with its sign (see the local-axis note
// below for columns that lean toward −X).

/** A small deterministic generator (mulberry32), so a failure can be reproduced from its seed. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Plane = {
  nodes: { x: number; y: number }[];
  elements: { i: number; j: number; A: number; I: number }[];
  supports: FrameSupport[];
  dist: DistLoad[];
  nodal: { node: number; fx: number; fy: number }[];
};

/** A random multi-bay, multi-storey frame: uneven bays and storeys, leaning columns, fixed or pinned bases,
 * random sections, gravity on every beam (full or partial, uniform or linear) and sway loads at the floors. */
function randomFrame(seed: number): Plane {
  const r = rng(seed);
  const between = (a: number, b: number) => a + (b - a) * r();
  const bays = 1 + Math.floor(r() * 3);
  const storeys = 1 + Math.floor(r() * 3);
  const xs = [0];
  for (let b = 0; b < bays; b++) xs.push(xs[b] + between(12, 40));
  const nodes: Plane["nodes"] = [];
  const id = (col: number, lev: number) => lev * (bays + 1) + col;
  let y = 0;
  for (let lev = 0; lev <= storeys; lev++) {
    const lean = lev === 0 ? 0 : between(-3, 3);
    for (let col = 0; col <= bays; col++) nodes.push({ x: xs[col] + lean * lev, y });
    y += between(10, 25);
  }
  const elements: Plane["elements"] = [];
  const sec = () => ({ A: between(2, 12), I: between(1, 40) });
  for (let lev = 0; lev < storeys; lev++) for (let col = 0; col <= bays; col++) elements.push({ i: id(col, lev), j: id(col, lev + 1), ...sec() }); // columns, upward
  const beams: number[] = [];
  for (let lev = 1; lev <= storeys; lev++)
    for (let col = 0; col < bays; col++) {
      beams.push(elements.length);
      elements.push({ i: id(col, lev), j: id(col + 1, lev), ...sec() }); // beams, left to right
    }
  const supports: FrameSupport[] = [];
  for (let col = 0; col <= bays; col++) supports.push(r() < 0.5 ? { node: id(col, 0), ux: true, uy: true, rz: true } : { node: id(col, 0), ux: true, uy: true });
  if (supports.every((s) => !s.rz)) supports[0].rz = true; // a frame on pins alone can still be stable, but keep one fixed base
  const dist: DistLoad[] = [];
  for (const k of beams) {
    const e = elements[k];
    const L = Math.hypot(nodes[e.j].x - nodes[e.i].x, nodes[e.j].y - nodes[e.i].y);
    const partial = r() < 0.4;
    const s0 = partial ? between(0, L / 2) : 0;
    const s1 = partial ? between(s0 + 1, L) : L;
    dist.push({ el: k, dir: "y", s0, s1, q0: -between(0.5, 4), q1: -between(0.5, 4) });
  }
  if (r() < 0.5) dist.push({ el: 0, dir: "x", s0: 0, s1: Math.hypot(nodes[elements[0].j].x - nodes[elements[0].i].x, nodes[elements[0].j].y - nodes[elements[0].i].y), q0: between(0.2, 1), q1: between(0.2, 1) }); // wind on a column
  const nodal: Plane["nodal"] = [];
  for (let lev = 1; lev <= storeys; lev++) nodal.push({ node: id(0, lev), fx: between(-30, 30), fy: -between(0, 50) });
  return { nodes, elements, supports, dist, nodal };
}

/** The same frame for the 3D solver, in the X–Z plane. Linear loads go in as point loads along a fine split (the
 * 3D solver takes uniform and point loads only), so each element carries 200 point loads at Gauss-like spacing. */
function to3d(p: Plane): Model {
  const m = emptyModel();
  const E = 4000 * 144;
  m.materials.push({ id: 1, name: "C", E, G: E / 2.4, density: 0, alpha: 0 });
  p.elements.forEach((e, k) => {
    m.sections.push({ id: k + 1, name: `S${k + 1}`, A: e.A, Asy: 0, Asz: 0, J: 1, Iy: e.I, Iz: e.I });
    m.elements.push({ id: k + 1, type: "beam", mat: 1, sec: k + 1, n1: e.i + 1, n2: e.j + 1 });
  });
  p.nodes.forEach((n, k) => m.nodes.push({ id: k + 1, x: n.x, y: 0, z: n.y }));
  const out: Dof6<boolean> = [false, true, false, true, false, true]; // held out of the plane
  p.nodes.forEach((_, k) => {
    const s = p.supports.find((x) => x.node === k);
    m.supports.push({ node: k + 1, fixed: s ? [!!s.ux, true, !!s.uy, true, !!s.rz, true] : out });
  });
  m.loadCases.push({ name: "LC", type: "USER" });
  for (const d of p.dist) {

    const n = 200;
    for (let s = 0; s < n; s++) {
      const a = d.s0 + ((s + 0.5) / n) * (d.s1 - d.s0);
      const q = d.q0 + ((a - d.s0) / (d.s1 - d.s0)) * (d.q1 - d.q0);
      m.loads.push({ case: "LC", kind: "point", element: d.el + 1, dir: d.dir === "x" ? "GX" : "GZ", P: (q * (d.s1 - d.s0)) / n, a });
    }
  }
  for (const f of p.nodal) m.loads.push({ case: "LC", kind: "nodal", node: f.node + 1, F: [f.fx, 0, f.fy, 0, 0, 0] });
  return m;
}

describe("the 2D and 3D frame solvers agree on random plane frames", () => {
  const SEEDS = Array.from({ length: 50 }, (_, k) => 1000 + k);

  it.each(SEEDS)("frame %i", (seed) => {
    const p = randomFrame(seed);
    const two = new Frame(p.nodes, p.elements, p.supports).solve({ dist: p.dist, nodal: p.nodal });
    const three = analyze(to3d(p));
    // The point-load split stands in for the linear loads: its error is of order (L/200)², so compare to a
    // tolerance scaled by the largest force in the frame.
    const scale = Math.max(1, ...two.flatMap((f) => [Math.abs(f.Mi), Math.abs(f.Mj), Math.abs(f.Ni), Math.abs(f.Vi)]));
    const tol = 2e-4 * scale;
    p.elements.forEach((e, k) => {
      const a = two[k];
      const i = three.forcesAt(0, k, 0);
      const j = three.forcesAt(0, k, 1);
      // The 3D solver's local y is Z × x made horizontal, which is −Y for a member leaning toward −X: its local z,
      // and so the signs of My and Vz, then turn over. The 2D solver's axes don't.
      const { R } = localAxes([p.nodes[e.i].x, 0, p.nodes[e.i].y], [p.nodes[e.j].x, 0, p.nodes[e.j].y]);
      const s = R[1][1] < 0 ? -1 : 1;
      const ctx = `seed ${seed}, element ${k}`;
      expect(Math.abs(a.Mi - s * i.My), `${ctx}: Mi ${a.Mi} against ${s * i.My}`).toBeLessThanOrEqual(tol);
      expect(Math.abs(a.Mj - s * j.My), `${ctx}: Mj ${a.Mj} against ${s * j.My}`).toBeLessThanOrEqual(tol);
      expect(Math.abs(a.Ni + i.N), `${ctx}: Ni ${a.Ni} against ${-i.N}`).toBeLessThanOrEqual(tol);
      expect(Math.abs(a.Vi - s * i.Vz), `${ctx}: Vi ${a.Vi} against ${s * i.Vz}`).toBeLessThanOrEqual(tol);
      expect(Math.abs(a.Vj - s * j.Vz), `${ctx}: Vj ${a.Vj} against ${s * j.Vz}`).toBeLessThanOrEqual(tol);
    });
    expect(three.cases[0].equilibrium.residual).toBeLessThan(1e-6 * scale);
  });
});
