import { describe, expect, it } from "vitest";
import { interfaceFy, phiForStrain, shrinkageFy, stmFy, strainLimits } from "./bar-yield";
import { stmInputs } from "./stm/strut-tie";
import { flexure } from "./walls/cip";

// Bars above 60 ksi: AASHTO 5.6.2.1's strain limits, Eq. 5.5.4.2-2, and the articles that keep a lower yield.
describe("high-strength bars", () => {
  it("gives the strain limits of 5.6.2.1", () => {
    expect(strainLimits(60)).toEqual({ ecl: 0.002, etl: 0.005 });
    expect(strainLimits(75).etl).toBe(0.005);
    expect(strainLimits(75).ecl).toBeCloseTo(0.00275, 9);
    expect(strainLimits(100).ecl).toBeCloseTo(0.004, 9);
    expect(strainLimits(100).etl).toBeCloseTo(0.008, 9);
    expect(strainLimits(87.5).etl).toBeCloseTo(0.0065, 9);
  });

  it("takes the resistance factor from the strain", () => {
    expect(phiForStrain(0.006, 60)).toBe(0.9);
    expect(phiForStrain(0.0035, 60)).toBeCloseTo(0.825, 9);
    expect(phiForStrain(0.001, 60)).toBe(0.75);
    expect(phiForStrain(0.006, 100)).toBeCloseTo(0.825, 9); // halfway between 0.004 and 0.008
    expect(phiForStrain(0.009, 100)).toBe(0.9);
    expect(phiForStrain(0.006, 100, 1)).toBeCloseTo(0.875, 9);
  });

  it("keeps the lower yields where the articles ask", () => {
    expect([shrinkageFy(100), interfaceFy(100), stmFy(100)]).toEqual([75, 60, 75]);
    expect([shrinkageFy(60), interfaceFy(60), stmFy(60)]).toEqual([60, 60, 60]);
    expect(stmInputs({ fy: 100 }).fy).toBe(75);
  });

  it("uses them in a strip's flexure", () => {
    const o = { Mu: 20, Ms: 12, h: 8, cover: 2, bars: { bar: 5, spacing: 6 }, fc: 4.5, Es: 29000, phiF: 0.9, exposure: 1 as const, n: 7, beta1: 0.825 };
    const a = flexure({ ...o, fy: 60 });
    const b = flexure({ ...o, fy: 100 });
    expect(a.phi).toBe(0.9); // lightly reinforced: tension controlled
    expect(a.MR).toBeCloseTo(0.9 * a.Mn, 9);
    expect(b.Mn).toBeGreaterThan(1.5 * a.Mn);
    expect(b.et).toBeCloseTo((0.003 * (b.de - b.c)) / b.c, 12);
    expect(b.MR).toBeCloseTo(phiForStrain(b.et, 100) * b.Mn, 9);
    // A heavily reinforced strip at 100 ksi falls short of 0.008 and loses part of the factor.
    const heavy = flexure({ ...o, bars: { bar: 9, spacing: 4 }, fy: 100 });
    expect(heavy.et).toBeLessThan(0.008);
    expect(heavy.phi).toBeLessThan(0.9);
  });
});

describe("development and hooks of high-strength bars", () => {
  it("develops a bar up to 100 ksi and flags the confining steel above 75", async () => {
    const { development } = await import("./stm/anchorage");
    const o = { barSize: 5, fc: 4.5, clearCover: 2, clearSpacing: 5, horizontal: false, concreteBelow: 0, coating: "uncoated" as const };
    const a = development({ ...o, fy: 60 });
    const b = development({ ...o, fy: 100 });
    expect(a.confiningSteel).toBe(false);
    expect(b.confiningSteel).toBe(true);
    expect(b.basic / a.basic).toBeCloseTo((100 / 60) ** 2, 9); // Eq. 5.10.8.2.1a-2
    expect(() => development({ ...o, fy: 120 })).toThrow(/100 ksi/);
  });

  it("bends Grade 80 and 100 stirrups of #3 to #5 at 5.0 db", async () => {
    const { hookDimensions } = await import("./stm/detailing");
    expect(hookDimensions(4, 90, "uncoated", "transverse", 60).inside).toBeCloseTo(4 * 0.5, 9);
    expect(hookDimensions(4, 90, "uncoated", "transverse", 100).inside).toBeCloseTo(5 * 0.5, 9);
    expect(hookDimensions(8, 90, "uncoated", "longitudinal", 100).inside).toBeCloseTo(6 * 1, 9);
    expect(() => hookDimensions(18, 90, "uncoated", "longitudinal", 75)).toThrow();
  });
});
