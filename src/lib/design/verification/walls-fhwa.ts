import { designGrs, GRS_DEFAULTS } from "../grs/abutment";
import { designSoilNail, facingOf, SOIL_NAIL_DEFAULTS, type SoilNailInputs } from "../soilnail/wall";
import { row, type Benchmark } from "./types";

/** FHWA-HRT-11-026 Appendix C.3, the Bowman Road Bridge (as src/lib/design/grs/grs-noise.test.ts). */
export const BOWMAN = { ...GRS_DEFAULTS, H: 15.58, B: 5.4, tf: 0.64, ab: 0.67, b: 4, de: 4 / 12, qb: 2600, qLL: 1400, qrb: 385, qt: 298, gr: 110, phir: 48, gb: 120, phib: 28, delta: 39, cf: 4000, phif: 0, Sv: 8, dmax: 0.5, Tf: 4800, T2: 1370 };

/** FHWA GEC 7 Appendix C: the defaults are its wall; the nails 18 ft long (as src/lib/design/soilnail/wall.test.ts). */
export const GEC7: SoilNailInputs = { ...SOIL_NAIL_DEFAULTS, lengths: [18], critical: true };

export const grsBowman: Benchmark = {
  id: "grs-bowman-road",
  group: "Walls and abutments",
  tool: "grs-abutment",
  toolName: "GRS Abutment",
  title: "GRS abutment, Bowman Road Bridge",
  source: "FHWA-HRT-11-026, Geosynthetic Reinforced Soil Integrated Bridge System Interim Implementation Guide, Appendix C.3 (LRFD)",
  summary: "A 15.58 ft GRS abutment, 5.4 ft beam seat setback, 2,600 psf bridge load, 8 in reinforcement spacing with 4,800 lb/ft geotextile, on the Bowman Road Bridge, Defiance County, Ohio.",
  rows: () => {
    const r = designGrs(BOWMAN);
    const at = (z: number) => r.reinf.layers.find((l) => Math.abs(l.z - z) < 0.02)!;
    const deform = designGrs({ ...BOWMAN, strain: 0.3 }).deform;
    return [
      row("Eqs. 94–99", "Sliding: force on the back of the abutment Fb", 5258, r.sliding.Fb, "lb/ft"),
      row("Eqs. 94–99", "Sliding: force from the road base Frb", 2165, r.sliding.Frb, "lb/ft"),
      row("Eqs. 94–99", "Sliding: force from traffic Ft", 1676, r.sliding.Ft, "lb/ft"),
      row("Eqs. 94–99", "Sliding: factored driving force FR", 14068, r.sliding.FR, "lb/ft"),
      row("Eqs. 94–99", "Sliding: factored resistance RR", 15239, r.sliding.RR, "lb/ft"),
      row("Eqs. 100–105", "Bearing: applied stress σv", 7862, r.bearing.sigma, "psf", { note: "The Guide takes the reinforced soil foundation 7.55 ft wide; the tool 7.5 ft.", tol: 0.01 }),
      row("Eqs. 100–105", "Bearing: nominal resistance qn", 20740, r.bearing.qn, "psf"),
      row("Eqs. 106–111", "Vertical capacity qn,an", 18781, r.capacity.qnAn, "psf", { note: "The Guide rounded the reinforcement spacing to 0.67 ft.", tol: 0.01 }),
      row("Eqs. 112–114", "Vertical deformation at 0.3% strain Dv", 0.047, deform.Dv, "ft"),
      row("Eqs. 112–114", "Lateral deformation at 0.3% strain DL", 0.028, deform.DL, "ft"),
      row("Table 18", "Required strength at 0.67 ft, factored", 1458, at(0.667).Treqf, "lb/ft"),
      row("Table 18", "Required strength at 5.33 ft, factored", 993, at(5.333).Treqf, "lb/ft"),
    ];
  },
};

export const soilNailGec7: Benchmark = {
  id: "soil-nail-gec7-appc",
  group: "Walls and abutments",
  tool: "soil-nail-wall",
  toolName: "Soil Nail Wall",
  title: "Permanent soil nail wall in silty sand",
  source: "FHWA GEC 7, Soil Nail Walls Reference Manual (FHWA-NHI-14-007, 2015), Appendix C",
  summary: "A 25 ft permanent, critical wall in medium dense silty sand: five rows of #7 Grade 75 nails 18 ft long at 5 × 5 ft; 4 in shotcrete initial facing and an 8 in cast-in-place final facing with headed studs.",
  rows: () => {
    const f = facingOf(GEC7);
    const r = designSoilNail(GEC7);
    const slices = "The tool searches its own slip surfaces; its factor of safety is about 5% below the manual's, on the conservative side.";
    return [
      row("Eq. 6.15", "Initial facing: flexure resistance RFF", 36, f.initial.RFF, "kip", { tol: 0.02 }),
      row("Appendix C", "Initial facing: punching resistance RFP", 41.6, f.initial.RFP, "kip"),
      row("Eq. 6.15", "Final facing: flexure resistance RFF", 60.8, f.final!.RFF, "kip", { tol: 0.02 }),
      row("Appendix C", "Final facing: punching resistance RFP", 36.9, f.final!.RFP, "kip", { tol: 0.02 }),
      row("Appendix C", "Final facing: headed stud resistance RFH", 47.1, f.final!.RFH, "kip"),
      row("Appendix C", "Internal stability: factor of safety", 1.51, r.internal.FS, "", { note: slices, tol: 0.08 }),
      row("Appendix C", "Largest nail force Tmax (lowest row)", 24.7, r.Tmax, "kip", { tol: 0.05 }),
    ];
  },
};
