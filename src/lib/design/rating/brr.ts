import { MAX_DECIMALS, showNum } from "../calc-style";
import { EP, Ec, finalTension, legalLanes, ratingAsphalt, ruptureModulus, tensionIgnored, type DtInputs, type DtRating } from "./double-tee";
import { CDOT_VEHICLES } from "./vehicles";

// AASHTOWare BrR: the input sheet (every value in BrR's entry order, to model the bridge for its one
// confirming run) and the comparison of BrR's rating table, pasted back, with ALLCON's results.

const f = (v: number, d = MAX_DECIMALS) => showNum(v, d);
/** A load in klf as BrR takes it: a plain decimal, never powers of ten (0.035, not 3.5×10⁻²). */
const klf = (v: number) => String(+v.toFixed(4));
const ftin = (ft: number) => {
  const whole = Math.floor(ft + 1e-9);
  const inch = Math.round((ft - whole) * 12 * 8) / 8;
  return inch >= 12 ? `${whole + 1}'-0"` : `${whole}'-${inch}"`;
};

export type BrrRow = [field: string, value: string, note: string];
export type BrrGroup = { title: string; rows: BrrRow[] };

/** The BrR input sheet: LFD, girder system, prestress by force and eccentricity. */
export function brrInputSheet(i: DtInputs, r: DtRating): BrrGroup[] {
  const u = i.units;
  const m = i.materials;
  const ld = i.loads;
  const deck = i.deck.present ? i.deck : null;
  const sw = ld.sidewalks.length > 0;
  const mountable = r.ped.mountable;
  const G = r.geo;
  const s = r.solve;
  const harp = i.prestress.mode === "known" ? (i.prestress.harp ?? null) : null;
  const ovh =((i.structureLength - i.span) / 2) * 12;
  const first = G.units[0];
  const last = G.units[G.units.length - 1];
  const totalW = u.layout ? last.x + last.bf / 2 + first.bf / 2 : last.x + first.edge + last.edge; // in, edge to edge
  const shapes: { bf: number; ss: number; girders: string[] }[] = [];
  G.units.forEach((x, k) => {
    let o = shapes.find((sh) => Math.abs(sh.bf - x.bf) < 0.01 && Math.abs(sh.ss - x.ss) < 0.01);
    if (!o) shapes.push((o = { bf: x.bf, ss: x.ss, girders: [] }));
    o.girders.push(`G${k + 1}`);
  });
  const dfInt = r.girders.find((g) => !g.ext && !g.name.includes("("));
  const dfExt = r.girders.find((g) => g.ext && !g.name.includes("("))!;
  const dfMnt = r.girders.find((g) => g.name.includes("("));
  const hsGov = r.ratings.find((x) => x.cls === "design")!;
  const legal = r.ratings.filter((x) => x.cls === "legal");
  const rf = i.roadway.railFaceOffset;
  // A trimmed edge unit, modeled symmetric in BrR, sits this far (in) inside its stems' centerline.
  const trimShift = !u.layout && u.exteriorTrimmed && u.count > 2 ? (G.intOverhang - G.extOverhangOut) / 2 : 0;
  const travel = G.roadW - (2 * rf) / 12;

  return [
    {
      title: "1. Bridge workspace: description",
      rows: [
        ["Bridge ID / name", i.bridge.id || "—", "NBI structure number"],
        ["Description", `CDOT LFR rating. ${i.numSpans > 1 ? `(${i.numSpans}) ${ftin(i.span)} simple spans` : `${ftin(i.span)} simple span`}, (${u.count}) adjacent double tees${deck ? ` with a ${f(deck.thk)}" CIP deck` : ""}${i.prestress.mode === "back-calculate" ? ", no plans" : ""}`, "Add the rater, checker and date"],
        ["Facility carried / feature intersected", `${i.bridge.facility || "—"} / ${i.bridge.feature || "—"}`, "Inspection report"],
        ["Year built / owner", `${i.bridge.yearBuilt} / ${i.bridge.owner || "—"}`, "Inspection report"],
      ],
    },
    {
      title: "2. Components › Materials",
      rows: [
        ["Girder concrete: f′c / f′ci", `${f(m.fc)} / ${f(m.fci)} ksi`, `Ec ≈ ${f(Ec(m.fc), 0)} ksi`],
        ["Girder concrete: density for dead load / for E", `${f(ld.concPcf / 1000, 3)} / 0.145 kcf`, `${ld.concPcf === 163 ? "Dead load: reinforced precast concrete, BRM Table 1-1" : "Dead load as entered (BRM Table 1-1 gives 163 pcf for precast)"}${i.prestress.mode === "back-calculate" && ld.designPcf !== ld.concPcf ? `. The strands (P and CG, below) come from the original design at ${f(ld.designPcf)} pcf (SSHB 3.3.6); BrR rates them at this density` : ""}`],
        ...(deck ? [["Deck concrete: f′c / density", `${f(deck.fc)} ksi / ${f(deck.pcf / 1000, 3)} kcf`, `Ec ≈ ${f(Ec(deck.fc), 0)} ksi; n ≈ ${f(r.nDeck, 3)}`] as BrrRow] : []),
        ["Prestressing strand", m.strand, `f′s = ${f(m.fpu)} ksi, A = ${f(m.aps, 4)} in², ${m.lowRelaxation ? "low relaxation" : "stress-relieved"}`],
        ["Reinforcing steel", i.bridge.yearBuilt < 1954 ? "33 ksi" : "Grade 40", `No mild steel modeled in the girder; unknown bars ${i.bridge.yearBuilt < 1954 ? "before" : "after"} 1954, MBE Table 6A.5.2.2-1`],
      ],
    },
    {
      title: "3. Components › Beam shapes › PS tee beam",
      rows: [
        ["Depth (all shapes)", `${f(u.depth)} in`, "Precast only"],
        ["Flange thickness", `${f(u.flangeThk)} in`, ""],
        ["Top / bottom web thickness", `${f(u.stemTop)} / ${f(u.stemBot)} in`, ""],
        ["Fillet, horizontal / vertical", u.fillet ? `${f(u.fillet)} / ${f(u.fillet)} in` : "0 / 0 in", u.fillet ? "Under the flange, each side of each web" : "No fillets"],
        ...shapes.flatMap((sh, j): BrrRow[] => {
          const trimmed = !u.layout && u.exteriorTrimmed && (sh.girders.includes("G1") || sh.girders.includes(`G${u.count}`));
          // BrR's tee has one flange width for both sides: a trimmed unit takes the average, the same
          // area and I, and the typical section centres it on its own width (below) so the flanges meet.
          const tip = trimmed ? (G.extOverhangOut + G.intOverhang) / 2 : (sh.bf - sh.ss) / 2;
          return [
            [`Shape ${j + 1} name`, `${f(sh.bf, 2)}"W x ${f(u.depth)}"D DT`, `Used by ${sh.girders.join(", ")}; the deck is not part of the shape`],
            [`Shape ${j + 1}: distance between webs / flange tip to web centerline`, `${f(sh.ss, 2)} / ${f(tip, 2)} in`, trimmed ? `Outside flange ${f(G.extOverhangOut, 2)} in, inside ${f(G.intOverhang, 2)} in: BrR takes one value for both sides, so enter the average (same area and I)` : "Flange beyond the web centerline, both sides"],
          ];
        }),
        ["Check BrR's properties (interior / exterior)", `A = ${f(r.secInt.A, 1)} / ${f(r.secExt.A, 1)} in²; I = ${f(r.secInt.I, 0)} / ${f(r.secExt.I, 0)} in⁴; yb = ${f(r.secInt.yb, 2)} / ${f(r.secExt.yb, 2)} in`, "Precast section"],
      ],
    },
    {
      title: "4. Components › Appurtenances, PS properties, stress limits",
      rows: [
        ["Railing", `Custom rail, ${klf(ld.railKlf)} klf each side`, ""],
        ...ld.sidewalks.map((x, j): BrrRow => [`${x.curb ? "Curb" : "Sidewalk"} ${j + 1}`, `${ftin(x.width)} wide × ${f(x.thk)}" concrete`, x.curb ? "Typical section, DC2; no pedestrian load, not mountable" : "Typical section, DC2"]),
        ...(r.solve.losses
          ? ([
              ["PS properties: loss method", "AASHTO (item by item)", `SSHB 9.16.2.1, as this package; BrR computes them from the same inputs (these calculations: ${f(r.solve.losses.total)} ksi in all). Or enter ${f(r.solve.losses.total)} ksi as a lump sum`],
              ["PS properties: transfer stress ratio / time of transfer", `${m.lowRelaxation ? "0.69" : "0.63"} / 24 hr`, "Stress in the strands just after transfer, for f_cir (SSHB 9.16.2.1.2)"],
            ] as BrrRow[])
          : ([["PS properties: loss method", `Lump sum, ${f(i.options.lossLumpSum)} ksi`, "SSHB 9.16.2.2"]] as BrrRow[])),
        ["Jacking stress ratio", f(m.jackingRatio), ""],
        tensionIgnored(i)
          ? ["Final tension limit, girder (LFD)", "10 ksi", "Not rated, as this design was: a value high enough that tension never governs. Not a code provision; MBE 6B.5.3.3 requires the service stresses at inventory"]
          : ["Final tension limit, girder (LFD)", `${f(finalTension(i), 3)} ksi`, i.options.tensionLimit === null ? "6√f′c, SSHB 9.15.2.2 (MBE 6B.5.3.3)" : i.options.tensionLimit === 1 ? "1 ksi, as entered (not a code limit)" : "As entered"],
        ["Other LFD stress limits", `Final compression 0.6f′c = ${f(0.6 * m.fc, 2)} ksi; DL compression 0.4f′c = ${f(0.4 * m.fc, 2)} ksi${deck ? `; deck 0.4f′c = ${f(0.4 * deck.fc, 2)} ksi` : ""}`, "SSHB 9.15.2.2"],
        ["Concrete: modulus of rupture / strand modulus", `${f(ruptureModulus(m.fc), 3)} ksi / ${f(EP, 0)} ksi`, "AASHTO LRFD 5.4.2.6, 5.4.4.2"],
      ],
    },
    {
      title: "5. Superstructure definition (girder system)",
      rows: [
        ["Default analysis method", "LFD", ""],
        ["Number of spans / span length", `1 / ${f(i.span)} ft`, `${ftin(i.span)} bearing to bearing${i.numSpans > 1 ? `; one span modeled (${i.numSpans} identical simple spans)` : ""}`],
        ["Number of girders", String(u.count), "One girder line per unit"],
        ["DL1 / DL2 distribution", deck ? "Tributary area / uniformly to all girders" : "Tributary area", deck ? "DC1: girder and deck; DC2: rail, sidewalks, asphalt, utilities" : "Every dead load on the girder it sits on"],
        trimShift > 1e-9
          ? ["Girder spacing", `bays 1 and ${u.count - 1}: ${f((G.S_in - trimShift) / 12, 4)} ft; the others ${f(G.S_ft, 4)} ft; overhang ${f(G.bfExt / 2 / 12, 4)} ft each side`, `The edge units are centred on their own width (${f(G.bfExt, 2)} in), ${f(trimShift, 2)} in inside their stems' centerline, so the flanges meet and none passes the deck edge: BrR then computes the multi-beam S/D`]
          : ["Girder spacing", u.layout ? G.spacings.map((x, k) => `bay ${k + 1}: ${f(x / 12, 4)} ft`).join("; ") : `${f(G.S_ft, 4)} ft (all bays)`, "Unit centerline to unit centerline"],
        ["Skew", `${f(i.skew)}°`, ""],
        ...(r.solve.losses ? ([["Average humidity", `${f(i.options.humidity)}%`, "For the shrinkage loss (SSHB Figure 9.16.2.1.1)"]] as BrrRow[]) : []),
        ["LFD distribution factors", "Compute from typical section", "As CDOT's B-17-DL model; check them against section 7 below"],
      ],
    },
    {
      title: "6. Structure typical section",
      rows: [
        ["Deck", deck ? `${f(deck.thk)}" CIP concrete, composite` : "None", deck ? "Structural thickness: the full topping" : ""],
        ["Overall width", `${f(totalW / 12, 3)} ft = ${f(totalW, 1)} in`, `Edge to edge of the units; measured ${ftin(G.roadW)}`],
        ["Wearing surface", ratingAsphalt(ld) > 0 ? `Asphalt, ${f(ratingAsphalt(ld))} in, ${f(ld.asphaltPcf)} pcf` : "None", `${deck ? "DC2" : "DC1"}${ratingAsphalt(ld) > ld.asphalt ? `; BRM 1.1's minimum for a bare or asphalt-surfaced deck (inspected: ${f(ld.asphalt)} in)` : ""}`],
        ["Railings", `Left and right, ${klf(ld.railKlf)} klf`, deck ? "DC2" : "DC1"],
        ...(sw
          ? ([
              ["Travelway, model 1", `Curb to curb, ${f(i.roadway.curbToCurb, 3)} ft`, `Curb faces ${f(i.roadway.curbFaceOffset)}" in from each edge${r.ped.pedKlf > 0 ? "; with pedestrian load" : ""}`],
              ...(mountable ? [["Travelway, model 2", `Rail to rail, ${f(travel, 3)} ft (${f(rf)}" in from each edge)`, "Trucks on the sidewalks, no pedestrian load"] as BrrRow] : []),
            ] as BrrRow[])
          : ([["Travelway", `Between rail faces, ${f(travel, 3)} ft (${f(rf)}" in from each edge)`, `${G.NL} lane${G.NL > 1 ? "s" : ""}`]] as BrrRow[])),
      ],
    },
    {
      title: `7. Members (each girder G1–G${u.count})`,
      rows: [
        ...(deck
          ? ld.utilities.length
            ? ([["Utilities", `${klf(ld.utilities.reduce((a, x) => a + x.klf, 0) / u.count)} klf on every girder, DC2`, ld.utilities.map((x) => x.desc).join("; ")]] as BrrRow[])
            : []
          : ld.utilities.map((x): BrrRow => [`Distributed member load, G${x.unit}`, `${klf(x.klf)} klf, DC1, full length`, x.desc])),
        ...(ld.diaphragmKip ? ([["Diaphragm", `${f(ld.diaphragmKip)} kip per girder at midspan, DC1`, ""]] as BrrRow[]) : []),
        ...(sw
          ? ([
              r.ped.pedKlf > 0
                ? ["Pedestrian live load (model 1)", `${f(r.ped.pedKlf * 1000, 1)} lb/ft on every girder`, `${f(r.ped.pedPsf)} psf × ${f(r.ped.pedWidth, 2)} ft ÷ ${u.count} girders, SSHB 3.14.1.1`]
                : ["Pedestrian live load", "None", ld.sidewalks.every((x) => x.curb) ? "Curbs only, no walkway" : "Not applied to this bridge"],
            ] as BrrRow[])
          : []),
        ["Member alternative", "Prestressed concrete tee beam, schedule based", ""],
        ["Strand layout", "P and e only", `${harp ? `Harped at ${f(harp.at * 10, 1)}/10 span (standard plans)` : "Straight strands"}; the shape's strand grid isn't used`],
        ["P (jacking force), every member, exterior included", `${f(s.Pj, 3)} kip`, `${f(s.nStrands, 2)} strands × ${f(m.aps, 4)} in² × ${f(s.fpj, 1)} ksi${i.options.roundStrands && i.prestress.mode === "back-calculate" ? ", rounded down to the kip" : ""}`],
        ["CG of strands from the bottom: left end / mid span / right end", harp ? `${f(harp.end, 3)} / ${f(harp.mid, 3)} / ${f(harp.end, 3)} in` : `${f(s.cg, 3)} / ${f(s.cg, 3)} / ${f(s.cg, 3)} in`, harp ? "" : `Strands in rows of ${f(m.strandsPerRowPerStem * 2)} (${f(m.strandsPerRowPerStem)} per stem) from ${f(m.firstRow)} in, every ${f(m.rowSpacing)} in, filled from the bottom`],
        ["Overhang left / right", `${f(ovh, 1)} / ${f(ovh, 1)} in`, `Girder length ${ftin(i.structureLength)}`],
        ["LFD shear computation", i.options.checkShear ? "Compute (SSHB 9.20)" : "Ignore", i.options.checkShear ? "" : "BRM 1.4(O)"],
        ...(dfInt ? ([[`LFD DF, interior`, `Single ${f(dfInt.dfSingle, 3)}; multi ${f(dfInt.dfMulti, 3)}`, r.condition.alone ? "As inspected, joints failed: enter as an override" : r.df.int.method === "sd" ? "SSHB 3.23.4.3, multi-beam S/D: Compute from typical section, as CDOT's B-17-DL model. BrR's torsion constant J differs from the hand calc's, so its value differs a little: state the difference" : "SSHB Table 3.23.1: BrR's computed value should match"]] as BrrRow[]) : []),
        [`LFD DF, exterior (G1, G${u.count})${mountable ? ", model 1" : ""}`, `Single ${f(dfExt.dfSingle, 3)}; multi ${f(dfExt.dfMulti, 3)}`, r.condition.alone ? "As inspected, joints failed: enter as an override" : r.df.ext.method === "sd" ? "S/D as the interior units, with S the unit's own width (SSHB 3.23.4.3): Compute from typical section, as B-17-DL" : "Lever rule: BrR's computed value should match"],
        ...(dfMnt ? ([[`LFD DF, exterior, model 2`, `Single ${f(dfMnt.dfSingle, 3)}; multi ${f(dfMnt.dfMulti, 3)}`, r.condition.alone ? "As inspected, joints failed: enter as an override" : "Lever rule, wheel 2 ft from the rail"]] as BrrRow[]) : []),
        ...(r.condition.alone
          ? ([["LFD DF by girder, as inspected", r.girders.filter((g) => !g.name.includes("(")).map((g) => `${g.name} ${f(g.dfSingle, 2)}/${f(g.dfMulti, 2)}`).join("; "), "Single/multi; each unit carries the wheels on it"]] as BrrRow[])
          : []),
      ],
    },
    ...(r.condition.units.length
      ? [
          {
            title: "7a. Condition, as inspected (MBE 6.1.2)",
            rows: r.condition.units.map((c): BrrRow => [
              `${c.g}`,
              `Mn ${f(c.intact.Mn, 1)} → ${f(c.inspected.Mn, 1)} kip·ft at ${f(c.at, 2)} ft; A*s ${f(c.intact.As, 3)} → ${f(c.inspected.As, 3)} in²`,
              `${c.inspected.As < c.intact.As ? `Force ${f((s.Pj * c.inspected.As) / c.intact.As, 1)} kip on this girder${c.zone ? ` from ${f(Math.max(0, c.zone.from - r.condition.ldDev), 2)} to ${f(Math.min(i.span, c.zone.to + r.condition.ldDev), 2)} ft` : ""}` : "Force unchanged"}${c.topLoss > 0 ? `; flange ${f(c.topLoss, 2)} in thinner` : ""}${c.factor < 1 ? `; judgment factor ${f(c.factor, 2)}: BrR's LFR has none, so match this Mn by hand` : ""}`,
            ]),
          },
        ]
      : []),
    {
      title: "8. Run and check",
      rows: [
        ["Vehicles", CDOT_VEHICLES.map((v) => v.name).join(", "), `Legal and permit: ${legalLanes(i)}-lane DF (BRM ${i.bridge.yearBuilt > 1985 ? "1.3(C)" : legalLanes(i) === "single" ? "1.3(D)" : "1.3"})`],
        [`Expected HS-20 inventory RF (${hsGov.govInv.g})`, f(hsGov.govInv.inv.inv, 3), r.condition.active
          ? "As inspected; the intact bridge rates at least 1.00"
          : i.prestress.mode === "back-calculate" && hsGov.govInv.inv.inv < 1 && ld.designPcf < ld.concPcf
            ? `Below 1.00: the strands meet the original design's conditions at ${f(ld.designPcf)} pcf (${f(r.solve.govRF, 3)} while solving) and are rated at ${f(ld.concPcf)} pcf (BRM Table 1-1)${r.original.devCompare && r.original.devCompare.withOriginal - r.original.devCompare.rated > 5e-4 ? ", with the 1.6 development multiplier (SSHB 9.28.1) the design didn't have" : ""}, in today's distribution. Don't add strands`
          : i.prestress.mode === "back-calculate" && r.original.devCompare && r.original.devCompare.withOriginal - r.original.devCompare.rated > 5e-4
            ? `Below the design's ${f(r.original.devCompare.withOriginal, 3)}: the 1.6 development multiplier (SSHB 9.28.1, 17th Edition errata) the design didn't have`
            : i.prestress.mode === "back-calculate"
              ? hsGov.govInv.inv.inv < 1
                ? `Below 1.00 from what has changed since the design (such as an overlay left out of the solve); the strands meet the design's conditions under its loads (${f(r.solve.govRF, 3)} while solving). Don't add strands`
                : "The strands meet the design's conditions"
              : ""],
        ["Expected legal operating ratings", legal.map((x) => `${x.name} ${f(x.oprTons, 1)} T`).join(" / "), "BrR's, for comparison"],
        ["Finally", "Compare the BrR ratings and distribution factors with these calculations", "Report each difference as it is; the package explains those of 3% or more"],
      ],
    },
  ];
}

// --- the comparison ----------------------------------------------------------------------------------

/**
 * There is no pass mark: each difference is reported as it is. Differences this large or larger get a
 * reason under the table (a known difference between the two methods, or what to check in BrR).
 */
export const BRR_NOTE_AT = 0.03;

/**
 * Why BrR's rating differs from ours, where it's a known difference: "ped" — BrR applies the pedestrian
 * load as part of the live load, so it is multiplied by the rating factor with the truck (MBE Eq.
 * 6B.4.1-1 with L including SSHB 3.14's sidewalk load), where these calculations apply it once at its
 * full value. `scaled` is our rating with the pedestrian load scaled the same way. "other" — no known
 * difference explains it.
 */
export type BrrReason = { kind: "ped"; scaled: number } | { kind: "other" };

const norm = (s: string) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES: Record<string, string> = {
  hs20: "HS-20", hs2044: "HS-20", ms18: "HS-20",
  type3: "CO Type 3", cotype3: "CO Type 3", type3co: "CO Type 3", colorado3: "CO Type 3",
  type3s2: "CO Type 3S2", cotype3s2: "CO Type 3S2", type3s2co: "CO Type 3S2",
  type32: "CO Type 3-2", cotype32: "CO Type 3-2", type32co: "CO Type 3-2",
  su4: "SU4", su5: "SU5", su6: "CO SU6", cosu6: "CO SU6", su7: "CO SU7", cosu7: "CO SU7",
  nrl: "NRL", ev2: "EV2", ev3: "EV3",
  permit: "CO Permit", copermit: "CO Permit", permittruck: "CO Permit",
  modtandem: "CO Mod Tandem", comodtandem: "CO Mod Tandem", modifiedtandem: "CO Mod Tandem",
};

/** A vehicle name as BrR writes it, matched to one of ours. */
export function matchVehicle(name: string, names: string[]) {
  const n = norm(name);
  if (!n) return null;
  const exact = names.find((x) => norm(x) === n);
  if (exact) return exact;
  if (ALIASES[n]) return ALIASES[n];
  const key = Object.keys(ALIASES)
    .sort((a, b) => b.length - a.length)
    .find((k) => n.includes(k));
  return key ? ALIASES[key] : null;
}

export type BrrRowIn = { vehicle: string; level: string; rf: number | null; tons: number | null; girder: string };

/** BrR's rating table as pasted (tab-separated, copied from BrR or Excel) or CSV, with a header row. */
export function parseBrrTable(text: string): BrrRowIn[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() && !/^\s*#/.test(l));
  if (!lines.length) return [];
  const delim = lines[0].includes("\t") ? "\t" : ",";
  const split = (line: string) => {
    if (delim === "\t") return line.split("\t").map((s) => s.trim());
    const out: string[] = [];
    let cur = "";
    let q = false;
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === "," && !q) {
        out.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };
  const head = split(lines[0]).map((h) => h.toLowerCase());
  const col = (re: RegExp) => head.findIndex((h) => re.test(h));
  const c = { veh: col(/vehicle|live\s*load(?!\s*type)|truck/), lvl: col(/level|rating\s*type/), rf: col(/^rf$|^brr\s*rf|rating\s*factor|^rf\b/), tons: col(/ton/), gir: col(/girder|member/) };
  if (c.veh < 0) throw new Error("BrR's table needs a Vehicle (or Live Load) column in its header row.");
  if (c.rf < 0 && c.tons < 0) throw new Error("BrR's table needs a Rating Factor or Tons column.");
  return lines.slice(1).map((l) => {
    const r = split(l);
    const num = (k: number) => (k >= 0 && r[k] !== undefined && r[k] !== "" && !isNaN(+r[k]) ? +r[k] : null);
    return { vehicle: r[c.veh] ?? "", level: c.lvl >= 0 ? r[c.lvl] ?? "" : "", rf: num(c.rf), tons: num(c.tons), girder: c.gir >= 0 ? r[c.gir] ?? "" : "" };
  });
}

/** A girder name as BrR writes it (G5, 5, Girder 5, or BrR's letters GA, GB, …) as ours. */
const girderKey = (s: string) =>
  (s || "")
    .toUpperCase()
    .trim()
    .replace(/^GIRDER\s*/, "G")
    .replace(/^(\d+)$/, "G$1")
    .replace(/^G([A-Z])$/, (_, L: string) => `G${L.charCodeAt(0) - 64}`);

export type BrrComparisonRow =
  | { vehicle: string; unmatched: true; why?: string }
  | { vehicle: string; unmatched: false; name: string; level: "Inventory" | "Operating"; girder: string; ours: number; brr: number; brrTons: number; diff: number; reason: BrrReason | null };

/**
 * The reason for a difference of BRR_NOTE_AT or more. Our rating with the pedestrian load scaled like
 * the truck: RF = (C − A1·D) / (A2·(L + ped)) instead of (C − A1·D − A2·ped) / (A2·L), i.e. with p =
 * ped / L, (ours + p) / (1 + p): above ours below a rating factor of 1, below ours above it. It
 * explains the difference when it moves toward BrR's and lands at least halfway there, or leaves less
 * than BRR_NOTE_AT (a smaller difference of another kind can sit on top, as on a girder with no
 * pedestrians).
 */
function reasonFor(r: DtRating, name: string, girder: string, ours: number, brr: number): BrrReason | null {
  if (Math.abs((brr - ours) / ours) < BRR_NOTE_AT) return null;
  const m = r.midspan.find((x) => x.name === name)?.per.find((q) => q.g === girder);
  if (m && m.ped > 0 && m.LL > 0) {
    const p = m.ped / m.LL;
    const scaled = (ours + p) / (1 + p);
    const toward = Math.sign(scaled - ours) === Math.sign(brr - ours);
    const halfway = Math.abs(brr - scaled) <= Math.abs(brr - ours) / 2;
    const rest = Math.abs((brr - scaled) / scaled) < BRR_NOTE_AT;
    if (toward && (halfway || rest)) return { kind: "ped", scaled };
  }
  return { kind: "other" };
}

/** BrR's ratings beside ALLCON's: each row against the same girder when BrR names one, else ALLCON's governing girder. */
export function compareBrr(r: DtRating, text: string) {
  const names = r.ratings.map((x) => x.name);
  const rows: BrrComparisonRow[] = [];
  for (const b of parseBrrTable(text)) {
    const v = matchVehicle(b.vehicle, names);
    const rt = v ? r.ratings.find((x) => x.name === v) : null;
    if (!v || !rt) {
      rows.push({ vehicle: b.vehicle, unmatched: true });
      continue;
    }
    const level = /inv/i.test(b.level) ? "Inventory" : /op/i.test(b.level) ? "Operating" : rt.cls === "design" ? null : "Operating";
    if (!level) {
      rows.push({ vehicle: b.vehicle, unmatched: true, why: "An HS-20 row needs its level (Inventory or Operating)" });
      continue;
    }
    if (b.rf === null && b.tons === null) continue;
    const brr = b.rf !== null ? b.rf : b.tons! / rt.tons;
    const key = girderKey(b.girder);
    // The girder's lower case: with mountable sidewalks, curb to curb or trucks on the sidewalk (BrR's two runs, merged).
    const cases = rt.per.filter((x) => x.g === key || x.g.startsWith(`${key} (`));
    const rfOf = (x: (typeof rt.per)[number]) => (level === "Inventory" ? x.inv.inv : x.opr.opr);
    const p = cases.length ? cases.reduce((a, c) => (rfOf(c) < rfOf(a) ? c : a)) : null;
    const ours = p ? rfOf(p) : level === "Inventory" ? rt.govInv.inv.inv : rt.govOpr.opr.opr;
    const girder = p ? p.g : level === "Inventory" ? rt.govInv.g : rt.govOpr.g;
    const diff = (brr - ours) / ours;
    rows.push({ vehicle: b.vehicle, unmatched: false, name: v, level, girder, ours, brr, brrTons: brr * rt.tons, diff, reason: reasonFor(r, v, girder, ours, brr) });
  }
  const done = rows.filter((x): x is Extract<BrrComparisonRow, { unmatched: false }> => !x.unmatched);
  // The governing (lowest) HS-20 inventory among BrR's rows.
  const hsInv = done.filter((x) => x.name === "HS-20" && x.level === "Inventory").reduce<(typeof done)[number] | null>((a, x) => (!a || x.brr < a.brr ? x : a), null);
  const largest = done.reduce<(typeof done)[number] | null>((a, x) => (!a || Math.abs(x.diff) > Math.abs(a.diff) ? x : a), null);
  return { rows, done, hsInv, largest, noted: done.filter((x) => x.reason).length };
}

export type BrrDfRow = { key: keyof DtInputs["brrDf"]; label: string; ours: number; brr: number; diff: number; reason: BrrReason | null };

/**
 * BrR's moment distribution factors beside ALLCON's, each difference as it is (a rating package checks
 * its hand-calculated factors against BrR's before using BrR's). Interior: the typical interior girder;
 * exterior: curb to curb (with sidewalks, the pedestrian model).
 */
export function compareBrrDf(i: DtInputs, r: DtRating): BrrDfRow[] {
  // Interior: the most heavily loaded interior girder (the one that governs). Exterior: the case BrR's
  // value stands for, curb to curb or, where it is modeled in one run, trucks on the sidewalk.
  const ints = r.girders.filter((g) => !g.ext && !g.name.includes("("));
  const int = ints.length ? ints.reduce((a, g) => (g.dfMulti > a.dfMulti ? g : a)) : undefined;
  const exts = r.girders.filter((g) => g.ext && g.i === 1);
  const extBrr = i.brrDf.extMulti ?? i.brrDf.extSingle;
  const ext = extBrr === null || exts.length < 2 ? exts.find((g) => !g.name.includes("("))! : exts.reduce((a, g) => (Math.abs(g.dfMulti - extBrr) < Math.abs(a.dfMulti - extBrr) ? g : a));
  const extCase = ext.name.includes("(") ? ", trucks on the sidewalk" : "";
  const intName = int ? ` (${int.name})` : "";
  const ours: Record<keyof DtInputs["brrDf"], [string, number | undefined]> = {
    intSingle: [`Interior${intName}, one lane`, int?.dfSingle],
    intMulti: [`Interior${intName}, two or more lanes`, int?.dfMulti],
    extSingle: [`Exterior${extCase}, one lane`, ext.dfSingle],
    extMulti: [`Exterior${extCase}, two or more lanes`, ext.dfMulti],
  };
  return (Object.keys(ours) as (keyof DtInputs["brrDf"])[]).flatMap((key) => {
    const brr = i.brrDf[key];
    const [label, v] = ours[key];
    if (brr === null || v === undefined) return [];
    const diff = (brr - v) / v;
    return [{ key, label, ours: v, brr, diff, reason: Math.abs(diff) >= BRR_NOTE_AT ? ({ kind: "other" } as const) : null }];
  });
}

/** A blank table to fill from BrR, with ALLCON's values for reference. */
export function brrTemplate(r: DtRating) {
  const lines = ["Vehicle\tLevel\tRating Factor\tGirder"];
  for (const x of r.ratings) {
    if (x.cls === "design") lines.push(`${x.name}\tInventory\t\t`);
    lines.push(`${x.name}\tOperating\t\t`);
  }
  return lines.join("\n");
}
