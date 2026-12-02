import { designRotation, HLMR_DEFAULTS, sizeHlmr } from "../bearings/pot-disc";
import { row, type Benchmark } from "./types";

const MM = 25.4;

export const potBearing: Benchmark = {
  id: "pot-bearing-nsba-guide",
  group: "Bearings",
  tool: "pot-disc-bearing",
  toolName: "Pot or Disc Bearing",
  title: "Pot bearing sized for 850 kip",
  source: "AISI/NSBA Steel Bridge Bearing Design Guide, Vol. II, Chapter 4: the pot bearing example",
  summary: "A pot bearing for 850 kip at service and a design rotation of 0.02 rad, sized by the tool from the loads.",
  rows: () => {
    const ex = sizeHlmr({ ...HLMR_DEFAULTS, kind: "pot", rotation: 0.015, construction: 0 });
    const up = "The tool sizes in inches, rounding up to ⅛ in (¼ in for the pot's diameter); the guide works in millimetres.";
    return [
      row("14.4.2.1", "Design rotation (0.015 + allowances)", 0.02, designRotation({ rotation: 0.015, construction: 0 }), "rad"),
      row("Example", "Pot inside diameter Dp", 450, ex.pot.Dp * MM, "mm", { note: up, tol: 0.03 }),
      row("Example", "Elastomer pad thickness hr", 30, ex.pot.hr * MM, "mm", { note: up, tol: 0.11 }),
      row("Example", "Flat sealing ring width", 9, ex.pot.rings.width * MM, "mm", { note: up, tol: 0.18 }),
      row("Example", "Piston thickness", 27, ex.pot.tPiston * MM, "mm", { note: up, tol: 0.12 }),
      row("Example", "Piston rim height", 5.3, ex.pot.rim * MM, "mm", { note: up, tol: 0.3 }),
    ];
  },
};
