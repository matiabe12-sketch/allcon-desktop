// Reinforcing bars with a specified minimum yield above 60 ksi (AASHTO 5.4.3.1, 5.4.3.3 and Appendix D5: up to
// 100 ksi in Seismic Zone 1, only in the articles that allow it).

/** Compression- and tension-controlled strain limits (AASHTO 5.6.2.1): 0.002 up to 60 ksi and 0.005 up to 75 ksi; 0.004 and 0.008 at 100 ksi; between in proportion. */
export function strainLimits(fy: number) {
  const ecl = fy <= 60 ? 0.002 : Math.min(0.004, 0.002 + (0.002 * (fy - 60)) / 40);
  const etl = fy <= 75 ? 0.005 : Math.min(0.008, 0.005 + (0.003 * (fy - 75)) / 25);
  return { ecl, etl };
}

/** The flexure resistance factor for the net tensile strain (AASHTO Eq. 5.5.4.2-2): `phiT` when tension controlled, 0.75 when compression controlled. */
export function phiForStrain(et: number, fy: number, phiT = 0.9) {
  const { ecl, etl } = strainLimits(fy);
  return et >= etl ? phiT : et <= ecl ? 0.75 : 0.75 + ((phiT - 0.75) * (et - ecl)) / (etl - ecl);
}

/** Yield for shrinkage and temperature steel: not over 75 ksi (AASHTO 5.10.6). */
export const shrinkageFy = (fy: number) => Math.min(75, fy);
/** Yield for shear friction: not over 60 ksi (AASHTO 5.7.4.2). */
export const interfaceFy = (fy: number) => Math.min(60, fy);
/** Yield for a strut-and-tie model: not over 75 ksi (AASHTO 5.4.3.1; 5.8.2 is not among Appendix D5's articles). */
export const stmFy = (fy: number) => Math.min(75, fy);
