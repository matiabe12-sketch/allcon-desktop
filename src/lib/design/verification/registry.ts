import { analysis2d, analysis3d } from "./analysis";
import { bearingNhi } from "./bearing-nhi";
import { columnNhi } from "./column-nhi";
import { deckNhi } from "./deck-nhi";
import { lateralGec9 } from "./lateral-gec9";
import { pilesNhi } from "./piles-nhi";
import { stmDeepBeam } from "./stm-deep-beam";
import type { Benchmark } from "./types";
import { grsBowman, soilNailGec7 } from "./walls-fhwa";

/** Every benchmark on the Verification page, in the page's order. Add a published example here (and its module)
 * to show it; the test runs them all. */
export const BENCHMARKS: Benchmark[] = [analysis3d, analysis2d, deckNhi, bearingNhi, columnNhi, stmDeepBeam, pilesNhi, lateralGec9, grsBowman, soilNailGec7];
