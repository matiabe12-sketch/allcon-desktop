import type { LpSolver } from "../stm/optimizer";

// Published worked examples run through allcon's tools, for the Verification page and its test. Each row puts
// the published value beside the tool's: the page states the difference as it is and explains the larger ones
// (an edition change, a different method, rounding in the source); it sets no pass mark. The test keeps a
// tolerance per row only to catch a tool drifting from what was recorded here.

export type BenchmarkRow = {
  /** Where in the source: "Step 6.5", "Eq. 94", "Table 2-2". */
  ref: string;
  /** What is compared, in a few words. */
  item: string;
  published: number;
  computed: number;
  unit: string;
  /** Why the two differ, when they do by more than rounding; or a note on what is compared. */
  note?: string;
  /** For the test only: the largest relative difference expected (default 0.01). */
  tol?: number;
};

/** What the page (in the browser) and the test (in Node) supply differently. */
export type BenchmarkEnv = { lp: LpSolver };

export type Benchmark = {
  id: string;
  /** The group on the page, e.g. "Bearings". */
  group: string;
  /** The design tool it exercises (a design kind), or null for the analysis engines. */
  tool: string | null;
  toolName: string;
  title: string;
  /** The publication, as it would be cited. */
  source: string;
  url?: string;
  /** What the example is, in a sentence or two. */
  summary: string;
  /** Differences between the source's code edition and the AASHTO 10th Edition that the tool follows. */
  editions?: string[];
  /** The rows, worked out now. `env` carries what differs between the browser and the tests (the LP solver). */
  rows: (env: BenchmarkEnv) => BenchmarkRow[] | Promise<BenchmarkRow[]>;
};

export const row = (ref: string, item: string, published: number, computed: number, unit: string, extra: Pick<BenchmarkRow, "note" | "tol"> = {}): BenchmarkRow => ({ ref, item, published, computed, unit, ...extra });

/** The difference from the published value, as a fraction (0.012 = 1.2%); 0 when both are 0. */
export const difference = (r: Pick<BenchmarkRow, "published" | "computed">) => (r.published === 0 ? (r.computed === 0 ? 0 : Infinity) : r.computed / r.published - 1);
