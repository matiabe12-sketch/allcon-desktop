import type { Line } from "@/lib/calcs/library/templates";
import { textTable } from "../svg-table";
import { num } from "../calc-style";
import { BRM_DEAD, minReinforcementK, negativeOf, rateGirder, ratingDesign, TOP_TENSION, topTension, type LrfrResult, type RatingAt } from "./lrfr";
import { criteriaInputs, type GirderInputs, type GirderResult } from "./prestressed";

// The girder check's calc package chapter for its Load and Resistance Factor Rating: the factors, the HL-93 ratings
// worked out live at the points that control, each vehicle's rating, the posting and color code, and the values for
// CDOT's LRFR Rating Summary Sheet (Form 1187a).

type Design = { spans: { index: number; L: number; interior: GirderResult; exterior: GirderResult }[]; continuous: boolean };

const trunc = (v: number, d: number) => Math.floor(v * 10 ** d + 1e-9) / 10 ** d;

/**
 * The rating's chapter of a girder check (its inputs and its own result). A rating carries the dead loads of BRM 1.1
 * and Table 1-1, so the girder check is worked out again with them where they differ from the design's; a rating
 * given here must come from that check (ratingDesign).
 */
export function lrfrCalcLines(entered: GirderInputs, own: Design, given?: LrfrResult): Line[] {
  const rd = ratingDesign(entered, own);
  const i = rd.inputs;
  const design: Design = rd.design;
  const q = given ?? rateGirder(i, design, entered.rating);
  const lines: Line[] = [];
  const text = (t: string, style?: "heading" | "subheading" | "note") => lines.push({ text: t, ...(style ? { style } : {}) });
  const m = (math: string, ref?: string, unit?: string) => lines.push({ math, ...(ref ? { ref } : {}), ...(unit ? { unit } : {}) });
  const f = q.factors;
  const s = q.settings;

  text("LOAD RATING (LRFR)", "heading");
  text("Method:- The girders are rated by Load and Resistance Factor Rating (LRFR), following Section 6A of the AASHTO Manual for Bridge Evaluation (MBE) and the CDOT Bridge Rating Manual (BRM), which governs where the two differ (BRM 15-1). The capacities, distribution factors and stresses at every point of interest are those of this girder check, worked out with the dead loads of the rating.");
  // What the design check carries, where the rating's dead loads are not the same.
  const mine = criteriaInputs(entered);
  const differs = [
    Math.abs((mine.wcLoad ?? mine.wc) - BRM_DEAD.precast) > 1e-9 && `the girders at ${num((mine.wcLoad ?? mine.wc) * 1000)} pcf`,
    Math.abs((mine.wcDeckLoad ?? mine.wcDeck) - BRM_DEAD.castInPlace) > 1e-9 && `the deck at ${num((mine.wcDeckLoad ?? mine.wcDeck) * 1000)} pcf`,
    i.fws > entered.fws + 1e-9 && `a wearing surface of ${num(entered.fws, 2)} psf`,
  ].filter((x): x is string => !!x);
  text(
    `Loads:- The dead loads take the unit weights of BRM Table 1-1 (BRM 15-2): the precast girders at ${num(BRM_DEAD.precast * 1000)} pcf, cast-in-place concrete at ${num(BRM_DEAD.castInPlace * 1000)} pcf and asphalt at ${num(BRM_DEAD.asphaltPcf, 3)} pcf. The wearing surface is ${num(i.fws, 2)} psf${i.fws > entered.fws + 1e-9 ? `, the ${num(BRM_DEAD.minAsphalt)} in of asphalt that BRM 1.1 requires as a minimum` : ""}.${differs.length ? ` The design check takes ${differs.length > 1 ? `${differs.slice(0, -1).join(", ")} and ${differs[differs.length - 1]}` : differs[0]}, so the dead loads of the rating are not those of the design check.` : ""} Each vehicle is moved over the spans with full impact, IM = 33% (BRM 15-4), and is carried to a girder by its ${s.lanes === "single" ? "single-lane distribution factors (BRM 1.3 D)" : "multi-lane distribution factors (BRM 1.3 C)"}.`,
  );
  {
    // The haunch counted in the section, by span where they differ.
    const hs = design.spans.map((sp) => Math.min(sp.interior.comp.hh, sp.exterior.comp.hh));
    const all = hs.every((h) => Math.abs(h - hs[0]) < 5e-4);
    const list = all ? `${num(hs[0], 3)} in` : hs.map((h, k) => `${num(h, 3)} in in span ${k + 1}`).join(", ");
    if (hs.some((h) => h > 0)) text(`Section:- The composite section counts the least haunch along the girder, ${list}; the haunch's weight is that of the design check (BRM 9A).`);
    text("Stirrups:- Where the shear crack, d_v·cot θ long and centred on the point checked, crosses a change of stirrup spacing, the shear resistance takes the average stirrup area per length over it (MBE Eq. 6A.5.8-1).");
  }
  if ((i.sidewalk?.pl ?? 0) > 0) text(s.pedestrians ? "Pedestrians:- The pedestrian load on the sidewalks is taken together with the vehicles, as chosen for this rating (MBE 6A.2.3.4)." : "Pedestrians:- The pedestrian load on the sidewalks is not taken together with the vehicles (MBE 6A.2.3.4).");
  if (i.pierBars.fy! > 0 && i.pierBars.fy !== i.fy && design.continuous) text(`Deck bars:- The deck's bars over the piers have a yield strength of ${num(Math.min(100, i.pierBars.fy!), 3)} ksi, as the plans give it (AASHTO 5.4.3.1; BRM 15-5).`);
  if (q.settings.shear) text("Shear resistance:- The shear resistance is worked out for each vehicle's own factored shear and moment, HL-93's as the girder check has it (AASHTO 5.7.3.4.2; MBE 6A.5.8).");
  if (q.longitudinal) text(`Longitudinal reinforcement:- With the design load the longitudinal reinforcement ${q.longitudinal.ok ? "carries" : "does not carry"} the tension the shear adds: ${num(q.longitudinal.worst.demand, 3)} kip against ${num(q.longitudinal.worst.capacity, 3)} kip at the point closest to its limit, the ${q.longitudinal.worst.girder} girder of span ${q.longitudinal.worst.span + 1} (AASHTO 5.7.3.5; MBE 6A.5.8).`);
  if (design.continuous && i.pierBars.shortLength! > 0 && i.pierBars.longLength! > 0)
    text(`Pier bars:- The bars added over the pier are staggered: alternate bars end ${num(Math.min(i.pierBars.shortLength!, i.pierBars.longLength!), 3)} ft and ${num(Math.max(i.pierBars.shortLength!, i.pierBars.longLength!), 3)} ft from the pier's centerline. At each point the negative moment resistance counts each half of them in proportion to its length beyond the point over the development length (AASHTO 5.10.8.2.1).`);
  if (design.continuous) text("Over the piers:- The negative moment is taken at the centerline of the pier. It is resisted by the bars added over the pier and the top layer of the deck's longitudinal bars within the effective width; the bottom mat is not counted (BRM 9A-2 IV).");
  text("Factors", "subheading");
  m(`\\varphi_c\\coloneq ${num(f.phiC)}`, `Condition: ${s.condition} (MBE Table 6A.4.2.3-1; new bridges 1.0, BRM 15-6)`);
  m(`\\varphi_s\\coloneq ${num(f.phiS)}`, "System, MBE Table 6A.4.2.4-1");
  m("\\varphi_{cs}\\coloneq\\max\\left(0.85,\\varphi_c\\cdot\\varphi_s\\right)=", "MBE Eq. 6A.4.2.1-3; for shear φs = 1.0 (MBE C6A.4.2.4)");
  m(`\\gamma_{DC}\\coloneq ${num(f.gDC)}`, "MBE Table 6A.4.2.2-1");
  m(`\\gamma_{DW}\\coloneq ${num(f.gDW)}`, s.dwMeasured ? "Wearing surface measured" : "Wearing surface not measured");
  m(`\\gamma_{L}\\coloneq ${num(f.gLegal, 3)}`, `Legal loads, ADTT ${s.adtt ?? "unknown"} (MBE ${s.edition === "3rd" ? "3rd" : "2nd"} ed. Table 6A.4.4.2.3a-1)`);
  m(`\\gamma_{P}\\coloneq ${num(f.gPermit, 3)}`, "Routine permit, unlimited crossings, mixed with traffic, by its weight ratio: the CO Permit's 2.5 kip/ft shown, the Modified Tandem (over 3.0) its own (MBE 3rd ed. Table 6A.4.5.4.2a-1, BRM 1.4 X)");
  text(RF_NOTE, "note");

  // The HL-93 ratings worked out at their controlling points.
  const lineOf = (a: RatingAt) => design.spans[a.span][a.girder];
  const stationOf = (a: RatingAt) => lineOf(a).stations.reduce((b, st) => (Math.abs(st.x - a.x) < Math.abs(b.x - a.x) ? st : b));
  const worked = (label: string, a: RatingAt, gammaL: number, sym: string) => {
    const st = stationOf(a);
    const line = lineOf(a);
    // The vehicles alone: the pedestrians the design check adds stay out unless the rating keeps them (MBE 6A.2.3.4).
    const pl = s.pedestrians ? { M: 0, V: 0, Mneg: 0 } : (st.pl ?? { M: 0, V: 0, Mneg: 0 });
    const nSide = negativeOf(st);
    const plNeg = s.pedestrians ? 0 : (nSide?.pl ?? 0);
    const veh = pl.M || pl.V || plNeg ? ", the vehicles alone (MBE 6A.2.3.4)" : "";
    // MBE 6A.5.6: the resistance of a section short of the minimum reinforcement, reduced by K.
    const capacity = (phiMn: number, Mcr: number, Mu: number, what: string) => {
      const K = minReinforcementK(phiMn, Mcr, Mu);
      if (K >= 1) return m(`C\\coloneq\\varphi_{cs}\\cdot ${num(phiMn, 1)}\\mathrm{kip}\\cdot\\mathrm{ft}=`, what, "kip·ft");
      m(`K_{min}\\coloneq\\frac{${num(phiMn, 1)}}{\\min\\left(${num(Mcr, 1)},1.33\\cdot ${num(Math.abs(Mu), 1)}\\right)}=`, "MBE Eq. 6A.5.6-1: φMn below the lesser of Mcr and 1.33 Mu (AASHTO 5.6.3.3)");
      m(`C\\coloneq\\varphi_{cs}\\cdot K_{min}\\cdot ${num(phiMn, 1)}\\mathrm{kip}\\cdot\\mathrm{ft}=`, what, "kip·ft");
    };
    // Where: over a pier the negative moment is the one at the pier's centerline (BRM 9A-2 IV), not at the girder's end.
    const at = st.pier && st.negativePier && a.limit.includes("negative") ? `at the centerline of pier ${a.x < line.L / 2 ? a.span : a.span + 1}` : `${num(a.x, 2)} ft from the bearing`;
    const limit = a.limit.startsWith("Service") ? a.limit : `${a.limit[0].toLowerCase()}${a.limit.slice(1)}`;
    text(`${label}: ${a.girder} girder${design.spans.length > 1 ? `, span ${a.span + 1}` : ""}, ${at}, ${limit}`, "subheading");
    if (a.limit === TOP_TENSION) {
      const t = topTension(i, line, st, !!q.settings.pedestrians)!;
      m(`T\\coloneq ${num(t.T, 1)}\\mathrm{kip}`, "The tension force of the uncracked section at the design load: the girder's tensile zone and the deck over it");
      m(`A_{s,req}\\coloneq\\frac{T}{${num(t.fs, 1)}\\mathrm{ksi}}=`, `Bonded bars at 0.5·fy, not over 30 ksi; the deck's bars over the pier give ${num(t.As, 2)} in²`, "in^2");
      m(`f_R\\coloneq ${num(t.fR, 3)}\\mathrm{ksi}`, t.bars ? "The tension limit with bonded bars, 0.24√f′c: AASHTO 5.12.3.3.6 and Table 5.9.2.3.1b-1 with f′c" : "The tension limit without enough bonded bars, 0.0948√f′c ≤ 0.2 ksi: AASHTO 5.12.3.3.6 and Table 5.9.2.3.1b-1 with f′c");
      m(`f_D\\coloneq ${num(t.fD, 3)}\\mathrm{ksi}`, "Prestress and dead loads at the top of the girder, with the continuous loads' negative moment (compression +)");
      m(`f_L\\coloneq ${num(t.fL, 3)}\\mathrm{ksi}`, `HL-93's negative moment with IM, on the composite section${veh}`);
      m(`${sym}\\coloneq\\frac{f_R+f_D}{0.80\\cdot f_L}=`, "Service III, γL 0.80 (MBE Table 6A.4.2.2-1)");
      return;
    }
    if (a.limit.startsWith("Service")) {
      m(`f_R\\coloneq ${num(f.tensLimit, 3)}\\mathrm{ksi}`, "The tension limit, AASHTO Table 5.9.2.3.2b-1");
      m(`f_D\\coloneq ${num(st.service.botIII + (line.gammaLL3 * st.Mll * 12) / line.comp.Sbc, 3)}\\mathrm{ksi}`, "Prestress and dead loads at the bottom (compression +)");
      m(`f_L\\coloneq ${num(((st.Mll - pl.M) * 12) / line.comp.Sbc, 3)}\\mathrm{ksi}`, `HL-93 with IM, on the composite section${veh}`);
      m(`${sym}\\coloneq\\frac{f_R+f_D}{0.80\\cdot f_L}=`, "Service III, γL 0.80 (MBE Table 6A.4.2.2-1)");
      return;
    }
    if (a.limit.includes("negative")) {
      const n = nSide!;
      const sec = line.negativeSectionTop ?? line.negativeSection!;
      capacity(sec.phiMn, sec.Mcr, n.Mu, `φMn over the pier: the top layer of the deck's bars, ${num(sec.As, 2)} in² (BRM 9A-2 IV)`);
      m(`DC\\coloneq ${num(-(st.Mg + st.Mdeck + n.Mdc2), 1)}\\mathrm{kip}\\cdot\\mathrm{ft}`, "Hogging +");
      m(`DW\\coloneq ${num(-n.Mdw, 1)}\\mathrm{kip}\\cdot\\mathrm{ft}`);
      m(`P\\coloneq ${num(-n.Mr, 1)}\\mathrm{kip}\\cdot\\mathrm{ft}`, "Restraint moments, γP 1.0");
      m(`LL\\coloneq ${num(-(n.Mll - plNeg), 1)}\\mathrm{kip}\\cdot\\mathrm{ft}`, `HL-93 with IM and the distribution factor${st.pier && st.negativePier ? ", at the pier's centerline" : ""}${veh}`);
      m(`${sym}\\coloneq\\frac{C-\\gamma_{DC}\\cdot DC-\\gamma_{DW}\\cdot DW-P}{${num(gammaL)}\\cdot LL}=`);
      return;
    }
    if (a.limit.includes("shear")) {
      m(`C\\coloneq\\varphi_{cs}\\cdot ${num(st.phiVn!, 1)}\\mathrm{kip}=`, "φVn, AASHTO 5.7.3", "kip");
      m(`DC\\coloneq ${num(Math.abs(st.Vdc), 1)}\\mathrm{kip}`);
      m(`DW\\coloneq ${num(Math.abs(st.Vdw), 1)}\\mathrm{kip}`);
      m(`LL\\coloneq ${num(st.Vll - pl.V, 1)}\\mathrm{kip}`, `HL-93 with IM and the distribution factor${veh}`);
      m(`${sym}\\coloneq\\frac{C-\\gamma_{DC}\\cdot DC-\\gamma_{DW}\\cdot DW}{${num(gammaL)}\\cdot LL}=`);
      return;
    }
    capacity(st.phiMn, st.Mcr, st.Mu, "φMn, AASHTO 5.6.3.2");
    m(`DC\\coloneq ${num(st.Mg + st.Mdeck + st.Mdc2, 1)}\\mathrm{kip}\\cdot\\mathrm{ft}`, "Girder, deck and haunch, barriers");
    m(`DW\\coloneq ${num(st.Mdw, 1)}\\mathrm{kip}\\cdot\\mathrm{ft}`, "Wearing surface");
    m(`LL\\coloneq ${num(st.Mll - pl.M, 1)}\\mathrm{kip}\\cdot\\mathrm{ft}`, `HL-93 with IM and the distribution factor${veh}`);
    m(`${sym}\\coloneq\\frac{C-\\gamma_{DC}\\cdot DC-\\gamma_{DW}\\cdot DW}{${num(gammaL)}\\cdot LL}=`);
  };
  text("Design load: HL-93 (MBE 6A.4.3)", "subheading");
  worked("Inventory, Strength I (γL 1.75)", q.hl93.inventoryStrength, 1.75, "RF_{inv}");
  worked("Inventory, Service III", q.hl93.inventoryService, 0.8, "RF_{svc}");
  if (q.topTension && q.hl93.inventoryService.limit !== TOP_TENSION) {
    worked("Service III at the top of the girder near a pier", q.topTension, 0.8, "RF_{top}");
    text("Top of the girder:- This rating factor is reported and does not govern. The top of the girder at an interior support is rated as reinforced concrete at the strength limit state, for which the service stress limits do not apply there (AASHTO 5.12.3.3.6).");
  }
  worked("Operating, Strength I (γL 1.35)", q.hl93.operating, 1.35, "RF_{op}");
  text(`Result:- The HL-93 inventory rating factor is ${q.hl93.inventory.rf.toFixed(2)} and the operating rating factor is ${q.hl93.operating.rf.toFixed(2)}, each truncated to two decimals (BRM 1.14).`);

  lines.push(...ratingTableLines(q, `${num(i.fws, 2)} psf`));
  return lines;
}

const RF_NOTE = "Rating factor:- RF = (C − γDC·DC − γDW·DW ± γP·P) / (γL·(LL + IM)) (MBE Eq. 6A.4.2.1-1). At the strength limit states the capacity is C = φc·φs·φRn (MBE Eq. 6A.4.2.1-3).";

type Summary = Pick<LrfrResult, "settings" | "hl93" | "ratings" | "posting" | "color">;

/** The rating's chapter end, shared by every rated design: each vehicle's rating, the posting and color code, and the values for CDOT's LRFR Rating Summary Sheet. */
export function ratingTableLines(q: Summary, wearing: string): Line[] {
  const lines: Line[] = [];
  const text = (t: string, style?: "heading" | "subheading" | "note") => lines.push({ text: t, ...(style ? { style } : {}) });
  const s = q.settings;
  text("Legal, specialized hauling, emergency and permit vehicles (MBE 6A.4.4, 6A.4.5; BRM 1.2)", "subheading");
  lines.push({
    region: textTable(
      [{ title: "Vehicle", x: 4 }, { title: ["Weight", "(tons)"], x: 170, anchor: "end" }, { title: "γL", x: 215, anchor: "end" }, { title: "RF", x: 260, anchor: "end" }, { title: ["Rating", "(tons)"], x: 320, anchor: "end" }, { title: "Controls", x: 335 }],
      q.ratings.map((v) => [v.name, v.tons === null ? "—" : num(v.tons, 2), num(v.gammaL, 2), num(trunc(v.rf.rf, 2), 2), v.ratingTons === null ? "—" : num(v.ratingTons, 1), v.rf.at ? `${v.rf.at}, ${v.rf.limit.replace("Strength, ", "")}` : `${v.rf.girder}, span ${v.rf.span + 1}, ${num(v.rf.x, 1)} ft, ${v.rf.limit.replace("Strength, ", "")}`]),
      680,
    ),
  });

  text("Posting (BRM 1.15) and color code (BRM 1.16)", "subheading");
  if (q.posting.length)
    lines.push({
      region: textTable(
        [{ title: "Vehicle", x: 4 }, { title: ["Rating", "(tons)"], x: 200, anchor: "end" }, { title: ["Limit", "(tons)"], x: 270, anchor: "end" }, { title: "Posting", x: 290 }],
        q.posting.map((p) => [p.name, num(p.tons, 1), p.limit === null ? "—" : num(p.limit, 2), `${p.action[0].toUpperCase()}${p.action.slice(1)}`]),
        620,
      ),
    });
  text(`Color code:- The overload color code is ${q.color.code}. On the interior members the Colorado permit truck rates at ${num(q.color.permitTons, 1)} tons and the modified tandem at ${num(q.color.tandemTons, 1)} tons (BRM 1.16, Table 1-7).`);

  text("For the LRFR Rating Summary Sheet (CDOT Form 1187a)", "subheading");
  const by = (name: string) => q.ratings.find((v) => v.name === name);
  const tons = (name: string) => {
    const v = by(name);
    return v?.ratingTons === null || v === undefined ? "—" : num(v.ratingTons, 1);
  };
  const legal = s.route === "interstate" ? ["Interstate Type 3", "Interstate Type 3S2", "Interstate Type 3-2"] : ["CO Type 3", "CO Type 3S2", "CO Type 3-2"];
  lines.push({
    region: textTable(
      [{ title: "Item", x: 4 }, { title: "Rating", x: 300, anchor: "end" }],
      [
        ["HL-93 inventory (RF)", num(q.hl93.inventory.rf, 2)],
        ["HL-93 operating (RF)", num(q.hl93.operating.rf, 2)],
        [`Legal loads (${s.route === "interstate" ? "Interstate" : "Colorado"}): Type 3, 3S2, 3-2 (tons)`, legal.map(tons).join(", ")],
        ["NRL, SU4, SU5, SU6, SU7 (tons)", ["NRL", "SU4", "SU5", "CO SU6", "CO SU7"].map(tons).join(", ")],
        ["EV2, EV3 (tons)", ["EV2", "EV3"].map(tons).join(", ")],
        ["Permit truck, Modified Tandem (tons)", ["CO Permit", "CO Mod Tandem"].map(tons).join(", ")],
        ["Distribution for legal and permit vehicles", s.lanes === "multi" ? "Multi-lane" : "Single lane"],
        ["Wearing surface (DW)", wearing],
      ],
      420,
    ),
  });
  return lines;
}

/** The factors' part of a rating chapter, shared by every rated design. */
export function ratingFactorLines(q: Pick<LrfrResult, "settings" | "factors">, intro: string, loads?: string): Line[] {
  const lines: Line[] = [];
  const text = (t: string, style?: "heading" | "subheading" | "note") => lines.push({ text: t, ...(style ? { style } : {}) });
  const m = (math: string, ref?: string) => lines.push({ math, ...(ref ? { ref } : {}) });
  const f = q.factors;
  const s = q.settings;
  text("LOAD RATING (LRFR)", "heading");
  text(intro);
  if (loads) text(loads);
  text("Factors", "subheading");
  m(`\\varphi_c\\coloneq ${num(f.phiC)}`, `Condition: ${s.condition} (MBE Table 6A.4.2.3-1; new bridges 1.0, BRM 15-6)`);
  m(`\\varphi_s\\coloneq ${num(f.phiS)}`, "System, MBE Table 6A.4.2.4-1");
  m("\\varphi_{cs}\\coloneq\\max\\left(0.85,\\varphi_c\\cdot\\varphi_s\\right)=", "MBE Eq. 6A.4.2.1-3; for shear φs = 1.0 (MBE C6A.4.2.4)");
  m(`\\gamma_{L}\\coloneq ${num(f.gLegal, 3)}`, `Legal loads, ADTT ${s.adtt ?? "unknown"} (MBE ${s.edition} ed. Table 6A.4.4.2.3a-1)`);
  m(`\\gamma_{P}\\coloneq ${num(f.gPermit, 3)}`, "Routine permit, unlimited crossings, mixed with traffic, by its weight ratio: the CO Permit's 2.5 kip/ft shown, the Modified Tandem (over 3.0) its own (MBE 3rd ed. Table 6A.4.5.4.2a-1, BRM 1.4 X)");
  text(RF_NOTE, "note");
  return lines;
}
