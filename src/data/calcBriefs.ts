export type CalcBrief = {
  instructions: string[]
  reference: { source: string; href?: string }[]
  validation: string
}

export const CALC_BRIEFS: Record<string, CalcBrief> = {
  beam: {
    instructions: [
      'Pick the support case, then enter the span, the load, and the section or EI.',
      'The plot is the bending moment and the deflection along the beam.',
      'Pass means the stress factor and the deflection limit you set are both met.',
    ],
    reference: [{ source: 'Hibbeler and Gere beam appendices, standard cases.' }],
    validation: 'Checked against PL³/3EI for a cantilever end load and PL³/48EI for a center-loaded simple beam.',
  },
  section: {
    instructions: [
      'Choose a shape or a published extrusion.',
      'Extrusion properties are the catalog values, not a rectangle of the same outside size.',
    ],
    reference: [
      { source: '80/20, item, and Bosch Rexroth published profile data.' },
      { source: 'Roark square-bar torsion constant.' },
    ],
    validation: 'Checked against the rectangle area moment and the Roark square-bar torsion case.',
  },
  stress: {
    instructions: [
      'Enter axial force, bending moment, and torque on the same cross section.',
      'Von Mises is compared with the yield strength of the bench material.',
    ],
    reference: [{ source: 'Distortion-energy yield criterion, as in Shigley.' }],
    validation: 'Checked against a hand combination of axial, bending, and shear stress.',
  },
  buckling: {
    instructions: [
      'Enter the column length, the end fixity, and the section.',
      'Euler is used when the column is slender. Johnson is used when it is not.',
    ],
    reference: [{ source: 'Euler column, and the Johnson parabola for intermediate slenderness.' }],
    validation: 'Checked against π²EI/(KL)² and the Johnson transition.',
  },
  thermal: {
    instructions: [
      'Free growth is α L ΔT. A locked bar turns that growth into stress.',
      'The two-material case forces both bars to the same change in length.',
    ],
    reference: [{ source: 'Linear expansion and statically indeterminate thermal stress.' }],
    validation: 'Checked against α L ΔT and a two-bar compatibility case.',
  },
  joint: {
    instructions: [
      'Pick a pattern, a fastener, and the clamped layers. The plot shows the bolts, the centroid, and the load point.',
      'Axial, shear, in-plane moment, and out-of-plane moment add. Load factors multiply those external loads, not the preload.',
      'Torque with K, or thread and under-head friction, sets the nominal preload. α_A opens the min/max band. Embedding and temperature move both.',
      'The critical bolt is the one with the highest demand against the factors of safety you set. Save it to the work library to put it in the report.',
    ],
    reference: [
      { source: 'Budynas and Nisbett, Shigley’s Mechanical Engineering Design, Chapter 8. Stiffness, torque, fatigue Eq. 8-45, and Example 8-7 eccentric shear.' },
      { source: 'VDI 2230 Part 1. Tightening factor α_A and embedding loss.' },
      { source: 'NASA-STD-5020. Margin of safety MS = n/FS − 1. Minimum preload for separation, maximum for bolt stress.' },
    ],
    validation: 'Stiffness matches the M12, 40 mm, 207 GPa, 30° frustum case (kb 0.539 GN/m, km 2.235 GN/m, C 0.194). Goodman nf is 2.32 for Se 162 MPa, σa 24.2 MPa, σi 623 MPa. Example 8-7 critical shear is 21.0 kN. M12 class 8.8 at 75% proof and K = 0.2 is about 88 N·m.',
  },
  bolts: {
    instructions: [
      'Pick the thread and the grade. Preload is a fraction of proof, or a torque you already have.',
      'The engagement check is a first-order thread shear, and it will fail a short screw in aluminum on purpose.',
    ],
    reference: [
      { source: 'Shigley, T = K F d.' },
      { source: 'NASA RP-1228 Fastener Design Manual.', href: 'https://ntrs.nasa.gov/citations/19900009424' },
    ],
    validation: 'Checked against an M12 property class 8.8 preload torque and the tensile-stress-area formula.',
  },
  spring: {
    instructions: [
      'Enter wire, mean coil diameter, active coils, and the working force.',
      'The stress uses the Wahl factor for a static compression spring.',
    ],
    reference: [{ source: 'Wahl factor for helical compression springs.' }],
    validation: 'Checked against the Wahl factor at a known spring index.',
  },
  pneumatic: {
    instructions: [
      'Size the bore on the extend and the retract stroke.',
      'Use the pressure the cell actually holds, not the compressor nameplate.',
    ],
    reference: [{ source: 'Force = pressure × piston area × efficiency.' }],
    validation: 'Checked against P × area for extend and the annular area for retract.',
  },
  motor: {
    instructions: [
      'Pick the profile and the mechanism. Leave a constraint off when you want it solved from the others.',
      'Read peak torque, RMS torque over the dwell, and the inertia ratio. The margin is applied before a catalog motor can pass.',
      'Best value prefers a motor whose RMS torque sits near 50–90% of continuous, close to its efficient speed, at a low price including the drive.',
    ],
    reference: [
      { source: 'Reflected inertia J = m (lead / 2π)² and trapezoidal RMS torque, including dwell.' },
      { source: 'Oriental Motor sizing guides, for the mechanism-first check.', href: 'https://www.orientalmotor.com/motor-sizing/index.html' },
      { source: 'Vendor list prices captured 27 Nov 2026 from AutomationDirect, StepperOnline, Teknic, and ODrive.' },
      { source: 'Johann Tang, Motor Sizing Basics Part 3, Oriental Motor, 27 Feb 2020. Peak 0.85 N·m and RMS 0.24 N·m.', href: 'https://blog.orientalmotor.com/motor-sizing-basics-part-3-acceleration-torque-and-rms-torque' },
    ],
    validation: 'A one-third profile peaks at 1.5 s/t. RMS includes dwell. A 10 kg mass on a 5 mm lead reflects as m (lead / 2π)². An undersized catalog motor is excluded, and a failing motor never ranks first.',
  },
  equation: {
    instructions: ['The inputs and the formula come from the equation card you opened.'],
    reference: [{ source: 'The equation card names its own source.' }],
    validation: 'Every equation card either evaluates its own default inputs or opens one of these calculators.',
  },
  bearing: {
    instructions: [
      'Rotary life is ISO 281 basic L10 in million revolutions, then hours at the speed you enter.',
      'Linear life is ISO 14728, 50 km for balls and 100 km for rollers.',
      'The block load splits the radial force and the moments equally. It is not the vendor block table.',
      'Solve for life, for the dynamic rating, or for the load. Then open SKF or THK for the part.',
    ],
    reference: [
      { source: 'ISO 281 basic rating life, L10 = (C/P)^p.' },
      { source: 'ISO 14728 linear-bearing rating life.' },
      { source: 'SKF Product Select', href: 'https://www.skf.com/us/digital-tools/select-and-evaluate/product-select' },
      { source: 'THK LM guide equivalent load', href: 'https://www.thk.com/us/en/products/lm_guide/selection/0003/' },
    ],
    validation: 'Checked at C/P = 5 for a ball bearing: 125 million revolutions, 2083 hours at 1000 rpm, and a four-block moment share.',
  },
  ballscrew: {
    instructions: [
      'Permissible speed is the lower of the THK critical-speed result and DN / diameter.',
      'The THK λ2 factors already include the 0.8 factor. Do not apply it again.',
      'Buckling is Euler with the end-fixity K of the same mounting, divided by the safety factor you set.',
      'Life is the ball L10. Enter the catalog DN. 70 000 is only a placeholder.',
    ],
    reference: [
      { source: 'THK permissible rotational speed', href: 'https://www.thk.com/us/en/products/ball_screw/selection/0007/' },
      { source: 'THK service life', href: 'https://www.thk.com/us/en/products/ball_screw/selection/0010/' },
      { source: 'THK permissible axial load', href: 'https://www.thk.com/us/en/products/ball_screw/selection/0006/' },
    ],
    validation: 'Checked at 20 mm root, 1000 mm, fixed-supported: 3020 rpm permissible, and Euler pinned-pinned near 16 kN.',
  },
  fits: {
    instructions: [
      'Nominal size, a hole grade, and a shaft letter. The hole is always H.',
      'Clearance is hole minus shaft. A negative clearance is interference.',
      'The general-tolerance line is ISO 2768-1 for a linear size, fine, medium, or coarse.',
    ],
    reference: [{ source: 'ISO 286-1 limit system and ISO 2768-1 linear tolerances. Tables through 500 mm and 4000 mm.' }],
    validation: 'Checked at 25 mm for H7/g6, H7/k6, H7/p6, and H7/h6, and at 50 mm medium ±0.3 mm.',
  },
  press: {
    instructions: [
      'Enter the diametral interference, or solve for the interference that makes a pressure.',
      'A solid shaft uses the Lamé inner term (1 − ν) / E.',
      'Assembly temperature heats the hub and leaves the shaft cold.',
    ],
    reference: [{ source: 'Shigley thick-wall press and shrink fits.' }],
    validation: 'Checked at 50 mm in 100 mm, 0.05 mm diametral, steel: 75 MPa contact and 125 MPa hub hoop.',
  },
  shaft: {
    instructions: [
      'Alternating bending is the rotating moment. A steady torque is midrange.',
      'Kf and Kfs multiply both the alternating and the midrange stress. That is the conservative reading.',
      'Se′ is 0.5 Sut for steel up to 1400 MPa, then 700 MPa. Do not use it for aluminum.',
      'Solve for the diameter that meets the factor you pick.',
    ],
    reference: [{ source: 'Shigley shaft and fatigue chapters: Marin factors, DE-Goodman, Gerber, ASME-elliptic.' }],
    validation: 'Checked on a 25 mm machined steel shaft with 80 N·m rotating bending and 60 N·m steady torque. Goodman lands between 2 and 4.',
  },
  kt: {
    instructions: [
      'Nominal stress is on the net section. Kt multiplies that nominal stress.',
      'The shoulder and groove values are Pilkey’s polynomial fits to the Peterson charts, and they refuse a geometry outside the fit.',
      'Kf uses the Shigley steel Neuber constant. Keyseat factors are the usual chart readings, not a size function.',
    ],
    reference: [
      { source: 'Kirsch, circular hole in an infinite plate, Kt = 3.' },
      { source: 'Inglis, elliptical hole, Kt = 1 + 2(a/b).' },
      { source: 'Pilkey, Peterson’s Stress Concentration Factors, shoulder and groove polynomials.' },
    ],
    validation: 'Checked at a 40-to-32 mm shoulder with a 2 mm fillet: bending Kt 1.88, torsion Kts 1.51. A hole at d/w = 0.3 is 2.35.',
  },
  weld: {
    instructions: [
      'An equal-leg fillet has throat 0.707 times the leg.',
      'The bracket treats two vertical welds as lines and divides the resultant by the throat.',
      'The adhesive result is average shear only. Peel can govern a short overlap.',
    ],
    reference: [
      { source: 'Equal-leg fillet throat, the usual first-pass AWS geometry.' },
      { source: 'Shigley eccentrically loaded weld group.' },
    ],
    validation: 'Checked at 10 kN on a 6 mm leg, 100 mm long: throat 4.24 mm and shear about 23.6 MPa.',
  },
  pattern: {
    instructions: [
      'Bolts share the in-plane force equally. The moment adds M r / Σr² about the centroid.',
      'The tap drill is nominal minus pitch, then rounded to 0.1 mm the way a chart usually is.',
      'Engagement length is still on the bolt calculator.',
    ],
    reference: [
      { source: 'Elastic bolt-pattern distribution.' },
      { source: 'NASA RP-1228 Fastener Design Manual.', href: 'https://ntrs.nasa.gov/citations/19900009424' },
    ],
    validation: 'Checked that four bolts under 4000 N and 400 N·m stay in force and moment balance, and that M8×1.25 drills at 6.75 mm (6.8 mm shop).',
  },
  air: {
    instructions: [
      'Free air is the displaced volume times absolute pressure over atmospheric pressure.',
      'Double acting adds the extend and retract volumes. Single acting uses the extend volume only.',
      'Solve for consumption, or for how many cycles fit a compressor budget.',
    ],
    reference: [
      { source: 'Festo air consumption', href: 'https://www.festo.com/us/en/s/air-consumption' },
    ],
    validation: 'Checked on a 50 mm bore, 100 mm stroke, 6 bar gauge, extend only, against the displaced volume times 7.013 bar absolute.',
  },
  vacuum: {
    instructions: [
      'Cup force is differential pressure times area times a pickup efficiency.',
      'A lift uses m(g+a)×SF. A side grip divides that by friction.',
      'Pick the cup in the SMC or Festo tool. This does not know the pad or the ejector.',
    ],
    reference: [
      { source: 'SMC vacuum component selector', href: 'https://www.smc.eu/en-gb/products/engineering-tools/vacuum-components-selector' },
      { source: 'Festo vacuum design', href: 'https://www.festo.com/us/en/s/smart-vacuum' },
    ],
    validation: 'Checked at 0.7 bar, a 30 mm cup, 2 kg, 5 m/s², and a factor of 2. Two cups clear a vertical lift.',
  },
  budget: {
    instructions: [
      'Add each contributor in the same length unit. An Abbe term is an angle times an offset.',
      'Worst case adds them. RSS is for independent contributors.',
      'Pass means the RSS total is inside the allowance you set.',
    ],
    reference: [
      { source: 'Slocum, Precision Machine Design, error budgets.' },
      { source: 'MIT error-budget notes', href: 'https://fab.cba.mit.edu/classes/960.07/03.19/error_budgets.pdf' },
    ],
    validation: 'An angle of 0.001 rad at 100 mm of offset contributes 0.1 mm. Shares match t² / Σt².',
  },
  sheet: {
    instructions: [
      'Pick the alloy and enter the angle, inside radius, thickness, and K. Leave K off to use the R/T screening curve.',
      'Outside flanges are the sharp-corner lengths. The flat is those lengths minus one bend deduction per bend.',
      'A measured allowance or a measured flat solves K for the press you actually have. Call thickness in millimetres, not a gauge number.',
    ],
    reference: [
      { source: 'BA = θ(π/180)(R + K T). OSSB = tan(θ/2)(R + T). BD = 2·OSSB − BA.' },
      { source: 'Typical published tempers for 5052-H32, 6061-T6, 304, and 301 half-hard. The cert governs.' },
    ],
    validation: 'A 90° bend, R 2 mm, T 1.5 mm, K 0.40, gives BA = (π/2)×2.6 mm and a flat of 50 mm minus the deduction.',
  },
  beltdrive: {
    instructions: [
      'Pick a timing belt, a V-belt, or a roller chain. Enter the two tooth counts, the driver speed, and the power or the driver torque.',
      'Leave the stock length off and the page snaps the center you typed to a length you can buy, then reports the center that length actually gives.',
      'Read the tight and slack tensions and the shaft load before you size the bearings. Send the driver torque to the motor page, or the ratio to the gear train.',
    ],
    reference: [
      { source: 'Open-belt length and F1/F2 = e^(f φ). Shigley Chapter 17 design-power arithmetic: Example 17-4 is 10 hp × 1.3 and 4.87 hp per belt, so 3 belts.' },
      { source: 'Roller-chain pitch length and strand factors. Example 17-5 is 90 hp × 1.3 × 1.5 = 175.5 hp. A 17/34 pair at 25 pitches of center buys as 76 pitches.' },
      { source: 'ANSI minimum tensile strengths as published by Tsubaki G8 and DID for sizes 25 through 80. Working load is that tensile divided by 6.' },
    ],
    validation: 'Belt length and center distance invert. Chain length at 25 pitches of center on 17 and 34 teeth is 75.8 pitches and rounds to 76. Chordal ripple on 17 teeth is 1 − cos(π/17).',
  },
  train: {
    instructions: [
      'Build the train from the input gear. Mesh adds an external pair. Compound puts a second gear on the shaft you just created. Idler is a mesh whose teeth cancel in the ratio and still reverse the direction.',
      'Enter input speed and either torque or power. Leave mesh efficiency off for a perfect train. About 0.98 per spur mesh is a typical first loss when you turn it on.',
      'Solve the last meshing gear’s tooth count for a target output speed, or read the output speed for a target ratio. Check this mesh opens the spur-gear stress page with that pair filled in.',
    ],
    reference: [
      { source: 'Shigley gear-train ratio: external mesh speed ratio is the inverse tooth ratio, and an idler cancels. Compound gears share a shaft.' },
      { source: 'Center distance for a matching module is m (N1 + N2) / 2. Pitch-line velocity is π d n.' },
    ],
    validation: '20 teeth driving 60, then a compound 15 driving 45, at 1500 rpm and 10 N·m, gives 166.7 rpm and 90 N·m when every mesh is ideal. Two meshes at 0.98 keep 0.9604 of the torque ratio.',
  },
  spur: {
    instructions: [
      'Enter the pinion, the module, the face, and the speed. Power or pinion torque sets the transmitted load.',
      'Lewis bending uses Y from the 20° full-depth table and the Barth velocity factor for the tooth finish you pick.',
      'Turn on the mating gear for the pitch-point Hertz stress. The contact factor of safety is the stress ratio squared.',
    ],
    reference: [
      { source: 'Budynas and Nisbett, Shigley’s Mechanical Engineering Design, Eqs. 14-6 through 14-8 and 14-14, and Table 14-2.' },
      { source: 'Face width is usually 3 to 5 circular pitches.' },
    ],
    validation: 'Example 14-1: 16 teeth, diametral pitch 8, 1.5 in face, 1200 rpm, cut teeth, rates about 365 lbf and 6.95 hp at 10 kpsi. Example 14-3 contact stress is about −72.4 kpsi.',
  },
  locating: {
    instructions: [
      'Enter each hole and each pin as a nominal with a plus and a minus. Both amounts are positive.',
      'The ± on the part center distance and the ± on the fixture add. That sum is the mismatch the diamond pin has to swallow.',
      'Float uses the loosest clearance. The land check uses the tightest diamond clearance and the largest diamond pin.',
    ],
    reference: [
      { source: 'Carr Lane diamond-pin relief: maximum land w = C d / V.' },
      { source: 'SME Fundamentals of Tool Design and Machinery’s Handbook locating-pin practice, for the round pin and the two-pin arrangement.' },
      { source: 'Shigley press and shrink fits (Lamé) when the pin is pressed into the plate.' },
    ],
    validation: 'An 8 mm hole +0.015/0 on a 7.990 mm pin +0/−0.009 leaves 0.010 mm tight and 0.034 mm loose. Diamond land follows w = C d / V.',
  },
  fixture: {
    instructions: [
      '3-2-1 is three primary, two secondary, one tertiary locator.',
      'Diamond-pin land width uses w = C d / V, the small-clearance fixture relation.',
      'The Vee load is one ball of a three-ball 90° coupling. Clamp force is process force × SF, divided by friction if the clamp is not a positive stop.',
    ],
    reference: [{ source: 'SME Fundamentals of Tool Design, locating practice. Slocum kinematic couplings for the contact load.' }],
    validation: 'Checked 3-2-1, a land of 1.6 mm from 0.02 mm clearance on an 8 mm pin with 0.1 mm mismatch, and a 5000 N friction clamp.',
  },
  plate: {
    instructions: [
      'Uniform pressure, simply supported edges, Poisson’s ratio 0.3.',
      'b is the short side. The coefficients are interpolated from the published square-to-strip table.',
    ],
    reference: [{ source: 'Roark-type coefficients for a simply supported rectangular plate, ν = 0.3. Confirm the case in Roark before a release calc.' }],
    validation: 'A square plate uses α = 0.0444 and β = 0.2874. The strip limit is α = 0.1422.',
  },
  hertz: {
    instructions: [
      'Two spheres, or a sphere on a flat if you leave the second radius blank.',
      'The peak pressure is 1.5 times the average pressure on the contact circle.',
      'Pass compares that peak with the contact stress you are willing to allow.',
    ],
    reference: [{ source: 'Hertz sphere contact.' }, { source: 'MESYS Hertz calculator, for a second opinion.', href: 'https://calc.mesys.ch/calc/hertz.fcgi?lang=en' }],
    validation: 'Checked for two equal 10 mm steel spheres at 100 N against the closed-form contact radius and peak pressure.',
  },
  safety: {
    instructions: [
      'Estimate severity, exposure, and avoidance for one safety function, without that function in place.',
      'The letter is the ISO 13849-1 risk-graph PLr. It is not the performance level the circuit achieves.',
      'The lug check is net tension, bearing, and tear-out. It is not a certified below-the-hook design.',
    ],
    reference: [
      { source: 'ISO 12100 risk-reduction method, and ISO 13849-1 Annex A risk graph.' },
      { source: 'IFA SISTEMA', href: 'https://www.dguv.de/ifa/praxishilfen/practical-solutions-machine-safety/software-sistema/index.jsp' },
      { source: 'IFA Performance Level Calculator', href: 'https://www.dguv.de/ifa/praxishilfen/practical-solutions-machine-safety/performance-level-calculator/index.jsp' },
    ],
    validation: 'The eight graph cells are tested, from S1 F1 P1 = a through S2 F2 P2 = e. A worked lug is tested against hand areas.',
  },
  niosh: {
    instructions: [
      'Locations are the start of the lift. Travel under 25 cm is treated as 25 cm, which is what the equation specifies.',
      'Frequency uses the next published row at or above the rate you enter.',
      'Pass is a lifting index of 1.0 or below, the NIOSH recommendation.',
    ],
    reference: [{ source: 'CDC/NIOSH revised lifting equation, Applications Manual DHHS 94-110.', href: 'https://www.cdc.gov/niosh/ergonomics/about/rnle.html' }],
    validation: 'The ideal reach returns the 23 kg load constant. A 30 cm horizontal location returns 25/30 of that.',
  },
  balance: {
    instructions: [
      'Enter each task in seconds and the takt in seconds.',
      'Stations are packed longest-first. A task longer than takt cannot be split.',
      'The minimum station count is work content divided by takt, rounded up.',
    ],
    reference: [{ source: 'Standard line-balance relations: takt = available / demand, N = ceil(work / takt).' }],
    validation: 'Three 10 s tasks at a 15 s takt need 2 stations in theory and 3 once tasks cannot be split. Efficiency is 30/45.',
  },
  drive: {
    instructions: [
      'Open-belt length and wrap use the two pulley diameters and the center distance.',
      'Gear ratio is teeth in over teeth out for speed, and the inverse for torque, times efficiency.',
      'Design power is the transmitted power times your service factor. Compare it with a rating you read from the belt catalog.',
    ],
    reference: [{ source: 'Open-belt length formula and a spur gear set. Shigley belt and gear chapters for the service-factor idea.' }],
    validation: 'Checked the open-belt length at 500 mm center, 100 mm and 40 mm pulleys.',
  },
  cost: {
    instructions: [
      'Make cost is material mass times your material rate, plus minutes times your shop rate.',
      'The rates are yours. The comparison is only as good as the rates.',
      'Pass means making it is at or under the buy price you entered.',
    ],
    reference: [{ source: 'A should-cost comparison with editable rates. Not a Boothroyd estimate.' }],
    validation: '2 kg at $5/kg plus 30 minutes at $60/h is $40.',
  },
  gage: {
    instructions: [
      'Enter operators, parts, and trials as numbers separated by commas. One line per operator-part.',
      'The method is the AIAG average-and-range study, not ANOVA.',
      'Pass is 10% of the tolerance or better. 30% is the usual outer limit. Between them is marginal.',
    ],
    reference: [{ source: 'AIAG measurement-systems average-and-range method. Percent of tolerance uses 6 × GRR / tolerance.' }],
    validation: 'Equipment variation is the average trial range times K1. A two-operator sample is checked against K1 = 0.8862.',
  },
  finish: {
    instructions: [
      'The bands are typical shop ranges for Ra. They are not a drawing requirement.',
      'Hardness is not converted. ASTM E140 is material-specific, and this page does not copy it.',
    ],
    reference: [{ source: 'ASTM E140 for hardness conversion. Look up the pair for the alloy you have.' }],
    validation: 'No conversion table is shipped, on purpose. The page only names the bands.',
  },
  gdt: {
    instructions: [
      'The notes are a reminder of what each control does. They are not the standard.',
      'Bonus for a hole is actual minus MMC. Bonus for a pin is MMC minus actual.',
    ],
    reference: [{ source: 'ASME Y14.5 concepts, restated. Confirm the callout in the standard you are drawing to.' }],
    validation: 'A 10.2 mm hole against a 10.0 mm MMC returns 0.2 mm of bonus.',
  },
  frequency: {
    instructions: [
      'Pick a single degree of freedom, a cantilever with a tip mass, or a beam.',
      'Pass means the natural frequency and the forcing frequency are at least the separation ratio apart.',
    ],
    reference: [{ source: 'SDOF √(k/m) / 2π, and the standard beam frequency coefficients.' }],
    validation: 'Checked against √(k/m) for a unit mass on a 1000 N/m spring.',
  },
  mohr: {
    instructions: ['Enter the plane-stress components. Tension is positive.', 'The circle radius is the distance from the average normal stress to either principal stress.'],
    reference: [{ source: 'Plane-stress transformation. Mohr’s circle is the picture of that algebra.' }],
    validation: '80 MPa, 20 MPa, and 30 MPa of shear put the principals 42.4 MPa either side of 50 MPa.',
  },
  frame: {
    instructions: ['The root is fixed. The load is vertical at the free end.', 'Compare the element to PL³/3EI, which is printed beside it.'],
    reference: [{ source: 'Euler-Bernoulli beam element, three degrees of freedom per node.' }],
    validation: 'A 2 m element at 200 GPa and I of 1e-6 m⁴ under 500 N matches PL³/3EI.',
  },
  fracture: {
    instructions: ['Enter the stress range and the crack depth.', 'Paris C and m come from the material data you trust. This page does not supply them.'],
    reference: [{ source: 'Edge-crack K_I with the 1.12 free-surface factor, and Paris da/dN = C (ΔK)^m.' }],
    validation: 'K_I matches 1.12 σ √(πa). One Paris step grows the crack by C (ΔK)^m times the cycles in the step.',
  },
  stock: {
    instructions: ['Outside width, outside height, and wall. The hole is centered.', 'Use a preset or type a size. Then take I into the beam calculator.'],
    reference: [{ source: 'Sharp-corner tube formulas. AISC shapes stay in the AISC tables.' }],
    validation: 'Area of a 40 mm square tube with a 3 mm wall is the outer square minus the inner square.',
  },
  worksheets: {
    instructions: ['The arm is horizontal. Set acceleration to zero for the holding torque.', 'Index time and angle use a triangular move. Turntable adds friction at the rim.', 'Air and electric are energies you already estimated, in joules.'],
    reference: [{ source: 'Rigid-body torque. Oriental Motor’s mechanism sizers are the place to finish a motor pick.', href: 'https://www.orientalmotor.com/motor-sizing/index.html' }],
    validation: 'A 2 kg arm, 0.4 m long, with no acceleration, holds at m g L.',
  },
  mechanisms: {
    instructions: ['Read the when, then open the linked calculator for the first number.', 'Write down why you picked it before the review.'],
    reference: [{ source: 'A short when-to-use list. Not a mechanism catalog.' }],
    validation: 'No numeric test. The cards only route you to a calculator that has one.',
  },
  robot: {
    instructions: ['Rated payload is taken at the rated reach.', 'If the real tool sits closer in, the moment drops with the reach you enter.'],
    reference: [{ source: 'Static moment comparison. The robot maker’s payload curve is the authority.' }],
    validation: '5 kg at 0.8 m against 10 kg at 1 m is a factor of 2.5.',
  },
  carrier: {
    instructions: ['One cable area per line, with units.', '60% is the screening ceiling. A maker may publish a lower fill.'],
    reference: [{ source: 'Carrier fill fraction. Confirm the opening in the igus or equivalent catalog before you buy.' }],
    validation: '0.4 of area in a unit opening is a 40% fill.',
  },
  piping: {
    instructions: ['Straight tube only. Add fittings on top.', 'Viscosity is a plain number in Pa·s. 1.8e-5 is room air.'],
    reference: [{ source: 'Darcy-Weisbach with laminar 64/Re and Swamee-Jain when turbulent.' }],
    validation: 'A slow, small tube stays laminar and the drop matches f L/D times dynamic pressure.',
  },
  cabinet: {
    instructions: ['Film coefficient is W/m²K, typed as a number. 8 is a free-air starting point.', 'The rise is steady. A fan changes h, which you type.'],
    reference: [{ source: 'Newton cooling, ΔT = P / (h A).' }],
    validation: '100 W on 2 m² at 10 W/m²K is a 5 K rise.',
  },
  poka: {
    instructions: ['Write what physically stops the mistake.', 'A sensor sentence does not clear the row.'],
    reference: [{ source: 'Shingo’s order: make the mistake hard, then detect it.' }],
    validation: 'The badge passes only when all four mistakes have text.',
  },
  cli: {
    instructions: ['Take each lifting index from the NIOSH calculator.', 'The larger index stays whole. The smaller one is scaled by its share of the lifts.'],
    reference: [{ source: 'A two-task screening composite. The NIOSH applications manual has the full worksheet.', href: 'https://www.cdc.gov/niosh/ergonomics/about/rnle.html' }],
    validation: 'Indexes 0.8 and 0.4 at the same frequency give 1.0.',
  },
  weibull: {
    instructions: ['Shape above 1 means wear-out. Shape below 1 means early failures.', 'B10 is the 90% reliability life.'],
    reference: [{ source: 'Two-parameter Weibull reliability.' }],
    validation: 'At time zero the reliability is 1. B10 for shape 1 is η times −ln(0.9).',
  },
  doe: {
    instructions: ['Comma-separated readings at the low setting, then at the high setting.', 'The effect is in the same units as the readings.'],
    reference: [{ source: 'Two-level one-factor effect, high mean minus low mean.' }],
    validation: 'Readings 1 and 3 against 5 and 7 have an effect of 4.',
  },
  smed: {
    instructions: ['List internal minutes, the ones that stop the machine.', 'The moved time has to be smaller than that internal pile.'],
    reference: [{ source: 'Shingo single-minute exchange: separate internal and external, then convert internal to external.' }],
    validation: 'Moving 6 minutes out of a longer internal list saves 6 minutes of stopped time.',
  },
  ppap: {
    instructions: ['Check an element only when the file exists.', 'The buyoff tab holds the measured characteristics. This list does not.'],
    reference: [{ source: 'A short contents list inspired by the PPAP element names. Not the AIAG manual.' }],
    validation: 'The badge reaches pass when every box is checked.',
  },
}
