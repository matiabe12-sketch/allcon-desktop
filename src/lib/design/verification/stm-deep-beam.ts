import { designStm, STM_DEFAULTS } from "../stm/strut-tie";
import { buildTemplate, MULTICOLUMN_DEFAULTS, type StmTemplate } from "../stm/templates";
import { row, type Benchmark } from "./types";

/** FHWA-NHI-17-071 Design Example 1, the simply supported deep beam through the bent-cap template
 * (as src/lib/design/stm/fhwa-deep-beam.test.ts). */
export const FHWA_DEEP_BEAM: StmTemplate = {
  ...MULTICOLUMN_DEFAULTS,
  length: 29,
  depth: 6,
  tipDepth: 6,
  capWidth: 48,
  columns: [1, 28],
  columnWidth: 14 / 12,
  topCover: 3,
  bottomCover: 5,
  bearings: [{ x: 10, P: 600 }, { x: 19, P: 600 }],
  bearingLength: 14,
  bearingWidth: 48,
  topBars: { size: 8, count: 6 },
  bottomBars: { size: 10, count: 16 },
  stirrups: { size: 5, legs: 4, spacing: 8 },
  sideCover: 2,
  barEnds: "hook",
};

export const stmDeepBeam: Benchmark = {
  id: "stm-fhwa-nhi-17-071-ex1",
  group: "Strut-and-tie",
  tool: "stm-d-region",
  toolName: "Strut-and-Tie Model",
  title: "Simply supported deep beam, direct struts",
  source: "FHWA-NHI-17-071, Strut-and-Tie Modeling (STM) for Concrete Structures, Design Example 1",
  summary: "A 72 in deep, 48 in wide beam, f'c 5 ksi, two 600 kip loads 1.5 h from 14 in bearings, 16 #10 bottom bars; the direct-strut model with its nodes worked out face by face.",
  editions: [
    "The tie's hooked anchorage: the example (8th Edition) credits the excess steel and needs 20 in; the 10th Edition's development length for the tie's full yield is 25.9 in, half an inch more than the 25.4 in available, so the tool flags it.",
  ],
  rows: async ({ lp }) => {
    const m = buildTemplate(FHWA_DEEP_BEAM, { ...STM_DEFAULTS, fc: 5, fy: 60, girders: null, grid: { provided: true, Av: 1.24, sv: 8, Ah: 1.76, sh: 12, d: 67 } });
    const r = await designStm({ ...m, service: { check: true, V: 400, a: 108, d: 67 } }, lp);
    const strut = Math.max(...r.members.filter((x) => x.compression > 0 && x.key.includes("C")).map((x) => x.compression));
    const tie = Math.max(...r.members.map((x) => x.tension));
    const F = r.labels.find((l, n) => l.startsWith("T") && Math.abs(r.nodes[n][0] - 228) < 1)!; // the load at 19 ft: the example's node F
    const iface = r.faces.find((f) => f.node === F && f.type === "interface")!;
    const back = r.faces.find((f) => f.node === F && f.type === "back")!;
    const concrete = back.capacity - 0.7 * (back.steel ?? 0);
    const anchorage = r.ties.flatMap((x) => x.ends)[0];
    return [
      row("Truss model", "Diagonal strut force", 1177, strut, "kip"),
      row("Truss model", "Bottom tie force", 1013, tie, "kip"),
      row("Node F", "Strut interface width", 12.3, iface.width, "in"),
      row("Node F", "Strut interface resistance", 1239, iface.capacity, "kip"),
      row("Node F", "Back face force", 1013, back.demand, "kip"),
      row("Node F", "Back face resistance, concrete alone", 853, concrete, "kip", { note: "Short of the 1,013 kip force, as the example finds; both add bars to the top strut." }),
      row("Anchorage", "Length available for the tie's hook", 25.4, anchorage.available, "in"),
      row("Service", "Diagonal cracking load Vcr", 455, r.service!.Vcr, "kip"),
    ];
  },
};
