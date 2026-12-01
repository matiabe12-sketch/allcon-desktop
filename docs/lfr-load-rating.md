# LFR Load Rating — spec (approved)

A load rating tool under Superstructures that runs the rating analysis the way AASHTOWare BrR does:
every vehicle moved across the span, rating factors at every point of interest for strength and
service, inventory and operating, the controlling result and the posting check. It starts with
simple-span precast prestressed double-tee bridges without plans, where the prestress is
back-calculated (CDOT BRM 1.7.2(A)), and grows to other precast types. Approved 2026-11-06; see
"Decisions taken" at the end.

> **House rule.** allcon's design tools are AASHTO LRFD only, with no state DOT rules unless the owner
> asks. This tool is Load Factor Rating (the AASHTO Standard Specifications, 17th ed., and the MBE's
> Section 6B) with CDOT's Bridge Rating Manual (BRM) rules, at the owner's request (2026-11-06). The
> CDOT rules are kept together in one agency setting (section 7).

> **Article numbers** below are as I know them; I can't open the Standard Specifications, the MBE or
> the BRM here. They're checked against your copies before the calc package cites them.

## 1. The principle

- **ALLCON does the analysis; BrR is the check, unless CDOT accepts ALLCON's output.** CDOT's
  submittals include the BrR output and model. ALLCON computes the
  same ratings and does the iterating; BrR becomes one confirming run from ALLCON's BrR input sheet,
  and its results are pasted back for a side-by-side comparison.
- **The same method choices as BrR**, found by benchmarking against BrR's own reports (section 8), as
  the girder check was against PGSuper.
- **Every assumed value is flagged with its source** (sketch, inspection report, BRM default table,
  engineering judgment), as in yesterday's bridge files.

## 2. Scope

**First:** simple-span precast prestressed double-tee units, side by side, with or without a
composite deck or topping; one or more identical simple spans; skew; sidewalks; straight strands.
The prestress is either:
- **back-calculated** (no plans): the force that makes the HS-20 inventory rating factor exactly 1.0
  (BRM 1.7.2(A)), modeled in BrR by force and eccentricity; or
- **known**: strands by row, or a force and eccentricity, from plans or shop drawings.

**Later, each validated before it's called done:** precast I-girders and box beams, prestressed
slabs; LRFR (MBE Section 6A), which reuses ALLCON's LRFD girder engine (already benchmarked against
PGSuper); a BrR XML import file.

**Not planned:** steel, continuous spans, culverts, timber: BrR's other modules.

## 3. Inputs

From the inspection sketch and report, one design per bridge (yesterday's bridge files map onto
these field by field):

- **Bridge:** structure number, facility, feature, owner, year built, NBI superstructure code,
  inspection date, rater and checker.
- **Layout:** span (bearing to bearing), structure length, number of spans, skew.
- **Units:** count; each unit's flange width and thickness, stem count, stem depth, top and bottom stem
  widths, stem spacing (uniform or per unit), trimmed exterior flanges.
- **Deck or topping:** thickness, f′c, unit weight; composite or not.
- **Roadway:** rail and curb positions, travelway width, sidewalks (width, thickness, mountable or not).
- **Loads:** rails (or rail components), sidewalks, asphalt (and whether it's in place when the force
  is solved), utilities (weight and the girder carrying each), diaphragms.
- **Materials:** f′c, strand type, grade and area, by the BRM's table for the year built unless known.
- **Prestress:** back-calculated (the strand centroid assumption, whole strands or not), or known.
- **Condition** (MBE 6.1.2), rated on the section as inspected; the prestress is still
  back-calculated on the intact bridge with the original distribution, so damage never adds strands.
  Per unit: broken or missing strands, exposed strands with a % area loss, concrete lost from the
  top, all over a zone (or the whole span), the strands a development length past each end of it
  (SSHB 9.28); and a judgment factor on the capacity, which needs its reason. For the bridge: failed
  joints, where each unit carries the wheels that fit on it (the lever rule with a hinge at every
  joint; a wheel on a joint counts half to each unit). The strand centroid stays the intact one. The
  results and the calc package show the ratings as designed beside as inspected, and the BrR sheet
  gives the reduced force and the distribution factors to enter as overrides. Reading the SIA keeps
  its element table (decks and top flanges, prestressed girders, wearing surface, general notes, with
  their defects' condition-state quantities), the structure and inspection notes, and the
  maintenance items beside these inputs, the inspector's words with tags pointing at strands, joints
  and impact. None of it sets an input: quantities don't say which strands, and a seam over a joint
  doesn't show a failed joint.
- **Options:** the interior distribution method (by the deck, the default: SSHB Table 3.23.1 under a
  composite deck, the multi-beam S/D of 3.23.4.3 without one, its J solved on the unit's shape by
  finite elements in `torsion.ts`; or either one chosen),
  distribution factor overrides (as BrR allows), the tension limit, whether shear is checked.

## 4. The analysis (as BrR does it)

1. **Sections** per unit, interior and exterior: non-composite, and composite with the deck
   transformed.
2. **Dead loads by stage:** the girder, deck and diaphragms on the girder (DC1); rails, sidewalks,
   asphalt and utilities on the composite section, shared by all girders or assigned to one. Unit
   weights per BRM Table 1-1: reinforced precast concrete 163 pcf (the default; a bridge file or plans
   may give their own), cast-in-place 150 pcf, asphalt 146.67 pcf. The moduli use 145 pcf. A
   back-calculation designs the girders at 150 pcf, the unit weight of reinforced concrete in the
   Standard Specifications they were designed to (SSHB 3.3.6; the 1982 CDOH double-tee standard's
   tabulated forces only work at 150), and rates them at 163: the designer's assumption set the
   strands, CDOT's unit weight is what they carry (as CDOT's B-17-DL example rates a 1984 double-tee
   designed from plans at 163).
3. **Points of interest:** the bearings, tenth points, transfer length and debond ends, the critical
   section for shear (when shear is checked).
4. **Live load:** each vehicle moved along the span in both directions in small steps, by influence
   lines at every point (moment and shear), wheel lines on the girder by its distribution factor:
   - HS-20 truck or lane load, whichever governs (SSHB 3.7);
   - the agency's legal, specialized hauling, emergency and permit vehicles;
   - impact I = 50/(L + 125) ≤ 0.30 (SSHB 3.8.2.1);
   - pedestrian load on sidewalks (SSHB 3.14), with CDOT's two models (trucks curb to curb with
     pedestrians; trucks on a mountable sidewalk without), the worse governing.
5. **Distribution factors:** design lanes on the roadway between the curbs (SSHB 3.6.2, 3.6.3: 12 ft
   lanes, two on a 20 to 24 ft roadway, as BrR counts them); interior by SSHB Table 3.23.1 or 3.23.4.3; S/D capped at 1.0; the lever rule (BRM 1.3(E)) for interior units outside the formulas' range (√(I/J) > 5 or skew > 45° for S/D, S over 14 or 10 ft for the table); exterior by the lever rule
   (wheel 2 ft from the rail or curb face, trucks 12 ft center to center, BRM 1.3(F)); or the rater's overrides.
6. **Prestress:** losses item by item by default (SSHB 9.16.2.1: shrinkage 17 − 0.150RH ksi,
   elastic shortening (Es/Eci)fcir, creep 12fcir − 7fcds, relaxation by strand type), on the typical
   interior unit at midspan, with the mean annual humidity (55% by default); or the lump sum of
   9.16.2.2, which bridge files and the 1982 standard keep. For bridges built by 1976 the calc package
   shows the 1973 estimate (Art. 1.6.7(B)) beside it. The effective prestress is checked against
   0.5 f′s, the limit for Eq. 9-17 (SSHB 9.17.4.1); below it, f*su is found by strain compatibility
   (fse/Es + the concrete's decompression + 0.003(d − c)/c, on the PCI Design Handbook's curves for
   250 and 270 ksi strand) and the lower of the two is used, at every point. Transfer and development
   (SSHB 9.27–9.28; development 1.6(f*su − ⅔fse)D, 17th Edition errata).
7. **Capacity at every point:**
   - flexure, SSHB 9.17 (fps by Eq. 9-17; rectangular or flanged), φ = 1.0; maximum steel, 9.18.1;
   - shear, SSHB 9.20 (Vci, Vcw, Vs), unless waived (BRM 1.4(O)); the tool warns when the waiver
     doesn't apply: built after 2001 (1.4(M)), superstructure condition under 5, or visible shear distress;
   - service stresses at the girder's top and bottom, and the strand stress.
8. **Rating factors** (MBE 6B.4.1 and 6B.5.3) at every point, for every vehicle and girder:
   - strength: RF = (φRn − A1·D) / (A2·L(1 + I)), A1 = 1.3, A2 = 2.17 inventory and 1.3 operating;
   - prestressed concrete at service, inventory: concrete tension, concrete compression (with all
     loads, and with live load plus half the dead load and prestress), strand stress; operating:
     strand stress (MBE 6B.5.3.3);
   - the controlling factor per vehicle: the lowest over every point, girder and check, with where it
     occurs; tons = RF × the vehicle's weight.
9. **Posting** by CDOT BRM 1.15.1: the Colorado legal trucks, SU4 to SU7 (not posted when the NRL
   rates 40 T or more) and the emergency vehicles within 1 mile of an Interstate; the 95% rule; none
   posted at or above its weight limit (Tables 1-4 to 1-6, SU6 and SU7 at the Colorado Bridge
   Formula's 33 and 35 T); any legal load under 0.3 restricts all legal loads; tons truncated.
   Interstate routes (their own legal trucks and limits) aren't modeled.

## 5. Back-calculating the prestress (no plans)

- The strands (at the assumed centroid) are the fewest that meet every condition of the original
  design, by the same full analysis over the points of interest (not a midspan hand check):
  - strength flexure: the design vehicle rates at least 1.0 at inventory;
  - the cracking moment (BRM 1.7.2);
  - the design's service tension: 6√f′c at the bottom under the design vehicle (SSHB 9.15.2.2; the
    1973 Specifications' Art. 1.6.6(B)(2) is the same), with the losses chosen (today's method);
  - minimum steel: φMn ≥ 1.2 M*cr, or 1.33 times the factored moment (SSHB 9.18.2.1, 9.18.2.2; 1973
    Art. 1.6.10(B)).
  Strands are added a quarter at a time, since more strands also raise their centroid and a condition
  such as tension can improve and then worsen; one the stems can't meet is flagged. The calc package
  states which condition set the strands.
- Release (SSHB 9.15.2.1) is checked as a flag, not a constraint: top tension ≤ 7.5√f′ci and bottom
  compression ≤ 0.60 f′ci just after transfer. Exceeding them means the original likely had harped or
  debonded strands or another layout.
- The rating: tension at 6√f′c at inventory (MBE 6B.5.3.3 requires the service stresses); minimum
  steel by MBE 6B.5.3.3's k factor (the owner's option, applied), φMn scaled by the larger of
  φMn/(1.2 M*cr) and φMn/(1.33 Mu) where φMn < 1.2 M*cr; shear waived per BRM 1.4(O) where allowed.
  Not rating tension (or a 1 ksi limit) remains an option for designs rated that way, stated as not
  a code provision.
- Options, as in yesterday's files: whole strands (the jacking force rounded down to the kip) or the
  exact force; the asphalt in place or removed while solving (removed by default since Nov 2026,
  below).
- **The original design, by the rules of its time** (taken from the year built):
  - the design vehicle by BRM 1.7.2(A): H20 before 1944, HS20 to 1993, HS25 from 1994 to 2001
    (truck and lane at 1.25 × HS20); from 2002 the bridge is LRFD (HL-93) and isn't back-calculated;
  - strand development without the 1.6 multiplier in every era. FHWA required it from October 1988
    (SSHB 9.28.1 carries it in the 17th Edition errata), but a bridge designed without it has fewer
    strands than a back-calculation with it gives, so it is left out, on the safe side;
  - interior units of a multi-beam deck (no composite deck) by the rule of the era (dates from the
    Alaska DOT report FHWA-AK-RD-04-03, Section 1.1): built to 1977, the slab rule of the 9th to 11th
    Editions, each wheel over E = 4 + 0.06L ≤ 7 ft; 1978 to 1986, the 12th Edition's formula (NCHRP
    Report 83), (12NL + 9)/Ng over D = 5 + NL/10 + (3 − 2NL/7)(1 − C/3)² (C ≤ 3) or 5 + NL/10, with
    K = √(EI/2GJ) (no deck slab); from 1987, today's S/D (NCHRP Report 287, 1986; in the 16th Edition
    at the latest, the adopting edition not established). Under a composite deck the table (S/5.5)
    is the same in every era since 1973. The rating uses today's factors;
  - the strand stress at ultimate of the current Specifications (γ*/β1): the 1973 form, with 0.5,
    isn't dated, and today's gives the original strands a little less stress.
- **Multi-beam S/D for every vehicle:** SSHB 3.23.4.3 gives one fraction, with NL the bridge's design
  lanes, whatever the lanes loaded, so the legal and permit vehicles use it too (no single-lane S/D).
- **Legal and permit vehicles' lanes:** the multi-lane factor for a bridge built after 1985 (BRM
  1.3(C)); for one built in 1985 or earlier the rater may choose the single-lane factor (BRM 1.3(D)).
- **The rating uses today's rules** (BRM 1.3): development with the 1.6 multiplier. A design made
  without it can rate below 1.0 near the ends; the calc package and the editor show HS-20 with the
  design's development length beside the rating.
- Reported: the force and strand centroid to enter in BrR, the equivalent strands, and the resulting
  ratings with the current dead loads.

## 6. Outputs

- **Results view:** a table of girders × vehicles (inventory and operating RF and tons, the
  controlling point and check), the governing girder per vehicle, the posting result, envelopes of
  moment and rating factor along the span, and the cross-section sketch with the units, deck and
  loads.
- **Calc package in Calcs**, worked step by step with the article for each step, in the order of
  CDOT's supplemental calcs: materials, cracking moment and prestressing steel, stress limits,
  dead loads, distribution factors, live load, ratings, posting; and the review items (assumptions,
  condition) at the end.
- **BrR input sheet:** every value in BrR's entry order, with the expected section properties to check
  against BrR's.
- **BrR comparison:** paste BrR's rating table (and distribution factors); each vehicle compared and
  anything more than 5% apart flagged, as yesterday's compare.js.
- **Later:** a BrR XML file to import, from one BrR model as the template.

## 7. Agency settings

- **CDOT** (first): the 13 vehicles (HS-20; CO Type 3, 3S2, 3-2; SU4, SU5, CO SU6, CO SU7, NRL; EV2,
  EV3; CO Permit, CO Modified Tandem, with axle loads and spacings from CDOT's rating workbook), the
  back-calculation rule, the posting rule, the materials by year, the pedestrian load and two
  sidewalk models, the tension-limit setting and the shear waiver, and the rating summary sheet's
  wording.
- **AASHTO MBE** (generic): the AASHTO legal loads and posting rules, for other users. Other agencies
  can be added the same way without changing the engine.

## 8. Validation

1. **Hand checks:** the LFR equations, the impact factor, a truck's moment by hand, the lump-sum
   losses.
2. **CDOT's workbook:** the truck moments (HS-20 162.10 kip·ft at 32.75 ft), as yesterday.
3. **Yesterday's five bridges** (CENT 19-2.5, CENT 17.6-2.9, AUR07.0-H.0, AUR08.0-J.3, AUR12.0-Y.0):
   the midspan flexure results reproduce the hand calcs; any difference comes from a point or check
   the hand calc didn't cover, and is explained.
4. **BrR, the benchmark:** your BrR runs of these bridges, with BrR's detailed reports (losses,
   actions and stresses at the points of interest, distribution factors, rating factors), plus
   CDOT's sample BrR models (TELLRD-PINE ST and B-17-DL) (their inputs are readable from the XML).
   Targets: actions within 1%, rating factors within 2%; any method difference documented, as for
   PGSuper.

## Order and effort

1. **The engine:** double-tee sections, staged dead loads, moving loads at every point, impact,
   distribution factors, Standard Spec losses, flexure and stresses, MBE 6B rating factors, the CDOT
   setting. **Largest piece.**
2. **Back-calculation**, and yesterday's five bridges as regression fixtures. **Medium.**
3. **The editor, results, calc package, BrR input sheet and comparison.** **Medium.**
4. **The BrR benchmark**, as your BrR reports come in. **Medium**, and it decides when the tool is
   ready for use.
5. **Later:** shear (Std Spec 9.20) fully, I-girders and box beams, LRFR, BrR XML.

Overall about the size of the girder check's Phases 2 and 3 together.

## Status (2026-11-06)

Built in the desktop copy (not pushed):

- **Engine** `src/lib/design/rating/double-tee.ts` and `vehicles.ts`: sections, staged dead loads,
  the 13 CDOT vehicles moved along the span, impact, distribution (Table 3.23.1 or S/D, lever rule,
  the two sidewalk models), lump-sum losses, transfer and development, flexure (SSHB 9.17, 9.18.1),
  the MBE 6B.5.3.3 service checks, optional shear (SSHB 9.20), back-calculation over the points of
  interest (or at midspan by the hand method), posting (BRM 1.15.1).
- **Validation 1–3 done:** hand checks, the workbook's HS-20 moment, and the five bridges reproduce
  the rating scripts exactly at midspan (`double-tee.test.ts`). One correction to the scripts: 15
  strands × 0.144 in² × 175 ksi is 378 kip, which they floored to 377 (floating point).
- **Editor** (Design › Superstructures › Double-Tee Load Rating): inputs, import of the scripts'
  bridge files, ratings and posting, each girder's ratings, the prestress, the hand check, the BrR
  input sheet and the BrR comparison (paste BrR's table; ±5% flagged).
- **Calc package** (`double-tee-calc.ts`), worked live in Calcs and tested against the engine.
- People credited by name in the scripts' notes are reworded on import.
- **From the SIA** (`sia.ts`): the report is read in the browser (never uploaded), in both layouts
  (SNBI items from 2025, NBI items before). Every value comes with its item, beside the current
  input, and is used only if picked. Values the SIA can't give exactly are flagged: item 48 isn't
  always bearing to bearing, the multi-span girder length includes the pier gap, and G07/G08 give
  the walkway without a rail edge. Checked against all ten SIAs of the five bridges.
- **Inspection sketch:** attached to the design (a PDF's pages stored as pictures under it), shown
  beside ALLCON's **typical section** drawing, which is drawn from the inputs with dimensions,
  updates as you type, and goes into the calc package. Deleting the design deletes the sketch.
- **Not yet:** validation 4 (the BrR benchmark; needs your BrR reports), the generic AASHTO MBE
  setting, I-girders and box beams, LRFR, BrR XML.

**Finding:** with a composite deck the service tension check can govern HS-20 inventory even at the
1 ksi limit (AUR08: 0.938 on the trucks-on-sidewalk exterior girder, 0.945 on the interiors; flexure
1.02). BrR, with that model, would report the same. The editor flags it; the limit is a setting.

**BrR benchmark, TELLRD-PINE ST (2026-11-07, `brr-benchmark.test.ts`):** CDOT's sample BrR rating of
this bridge, with its model's values read from the BrR export:
- P = 404 kip at a 7.5 in centroid, A*s from the 0.75 jacking ratio;
- 155 pcf girder concrete, the 6.5 in flange, 3 in asphalt;
- final tension 1 ksi, no pedestrian load, no utilities.

All 16 ratings (girders B and E: HS-20 inventory and operating, the legal, EV and permit vehicles)
are within 0.5%, flexure governing; the dead load moments match BrR's to 0.1 kip·ft.

Aligned with BrR: strand modulus 28,500 ksi, modulus of rupture 0.24√f′c, deck compression 0.4f′c,
BrR's distribution factors checked within 5% in the comparison and the calc package, and the
cracking moment step shown per girder. The final tension limit stays 1 ksi (BrR's model uses it
for the reported ratings too); 6√f′c or an entered value can be chosen. Pedestrian load can be
switched off to match a BrR model that leaves it out.

**BrR's report read in (2026-11-07, `brr-report.ts`):** the comparison reads BrR's Rating Results
Summary Report from a PDF (alone, or inside a rating package), on the user's computer. It matches
BrR's live load names to the CDOT vehicles and its members to the girders (GA = G1…). For HS-20 it
takes the lower of BrR's axle load and lane ratings. With two runs (the two sidewalk models) it takes
the lower of each, and compares each girder with ALLCON's lower case. On the TELLRD package, all 13
vehicles on both girders are within 0.5% (the largest difference 0.26%). The report is printed
rotated; its names row is found by content. Excel not yet: no sample.

**Sketch callouts (2026-11-07, `sketch-callouts.ts`):** when a sketch with text is attached (a CAD
sketch; a scan has none), its labeled callouts are read without AI and offered like the SIA's values:
- the units and their spacing, with edge units of another width as a unit layout;
- the topping or deck, the precast flange and the asphalt;
- the span under "C BRG.", a structure length on its line, the out-to-out width;
- curb to curb, the sidewalks beside it, and the diaphragms' weight when the spacing is labeled.

Bare dimensions (stem depth, stem spacing, stem widths) aren't read. Checked on the three 2025 AUR
sketches against the ratings' inputs. The note above the drawing lists only what has no source yet.

**No ALLCON values for the bridge (2026-11-07, `sources.ts`):** a new rating starts blank. Each
bridge input records its source: the SIA (with its item), the sketch (with its callout), the BRM
table for the year built, a bridge file, or the engineer (entered, assumed, or a starting value
confirmed). Nothing is drawn, rated or put in a calc package until every input the rating needs has
a source; the editor lists what's missing.
- **BRM materials by year built** (to confirm against the BRM):
  - before 1980: 1/2" 250 ksi stress-relieved strand, 0.144 in²;
  - 1980s: 270 ksi, 0.153 in²;
  - deck: 3.0 ksi for 1960–1976 and 4.5 ksi after 1981;
  - the precast girder 6 ksi, as assumed in CDOT's double-tee ratings.
- **Method settings** keep CDOT's values: losses, tension limit, strand rows, unit weights,
  distribution choices.
- **Designs saved before this** keep their SIA and sketch sources and take changed values as
  entered; values still at the old starting ones need confirming.

**Calc package tables:** the rating summary (grouped as CDOT's LFR Rating Summary Sheet: inventory
and operating RF and tons, governing girder and check, posting) after posting, and, once BrR's results
are in, the comparison with BrR (each rating and the distribution factors, ±5%). Both are drawn as
pictures: a calc sheet's table regions hold numbers only.

## Status (2026-11-07)

Added in the desktop copy (not pushed):

- **The prestress is set with trucks between the curbs.** The back-calculation (BRM 1.7.2(A)) uses
  only the cases the original design would have used: every girder, with trucks between the curbs
  and the sidewalk's dead and pedestrian loads, must rate HS-20 inventory 1.0 or more under the dead
  loads used in the rating. Trucks on a mountable sidewalk are then rated with that prestress, not
  used to set it, and may rate below 1.0. The calc package says so.
- **Final tension "Ignored (strength governs, BRM 1.7.2)":** a third choice of the final tension
  limit, for a back-calculated prestress only. The girder's final tension isn't rated (a tension
  check on an assumed prestress tests the assumption, not the bridge); the calc package says why, and
  the BrR input sheet gives BrR 10 ksi so tension can't govern there either. Needed where the 1 ksi
  limit still governs (AUR08.0-J.3, a 45 in section with an 8 1/2 in deck: tension 0.912 against
  flexure 1.000).

**Defaults changed (Nov 2026)** for a back-calculated prestress:

- **Solved without the asphalt.** The back-calculation rebuilds the original design (BRM 1.7.2(A),
  the design moment), so it uses the dead load of that design; an overlay added later is rated, not
  designed for, and lowers the ratings (HS-20 inventory can fall below 1.0 where it's thick). Before,
  the solve included today's overlay, which gave it strands of its own and kept HS-20 at 1.0 however
  thick it was. "Asphalt in place while solving (only if original)" turns it back on for a bridge
  whose overlay is known to be original.
- **Final tension not rated; reported at 6√f′c for information.** On the 1982 standard (45 rows,
  known strands) the real designs were governed by service tension, rating 1.04–1.59 on strength
  alone, and the strength back-calculation found 0–7 fewer strands than the designer used: it is a
  lower bound on the prestress, so a tension check on it tests the assumption. The 1 ksi limit
  (neither the code nor off) is no longer the default. The tension at the code limit is still
  computed and shown in the editor and the calc package, marked for information, and the package
  cites the inspection history (MBE 6.1.4) for service performance. The BrR input sheet still gives
  BrR 10 ksi.
- Ratings saved before the change keep the settings they were rated with; new ones take the
  defaults. Known strands (a standard or plans) are rated in tension as before.
- **The 1982 double-tee standard** (`dt-standard.ts`): the CDOH Double T Bridge Standard (Dwg. B-3,
  45 spans and widths, transcribed and checked: each row's forces and ratios give whole strands). The
  editor compares the bridge with it (year built 1982 or later, span, width, units, unit width, stem
  spacing, depth, the 7 in integral slab, no deck). A bridge built to it can take the standard's
  prestress (harped strands, Dwg. B-7; the engine models the harp) instead of back-calculating; one
  that isn't is told why, item by item, in the calc package. None of the bridges rated so far is
  built to it.
- **Curbs:** each side can be a sidewalk or a curb. A curb carries dead load only: no pedestrian load,
  and trucks can't mount it. Without a deck, a sidewalk's or curb's dead load now sits on the exterior
  unit of its side (it was left out before). The BrR input sheet lists curbs as curbs.
- **Within 1 mile of an Interstate** is read from the SIA (SNBI item LR09A), for posting emergency
  vehicles (BRM 1.15.1). Blank or older NBI reports leave it to the rater.
- **BrR reports printed with narrow columns** (names cut short, "Colorado Le…", and levels run
  together with tons) are read: a cut-short name is BrR's CDOT vehicle name it begins with, in BrR's
  column order.
- **Calc package layout:** every number at most three decimals; the calculations, the BrR input sheet
  and the appendix each start a page; headings, and the comparison's heading and note, stay on the
  page of what follows them; references cite design codes only.

**Bridges rated from their 2025 SIA and sketch** (designs and calc packages named by bridge, BrR
runs to follow): AUR07.0-H.0, AUR08.0-J.3, AUR12.0-Y.0, CENT 17.6-2.9, CENT 19-2.5. AUR12.0-Y.0's
girder depth is assumed (45 in overall) and must be field-measured.

## Decisions taken (2026-11-06)

1. **Scope:** double-tees first.
2. **Agencies:** CDOT only (the generic AASHTO MBE setting in section 7 is dropped for now).
3. **Back-calculation:** the force at an assumed strand centroid, whole strands, asphalt in place.
   No person is named anywhere in the tool, its calc package or its documents.
4. **Shear:** waived by default per BRM 1.4(O), with the check available.
5. **Documents:** the calc package and the BrR input sheet in ALLCON only.
6. **BrR's role:** ALLCON does the analysis; BrR is one confirming run.
7. Not decided: copying yesterday's scripts into the Ratings folder.