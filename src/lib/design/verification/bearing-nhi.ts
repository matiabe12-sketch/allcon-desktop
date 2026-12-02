import { BEARING_DEFAULTS, designBearing, type BearingInputs } from "../bearings/elastomeric";
import { row, type Benchmark } from "./types";

/** FHWA NHI-04-041 Design Step 6: the abutment's steel-reinforced expansion bearing by Method A
 * (the same pad as src/lib/design/bearings/elastomeric-nhi.test.ts). */
export const NHI_BEARING: BearingInputs = {
  ...BEARING_DEFAULTS,
  pad: "steel",
  method: "A",
  byHardness: true,
  hardness: 50,
  L: 14,
  W: 15,
  hri: 0.375,
  n: 8,
  hre: 0.25,
  covers: 2,
  hs: 0.1196,
  Fy: 50,
  dFth: 24,
  DL: 78.4,
  LL: 110.4,
  jointed: false,
  alpha: 6.5e-6,
  expansionLength: 120,
  Tmax: 68,
  Tmin: 0,
  gammaTU: 1.2,
  thermalFactor: 1,
  otherStatic: 0,
  cyclic: 0,
  shearPrevented: false,
  thetaD: 0.0121,
  thetaU: 0,
  thetaL: 0,
  mu: 0.2,
  sliding: false,
  anchorRods: { n: 2, d: 0.625, Fu: 60 },
  connectionFactor: 0.1,
};

export const bearingNhi: Benchmark = {
  id: "bearing-nhi-04-041",
  group: "Bearings",
  tool: "elastomeric-bearing",
  toolName: "Elastomeric Bearing",
  title: "Steel-reinforced elastomeric bearing, Method A",
  source: "FHWA NHI-04-041, LRFD Design Example for Steel Girder Superstructure Bridge (2003), Design Step 6",
  summary: "The abutment's expansion bearing: a 14 × 15 in, 50 durometer pad with eight 0.375 in layers and nine 0.1196 in shims; 78.4 kip dead and 110.4 kip live load; 0.636 in of thermal movement over 120 ft.",
  editions: [
    "Compressive stress (14.7.6.3.2): the example's limit is 1.0 G S and 1.0 ksi; the 10th Edition's is 1.25 G Si and 1.25 ksi. The stresses themselves are unchanged.",
    "Rotation: the 2nd Edition's no-uplift check for Method A is gone; the 10th checks S²/n < 22 instead.",
    "Anchor bolts: the example's resistance is 0.65 × 0.48 Ab Fub (A 307); the 10th Edition's 6.13.2.12 gives 0.75 × 0.50 Ab Fub.",
  ],
  rows: () => {
    const r = designBearing(NHI_BEARING);
    const check = (id: string) => {
      const c = r.checks.find((x) => x.id === id);
      if (!c) throw new Error(`The bearing has no check ${id}.`);
      return c;
    };
    return [
      row("Step 6.3", "Shear modulus G (minimum, by hardness)", 0.095, r.pad.G.Gmin, "ksi"),
      row("Step 6.3", "Creep deflection factor", 0.25, r.pad.acr, ""),
      row("Step 6.5", "Shape factor S", 9.66, r.pad.S, ""),
      row("Step 6.6", "Service compressive stress σs", 0.899, r.loads.sigmaS, "ksi"),
      row("Step 6.6", "Live load compressive stress σL", 0.526, r.loads.sigmaL, "ksi"),
      row("Step 6.6", "Stress limit G S (the 10th's 1.25 G S ÷ 1.25)", 0.917, check("comp-GS").capacity / 1.25, "ksi"),
      row("Step 6.8", "Total elastomer thickness hrt", 3.5, r.pad.hrt, "in"),
      row("Step 6.8", "Thermal movement", 0.636, r.movement.thermal, "in"),
      row("Step 6.8", "Shear deformation Δs", 0.76, r.movement.ds, "in"),
      row("Step 6.8", "2 Δs (to compare with hrt)", 1.53, check("shear-hrt").demand, "in"),
      row("Step 6.10", "Total height of the bearing", 4.5764, r.pad.height, "in"),
      row("Step 6.10", "Stability limit L/3", 4.67, check("stab-height").capacity, "in"),
      row("Step 6.11", "Shim thickness required, service", 0.0202, r.shims.service, "in"),
      row("Step 6.11", "Shim thickness required, fatigue", 0.0164, r.shims.fatigue, "in"),
      row("Step 6.13", "Anchor bolt shear demand (0.1 × DL)", 7.84, check("anchor-rods").demand, "kip"),
      row("Step 6.13", "Anchor bolt shear resistance, two bolts", 11.49, check("anchor-rods").capacity, "kip", {
        note: "The 10th Edition's equation (6.13.2.12, φ 0.75 × 0.50 Ab Fub) in place of the example's 2nd Edition one (φ 0.65 × 0.48 Ab Fub): 13.81 kip.",
        tol: 0.21,
      }),
    ];
  },
};
