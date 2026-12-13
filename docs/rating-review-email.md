**Subject:** No-plans double-tee ratings: how my approach differs

Hi,

I've been going through the no-plans double-tee packages and wanted to lay out where my approach differs from what has been done so far and why.

The packages I looked at find the prestress by trial and error in BrR, adjusting the strand area and jacking ratio until the exterior girder rates 1.0 for HS-20 in strength. The trial runs aren't in the package, so nobody can check how the number was reached, and with two unknowns and one target there is more than one answer. In one package the supplemental calcs and the BrR model ended up with different steel for that reason. I take the strand type and jacking ratio from the BRM table for the year built, which leaves the strand count as the only unknown, and I solve for it directly and show the work, including the next lower count failing.

The bigger difference is what the strands are solved for. A designer in the 60s and 70s had to meet the service stresses as well as strength, and for double tees the bottom tension usually governed. So I solve for strength, cracking, minimum steel and service tension at 6√f′c (1973 AASHO Art. 1.6.6(B)(2), SSHB 9.15.2.2), and I do it for every girder, not only the exterior one. MBE 6B.5.3.3 has us rate those service stresses at inventory anyway. Solving by strength alone gives 25 to 30% fewer strands on the 60 and 66 ft spans, and setting them from the exterior girder left the interior girders rating around 0.8 for the vehicle they were designed for, which no designer would have produced.

For concrete weight I use 150 pcf for the original design (SSHB 3.3.6) and 163 pcf for the rating (BRM Table 1-1). I checked this against the 1982 CDOH Double T Standard: its tabulated prestress forces meet the 6√f′c limit at 150 pcf and not at 163. CDOT's B-17-DL example, with strands from the plans, is rated at 163, so design-era strands rated at today's weight is consistent with how Staff Bridge does it. I also round the strands up to an even count so each stem has the same number. Every row of the 1982 standard is even, and B-17-DL has 26.

The rest is housekeeping, but it matters. Every input traces to the SIA, the inspection sketch, a BRM table or a stated assumption; in the packages I found flange thicknesses, overlays and utility loads that didn't match the field records. My hand calc is independent from loads through rating factors, where the supplemental calcs took BrR's moments as given, so they couldn't catch a modeling error. And I state the lane rule used for legal and permit vehicles (single lane, BRM 1.3(D), built by 1985) on the summary.

What I kept the same: BrR is still the rating of record, the rating carries at least 3 in of asphalt (BRM 1.1), and distribution is S/5.5 and S/7.0 under a cast-in-place deck and S/D on every unit without one, as in B-17-DL.

Let me know if you see a problem with any of this, especially the 150/163 split.

Thanks,
