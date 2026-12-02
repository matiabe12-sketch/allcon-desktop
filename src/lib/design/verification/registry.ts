import { analysis2d, analysis3d } from "./analysis";
import { bearingNhi } from "./bearing-nhi";
import { columnNhi } from "./column-nhi";
import { deckNhi } from "./deck-nhi";
import { lateralGec9 } from "./lateral-gec9";
import { pilesNhi } from "./piles-nhi";
import { potBearing } from "./pot-bearing";
import { prestressedNhi043 } from "./prestressed-nhi043";
import { scourFloydHill, scourHec18 } from "./scour-hec18";
import { steelCaltrans, steelFhwa2a, steelNhi041, steelNsba } from "./steel-girders";
import { stmDeepBeam } from "./stm-deep-beam";
import type { Benchmark } from "./types";
import { grsBowman, soilNailGec7 } from "./walls-fhwa";

/** Every benchmark on the Verification page, in the page's order (grouped by the page). Add a published example here
 * (and its module) to show it; the test runs them all. */
export const BENCHMARKS: Benchmark[] = [
  analysis3d,
  analysis2d,
  steelFhwa2a,
  steelNsba,
  steelCaltrans,
  steelNhi041,
  prestressedNhi043,
  deckNhi,
  bearingNhi,
  potBearing,
  columnNhi,
  stmDeepBeam,
  pilesNhi,
  lateralGec9,
  grsBowman,
  soilNailGec7,
  scourHec18,
  scourFloydHill,
];
