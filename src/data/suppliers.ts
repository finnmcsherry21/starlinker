/** Editorial supplier guide. Ratings are not measurements. See RUBRIC. Prices were read from public pages on 27 Nov 2026. */

export const SUPPLIER_AS_OF = '27 Nov 2026'

export const RUBRIC = [
  'Quality, 1 to 5, is an editorial read of published documentation: tolerances or a certificate the maker posts (ISO 9001 where the site says so), how complete the CAD and catalog are, and how often that brand is specified for production equipment. It is not a lab score and it is not a claim about any one factory.',
  'Price, 1 to 5, is relative to the other names in the same category. 1 is the less expensive end. 5 is the convenience or brand premium. A few list prices were read from the seller’s own page on 27 Nov 2026 and are cited below. Everything else is that peer comparison, not a quote.',
  'Value sorts by quality minus (price − 3), so a well documented mid-price source leads a pricey one and a cheap source with thin documentation does not automatically win.',
  'Nothing here is a statement about which vendors any employer uses. Links open the public category page.',
] as const

export type SupplierCategory =
  | 'springs'
  | 'motors'
  | 'pneumatic'
  | 'hydraulic'
  | 'pressure'
  | 'extrusion'
  | 'linear'
  | 'bearings'
  | 'fasteners'
  | 'collars'
  | 'belts'
  | 'gears'
  | 'stock'
  | 'quotes'
  | 'sheet'
  | 'sensors'
  | 'cable'
  | 'fixture'

export const SUPPLIER_CATEGORIES: { id: SupplierCategory; label: string }[] = [
  { id: 'springs', label: 'Springs' },
  { id: 'motors', label: 'Motors and drives' },
  { id: 'pneumatic', label: 'Pneumatic cylinders and valves' },
  { id: 'hydraulic', label: 'Hydraulic cylinders' },
  { id: 'pressure', label: 'Regulators and gas fittings' },
  { id: 'extrusion', label: 'Aluminum extrusion' },
  { id: 'linear', label: 'Linear motion' },
  { id: 'bearings', label: 'Bearings' },
  { id: 'fasteners', label: 'Fasteners' },
  { id: 'collars', label: 'Collars and couplings' },
  { id: 'belts', label: 'Belts, pulleys, chain' },
  { id: 'gears', label: 'Gears and gearboxes' },
  { id: 'stock', label: 'Raw stock' },
  { id: 'quotes', label: 'Sheet, CNC, and print quotes' },
  { id: 'sheet', label: 'Sheet metal' },
  { id: 'sensors', label: 'Sensors and switches' },
  { id: 'cable', label: 'Cable and wire' },
  { id: 'fixture', label: 'Fixture tooling' },
]

export type Lead = 'stock' | 'days' | 'weeks' | 'quote'

export type Supplier = {
  id: string
  category: SupplierCategory
  name: string
  url: string
  quality: number
  price: number
  lead: Lead
  cad: boolean
  bestFor: string
  notes: string
  rubric: string
}

export const SPOT_PRICES = [
  {
    supplierId: 'mcmaster-springs',
    part: 'McMaster 9657K313, 1 in long × 0.5 in OD steel compression spring',
    price: '$7.32 per pack of 6',
    date: SUPPLIER_AS_OF,
    url: 'https://www.mcmaster.com/9657K313/',
  },
  {
    supplierId: 'automationdirect-motors',
    part: 'AutomationDirect STP-MTR-17060, NEMA 17, 115 oz-in',
    price: '$55.00',
    date: SUPPLIER_AS_OF,
    url: 'https://www.automationdirect.com/adc/shopping/catalog/motion_control/stepper_systems/single_shaft_stepper_motors/stp-mtr-17060',
  },
  {
    supplierId: '8020',
    part: '80/20 1010 clear T-slot, 1 in × 1 in',
    price: '$0.45 per inch plus a $3.00 cut charge',
    date: SUPPLIER_AS_OF,
    url: 'https://8020.net/1010.html',
  },
] as const

const row = (entry: Supplier): Supplier => entry

export const SUPPLIERS: Supplier[] = [
  row({ id: 'mcmaster-springs', category: 'springs', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/compression-springs/', quality: 4, price: 4, lead: 'stock', cad: true, bestFor: 'A prototype spring tomorrow, with a drawing', notes: 'Huge stock of compression, extension, and torsion springs. The 9657K313 pack was $7.32 for six on the public product page.', rubric: 'CAD and a full catalog. Price is the convenience premium versus a spring specialist.' }),
  row({ id: 'lee-spring', category: 'springs', name: 'Lee Spring', url: 'https://www.leespring.com/compression-springs', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A catalog compression or torsion spring with a downloadable model', notes: 'Spring specialist. Stock and custom. Heavier on springs than a general catalog.', rubric: 'Documentation and CAD are the product. Price sits under a same-day industrial distributor for a common size.' }),
  row({ id: 'century-spring', category: 'springs', name: 'Century Spring', url: 'https://www.centuryspring.com/compression-springs', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'Custom and stock compression, extension, and torsion', notes: 'Another dedicated spring house. Useful when Lee’s stock grid misses the rate.', rubric: 'Specialist catalog. Quality read is the published rate and tolerance, not a certificate checked here.' }),
  row({ id: 'misumi-springs', category: 'springs', name: 'MISUMI', url: 'https://us.misumi-ec.com/vona2/mech/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A configurable spring or gas spring with a CAD file', notes: 'Configure-to-order. Lead time is days, not the McMaster counter.', rubric: 'CAD on almost every configured part. Price is usually under McMaster for the same geometry once you can wait.' }),
  row({ id: 'smalley', category: 'springs', name: 'Smalley', url: 'https://www.smalley.com/wave-springs', quality: 4, price: 4, lead: 'days', cad: true, bestFor: 'A wave spring or retaining ring in a short axial space', notes: 'Not a general compression-spring catalog. Use it when the solid height will not fit a coil.', rubric: 'Published wave-spring ratings and CAD. Premium versus a wire coil that would have fit.' }),

  row({ id: 'automationdirect-motors', category: 'motors', name: 'AutomationDirect', url: 'https://www.automationdirect.com/adc/overview/catalog/motion_control/stepper_systems', quality: 4, price: 2, lead: 'stock', cad: true, bestFor: 'A stepper or servo with a published price and a short lead', notes: 'SureStep STP-MTR-17060 was $55 on the product page. Drive sold separately on many steppers.', rubric: 'Published price, drawings, and a wide stock. Quality is a catalog industrial brand, not a machine-tool servo house.' }),
  row({ id: 'teknic', category: 'motors', name: 'Teknic', url: 'https://teknic.com/products/clearpath-brushless-dc-servo-motors/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'An integrated servo when you do not want a separate drive', notes: 'ClearPath puts the drive in the motor. Useful on a one-off axis.', rubric: 'Good manuals and drawings. Price is above a bare stepper and under a large servo brand for a small axis.' }),
  row({ id: 'stepperonline', category: 'motors', name: 'StepperOnline', url: 'https://www.omc-stepperonline.com/stepper-motor', quality: 3, price: 1, lead: 'days', cad: true, bestFor: 'The lowest public price on a NEMA stepper', notes: 'Import catalog. Check the torque curve and the shaft detail before you release a tool.', rubric: 'Drawings exist. Documentation is thinner than AutomationDirect. Price is the low end of this list.' }),
  row({ id: 'oriental-motor', category: 'motors', name: 'Oriental Motor', url: 'https://www.orientalmotor.com/stepper-motors/index.html', quality: 5, price: 4, lead: 'days', cad: true, bestFor: 'A stepper or brushless package with a sizing guide you can cite', notes: 'The RMS example on the motor page is their Motor Sizing Basics, 27 Feb 2020.', rubric: 'Deep public documentation and CAD. You pay for that against a no-name stepper.' }),
  row({ id: 'applied-motion', category: 'motors', name: 'Applied Motion', url: 'https://www.applied-motion.com/products', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A stepper or servo drive with a published software stack', notes: 'Step-Servo and servo drives. Stock through distributors varies.', rubric: 'Industrial documentation. Mid price versus Oriental Motor and a hobby drive.' }),

  row({ id: 'smc', category: 'pneumatic', name: 'SMC', url: 'https://www.smcusa.com/products/actuators', quality: 5, price: 4, lead: 'days', cad: true, bestFor: 'A production cylinder, valve, or FRL you can reorder by part number', notes: 'The usual North American pneumatic catalog. CAD is on the configurator.', rubric: 'ISO 9001 is on SMC’s public quality pages. Price is the brand premium versus a catalog house.' }),
  row({ id: 'festo', category: 'pneumatic', name: 'Festo', url: 'https://www.festo.com/us/en/c/products/actuators/pneumatic-cylinders-id_pim69/', quality: 5, price: 4, lead: 'days', cad: true, bestFor: 'A cylinder or valve manifold when the rest of the machine is already Festo', notes: 'Strong configurator. Lead time depends on the options.', rubric: 'Same documentation class as SMC. Not the cheap bore.' }),
  row({ id: 'bimba', category: 'pneumatic', name: 'Bimba', url: 'https://www.bimba.com/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A round-body or compact cylinder in inch or metric', notes: 'Original Line is the classic round cylinder. Now under Norgren/IMI.', rubric: 'Published bore tables and CAD. Often easier to buy small quantities than a full Festo manifold.' }),
  row({ id: 'parker-pneumatic', category: 'pneumatic', name: 'Parker', url: 'https://www.parker.com/us/en/divisions/pneumatic-division.html', quality: 4, price: 4, lead: 'weeks', cad: true, bestFor: 'A NFPA or ISO cylinder when the plant already stocks Parker seals', notes: 'Division site, not one SKU. Confirm the series before you cite a lead time.', rubric: 'Large industrial brand. Price and lead time are distributor-dependent, so both sit high until you have a quote.' }),
  row({ id: 'automationdirect-air', category: 'pneumatic', name: 'AutomationDirect', url: 'https://www.automationdirect.com/adc/overview/catalog/pneumatics', quality: 4, price: 2, lead: 'stock', cad: true, bestFor: 'A Nitra cylinder or valve with a price on the page', notes: 'Nitra is their house pneumatic line. Good for a fixture, not a claim of SMC interchange on every seal.', rubric: 'Published prices and drawings. Quality is a catalog brand with a clear spec sheet.' }),

  row({ id: 'parker-hydraulic', category: 'hydraulic', name: 'Parker Hannifin', url: 'https://www.parker.com/us/en/divisions/hydraulic-cylinder-division.html', quality: 5, price: 4, lead: 'weeks', cad: true, bestFor: 'An industrial hydraulic cylinder with a repairable gland', notes: 'Use a distributor for a price. The division page is the catalog door.', rubric: 'Industrial cylinder division. Quality from the published series ratings. Price is a quote, so the rating is the usual premium versus a catalog tie-rod.' }),
  row({ id: 'enerpac', category: 'hydraulic', name: 'Enerpac', url: 'https://www.enerpac.com/en-US', quality: 4, price: 4, lead: 'days', cad: true, bestFor: 'A high-pressure workholding or lifting cylinder, not a machine axis', notes: '10,000 psi class tools. Wrong choice for a 1500 psi machine cylinder.', rubric: 'Published pressure ratings and CAD on many tools. Priced as a tool, not as a tie-rod cylinder.' }),
  row({ id: 'mcmaster-hydraulic', category: 'hydraulic', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/hydraulic-cylinders/', quality: 4, price: 4, lead: 'stock', cad: true, bestFor: 'One tie-rod cylinder this week', notes: 'Stock tie-rod and round cylinders. Fine for a clamp. A custom stroke still wants Parker or a cylinder shop.', rubric: 'Same catalog quality as their other lines. You pay for stock.' }),
  row({ id: 'rexroth-hydraulic', category: 'hydraulic', name: 'Bosch Rexroth', url: 'https://www.boschrexroth.com/en/us/products/product-groups/industrial-hydraulics/topics/cylinders/', quality: 5, price: 5, lead: 'weeks', cad: true, bestFor: 'A mill-type or CDH industrial cylinder', notes: 'Production hydraulics. Lead time is a quote.', rubric: 'Heavy industrial line. Quality from the published series. Price is the top of this list.' }),

  row({ id: 'swagelok', category: 'pressure', name: 'Swagelok', url: 'https://www.swagelok.com/en/catalog', quality: 5, price: 5, lead: 'days', cad: true, bestFor: 'A tube fitting or regulator you will leak-check and leave in the machine', notes: 'Buy through a local sales and service center. The catalog is public. The price is not a web cart.', rubric: 'The fitting brand people specify when a leak matters. Price is the top of the gas-fitting list. Quality is the published product spec and the local support.' }),
  row({ id: 'mcmaster-regulators', category: 'pressure', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/pressure-regulators/', quality: 4, price: 4, lead: 'stock', cad: true, bestFor: 'A shop air or inert-gas regulator today', notes: 'Stock regulators and fittings. Read the gas compatibility on the product page.', rubric: 'Catalog documentation. Not a Swagelok substitute on a high-purity line.' }),
  row({ id: 'smc-regulators', category: 'pressure', name: 'SMC', url: 'https://www.smcusa.com/products', quality: 5, price: 3, lead: 'days', cad: true, bestFor: 'An air regulator, filter, or soft-start in the same family as the valves', notes: 'Air preparation, not high-purity gas. Pair it with the pneumatic category.', rubric: 'Same SMC documentation standard. Price is moderate for an industrial FRL.' }),
  row({ id: 'generant', category: 'pressure', name: 'Generant', url: 'https://www.generant.com/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A relief, check, or regulator in a small gas panel', notes: 'Specialty valve maker. Confirm the pressure rating on the series page.', rubric: 'Published pressure ratings. A specialist, so the quality read is the datasheet rather than a giant catalog.' }),

  row({ id: '8020', category: 'extrusion', name: '80/20', url: 'https://8020.net/framing-options/t-slotted-profiles.html', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'Fractional inch T-slot with a cut charge you can see', notes: '1010 clear was $0.45 per inch plus $3 to cut, and the page offers a CAD file.', rubric: 'Drawings, a cut service, and a public price. Quality is a standard 6105/6063 framing system, not a structural mill cert unless you ask.' }),
  row({ id: 'misumi-frame', category: 'extrusion', name: 'MISUMI', url: 'https://us.misumi-ec.com/vona2/mech/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'Metric extrusion cut to a length with holes already in the model', notes: 'Configure the machining. The CAD matches the part you ordered.', rubric: 'CAD is the point of the configurator. Price is competitive with 80/20 once machining is included.' }),
  row({ id: 'rexroth-frame', category: 'extrusion', name: 'Bosch Rexroth', url: 'https://www.boschrexroth.com/en/us/products/product-groups/assembly-technology/', quality: 5, price: 4, lead: 'days', cad: true, bestFor: 'A metric framing system the plant already uses', notes: 'Strut profiles and connectors. Local distributors stock the common sizes.', rubric: 'Industrial framing line with published section data. Price sits above a house-brand extrusion.' }),
  row({ id: 'vention', category: 'extrusion', name: 'Vention', url: 'https://vention.io/parts-library', quality: 4, price: 4, lead: 'days', cad: true, bestFor: 'A machine frame you design in their browser and they assemble or kit', notes: 'Parts library is public. The design tool is their product.', rubric: 'CAD and a kit service. You pay for the assembly path versus raw 80/20 stick.' }),
  row({ id: 'item24', category: 'extrusion', name: 'item', url: 'https://us.item24.com/en/products/product-catalogue/construction-profiles/', quality: 4, price: 4, lead: 'days', cad: true, bestFor: 'A European metric profile when the drawing already says item', notes: 'MB building-kit profiles. Check the series against the fastener you already have.', rubric: 'Published profile data and CAD. Similar price band to Rexroth.' }),

  row({ id: 'thk', category: 'linear', name: 'THK', url: 'https://www.thk.com/us/en/', quality: 5, price: 4, lead: 'weeks', cad: true, bestFor: 'A profile rail or ballscrew you will cite by THK number', notes: 'The ballscrew page in this toolkit uses THK λ2. Buy the rail from a distributor.', rubric: 'The reference catalog for a lot of linear product. Price and lead time are distributor quotes, so price sits high.' }),
  row({ id: 'hiwin', category: 'linear', name: 'HIWIN', url: 'https://www.hiwin.com/products/linear-guideways/', quality: 4, price: 3, lead: 'weeks', cad: true, bestFor: 'A profile rail when THK lead time is the problem', notes: 'Interchange is not automatic. Match the carriage code.', rubric: 'Published accuracy grades and CAD. Usually the less expensive industrial rail versus THK.' }),
  row({ id: 'thomson', category: 'linear', name: 'Thomson', url: 'https://www.thomsonlinear.com/en/products/linear-bearings-and-guides', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A round-shaft bearing or a metric ballscrew', notes: 'Round rail and ball screws. Profile rail is not their only story.', rubric: 'Long-standing catalog with CAD. Mid price for round-shaft linear bearings.' }),
  row({ id: 'misumi-linear', category: 'linear', name: 'MISUMI', url: 'https://us.misumi-ec.com/vona2/mech/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A configured shaft, bushing, or compact rail with CAD', notes: 'Good for the one-off length. A high-load profile rail still wants THK or HIWIN.', rubric: 'Configurator CAD. Price is moderate. Quality is the published grade on that family, which varies.' }),
  row({ id: 'igus-linear', category: 'linear', name: 'igus', url: 'https://www.igus.com/drylin', quality: 4, price: 2, lead: 'days', cad: true, bestFor: 'A dry-running slide when you will not lubricate a ball rail', notes: 'Plastic liners. Do not use the ball-rail life equation on them.', rubric: 'Excellent CAD and a life calculator of their own. Price is the low end for a guided axis. Load is not a steel ball rail.' }),

  row({ id: 'skf', category: 'bearings', name: 'SKF', url: 'https://www.skf.com/us/products/rolling-bearings', quality: 5, price: 4, lead: 'days', cad: true, bestFor: 'A bearing number you can look up in the SKF catalog and buy anywhere', notes: 'The life page sends you here for the part number. C and C0 come from that catalog.', rubric: 'The catalog the ISO 281 examples are written against. Price is a bearing-house premium versus a no-name 6204.' }),
  row({ id: 'mcmaster-bearings', category: 'bearings', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/bearings/', quality: 4, price: 4, lead: 'stock', cad: true, bestFor: 'One bearing today, with the ABEC or clearance called out', notes: 'Stock deep-groove, needle, and mounted units. The dynamic rating is on the product page. Use it in the life calculator.', rubric: 'Clear product data. You pay for one-piece stock.' }),
  row({ id: 'nsk', category: 'bearings', name: 'NSK', url: 'https://www.nsk.com/products/ball-bearings/', quality: 5, price: 4, lead: 'days', cad: true, bestFor: 'A precision or standard ball bearing with a published C', notes: 'Same job as SKF. Pick the one your distributor stocks.', rubric: 'Published catalog ratings. Quality read matches SKF. Price is the same band.' }),
  row({ id: 'igus-bearings', category: 'bearings', name: 'igus', url: 'https://www.igus.com/', quality: 4, price: 2, lead: 'days', cad: true, bestFor: 'A plain bearing with no oil', notes: 'Not a rolling bearing. Do not put an iglidur number into the ISO 281 exponent.', rubric: 'Published pv ratings and CAD. Inexpensive versus a rolling bearing that needed a seal and grease.' }),

  row({ id: 'mcmaster-fasteners', category: 'fasteners', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/screws/', quality: 4, price: 4, lead: 'stock', cad: true, bestFor: 'A grade-marked bolt in a small quantity with a material cert on request', notes: 'The bolt page’s thread table is generic. Buy the grade you calculated.', rubric: 'Traceable stock and drawings. Price is high per piece and low per hour of waiting.' }),
  row({ id: 'misumi-fasteners', category: 'fasteners', name: 'MISUMI', url: 'https://us.misumi-ec.com/vona2/mech/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A configured shoulder bolt, locating bolt, or fastener with CAD', notes: 'Good when the fastener is also a precision pin.', rubric: 'CAD and a configurable catalog. Cheaper than McMaster if the ship date is acceptable.' }),
  row({ id: 'fastenal', category: 'fasteners', name: 'Fastenal', url: 'https://www.fastenal.com/product/fasteners', quality: 4, price: 3, lead: 'stock', cad: false, bestFor: 'A bin of production bolts and a local branch', notes: 'Vending and branch stock. CAD is not the reason to go here.', rubric: 'Industrial distributor. Quality is the grade you order. Price is better in volume than a one-piece catalog.' }),
  row({ id: 'boltdepot', category: 'fasteners', name: 'Bolt Depot', url: 'https://www.boltdepot.com/', quality: 3, price: 2, lead: 'stock', cad: false, bestFor: 'A small box of a common size with the price on the page', notes: 'Retail fastener store. Fine for a prototype. Ask for certs if the joint is structural.', rubric: 'Clear size charts. Less documentation than McMaster. Lower piece price.' }),
  row({ id: 'grainger-fasteners', category: 'fasteners', name: 'Grainger', url: 'https://www.grainger.com/category/fasteners', quality: 3, price: 4, lead: 'stock', cad: false, bestFor: 'A fastener the plant already buys on a Grainger account', notes: 'Branch pickup. The product data is thinner than a manufacturer catalog.', rubric: 'Convenience and an account, not a CAD library. Price is often the high end.' }),

  row({ id: 'ruland', category: 'collars', name: 'Ruland', url: 'https://www.ruland.com/products/shaft-collars', quality: 5, price: 4, lead: 'stock', cad: true, bestFor: 'A shaft collar or rigid coupling with a published bore and a CAD file', notes: 'Clamp collars and couplings. The usual small-machine choice.', rubric: 'Tight published tolerances and CAD. You pay more than a set-screw collar from a general catalog.' }),
  row({ id: 'mcmaster-collars', category: 'collars', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/shaft-collars/', quality: 4, price: 4, lead: 'stock', cad: true, bestFor: 'One collar or a jaw coupling today', notes: 'Stock. Check the bore and the screw size against the shaft you calculated.', rubric: 'Same-day catalog. Price matches the convenience. Quality is fine for a clamp collar.' }),
  row({ id: 'sdp-couplings', category: 'collars', name: 'SDP/SI', url: 'https://www.sdp-si.com/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A small coupling, pulley, or gear in one catalog', notes: 'Designatronics. Good inch and metric instrument sizes.', rubric: 'Long catalog with drawings. Mid price. Quality is the published bore and backlash, which you have to read.' }),
  row({ id: 'misumi-collars', category: 'collars', name: 'MISUMI', url: 'https://us.misumi-ec.com/vona2/mech/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A configurable collar or coupling bore', notes: 'Useful when the bore is an odd size.', rubric: 'Configurator CAD. Price under a same-day collar for a special bore.' }),

  row({ id: 'gates', category: 'belts', name: 'Gates', url: 'https://www.gates.com/us/en/power-transmission.html', quality: 5, price: 3, lead: 'days', cad: true, bestFor: 'A synchronous or V-belt whose power table you will actually use', notes: 'The belt page’s N/mm figures are a screen. Confirm width on the Gates (or other maker) table.', rubric: 'The power-transmission catalog people cite. Quality is that published rating. Price is a normal industrial belt, not a hobby GT2 loop.' }),
  row({ id: 'sdp-belts', category: 'belts', name: 'SDP/SI', url: 'https://www.sdp-si.com/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A small GT or MXL pulley and a matching belt', notes: 'Instrument sizes. A 5M or 8M industrial drive may still want Gates.', rubric: 'Drawings for small pulleys. Mid price. Not the high-power catalog.' }),
  row({ id: 'mcmaster-belts', category: 'belts', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/timing-belts/', quality: 4, price: 4, lead: 'stock', cad: true, bestFor: 'One HTD belt and two pulleys this week', notes: 'Stock profiles. Read the pitch and the width against the screen on the belt page.', rubric: 'Stock and drawings. Convenience premium.' }),
  row({ id: 'tsubaki', category: 'belts', name: 'U.S. Tsubaki', url: 'https://www.ustsubaki.com/roller-chain.html', quality: 5, price: 3, lead: 'days', cad: true, bestFor: 'ANSI roller chain with a published minimum tensile', notes: 'The chain tensile numbers on the belt page cite Tsubaki G8 / DID public minima. Confirm the ISO size separately.', rubric: 'Published tensile and a lubrication guide. Quality is that catalog. Price is a normal chain house.' }),
  row({ id: 'misumi-belts', category: 'belts', name: 'MISUMI', url: 'https://us.misumi-ec.com/vona2/mech/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A timing pulley bored and tapped the way the shaft needs', notes: 'Configurable pulleys. The belt length still has to be a stock tooth count.', rubric: 'CAD of the machined pulley. Price is reasonable once the bore is special.' }),

  row({ id: 'boston-gear', category: 'gears', name: 'Boston Gear', url: 'https://www.bostongear.com/products', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A catalog spur, worm, or gearbox', notes: 'Altra brand. Stock gears and reducers.', rubric: 'Industrial catalog ratings. Mid price. Quality is the published torque, which you still derate.' }),
  row({ id: 'khk', category: 'gears', name: 'KHK', url: 'https://www.khkgears.us/', quality: 5, price: 3, lead: 'days', cad: true, bestFor: 'A stock spur or helical with a module and a CAD file', notes: 'The gear you buy when the Lewis page told you the face and the module.', rubric: 'Detailed catalog and CAD. Quality is that published grade. Price is fair for a finished gear.' }),
  row({ id: 'sdp-gears', category: 'gears', name: 'SDP/SI', url: 'https://www.sdp-si.com/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A fine-pitch instrument gear', notes: 'Small modules and diametral pitches. Not a large industrial reducer.', rubric: 'Drawings for small gears. Same band as their belts.' }),
  row({ id: 'misumi-gears', category: 'gears', name: 'MISUMI', url: 'https://us.misumi-ec.com/vona2/mech/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A gear with a configured bore', notes: 'Useful when the bore and the hub length are the hard part.', rubric: 'Configurator. Quality follows the gear grade you select on the page.' }),
  row({ id: 'neugart', category: 'gears', name: 'Neugart', url: 'https://www.neugart.com/en', quality: 5, price: 5, lead: 'weeks', cad: true, bestFor: 'A precision planetary on a servo', notes: 'Not a $40 spur. Use it when backlash is the requirement.', rubric: 'Published backlash and life. Price is the top of this category. Quality is a servo gearbox, not a catalog spur.' }),

  row({ id: 'onlinemetals', category: 'stock', name: 'OnlineMetals', url: 'https://www.onlinemetals.com/', quality: 4, price: 3, lead: 'days', cad: false, bestFor: 'A cut bar, plate, or tube with the alloy named', notes: 'Retail metal. Ask for a cert on a structural part.', rubric: 'Alloy and temper are on the page. No CAD, because it is stock. Price is a small-quantity retail cut.' }),
  row({ id: 'mcmaster-stock', category: 'stock', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/raw-materials/', quality: 4, price: 4, lead: 'stock', cad: false, bestFor: 'A short bar or a plastic plate in the same box as the fasteners', notes: 'Convenient. Expensive per pound versus a metal house.', rubric: 'Material callouts are clear. Price is the convenience premium.' }),
  row({ id: 'metalsupermarkets', category: 'stock', name: 'Metal Supermarkets', url: 'https://www.metalsupermarkets.com/', quality: 4, price: 3, lead: 'days', cad: false, bestFor: 'A local cut of aluminum, steel, or stainless', notes: 'Storefronts. Good when the piece is too heavy to ship cheaply.', rubric: 'Mill grades, local cut. Quality is the cert you request. Price is small-lot retail.' }),
  row({ id: 'professional-plastics', category: 'stock', name: 'Professional Plastics', url: 'https://www.professionalplastics.com/', quality: 4, price: 3, lead: 'days', cad: false, bestFor: 'Acetal, PTFE, PEEK, or a sheet the metal catalog does not stock', notes: 'Plastic distributor. Check the grade against the chemical and the temperature.', rubric: 'Grade names and data sheets. Mid price for engineering plastic.' }),

  row({ id: 'sendcutsend', category: 'quotes', name: 'SendCutSend', url: 'https://sendcutsend.com/', quality: 4, price: 2, lead: 'days', cad: false, bestFor: 'A laser-cut sheet-metal part from a DXF, with bending', notes: 'Instant or fast quote on flat and bent parts. Not a precision-machined pocket.', rubric: 'Published materials and a bend guide. Price is the low end for a one-off sheet part. Quality is a production laser shop, not a toolroom.' }),
  row({ id: 'sendcutsend-sheet', category: 'sheet', name: 'SendCutSend', url: 'https://sendcutsend.com/', quality: 4, price: 2, lead: 'days', cad: false, bestFor: 'Laser-cut and bent sheet with a published material list', notes: 'Flat and formed parts from a DXF. Read their bend rules before you call a radius they will not form.', rubric: 'Public materials and a bend guide. A production laser shop. Price is the low end for a one-off formed part.' }),
  row({ id: 'oshcut-sheet', category: 'sheet', name: 'OSH Cut', url: 'https://www.oshcut.com/', quality: 4, price: 2, lead: 'days', cad: false, bestFor: 'A flat laser or waterjet blank with a live price', notes: 'Strong on flat cutting. Formed parts are more limited than a brake shop.', rubric: 'Public pricing. Inexpensive flats. Quality is a laser shop with a written spec.' }),
  row({ id: 'xometry-sheet', category: 'sheet', name: 'Xometry', url: 'https://www.xometry.com/capabilities/', quality: 4, price: 3, lead: 'days', cad: false, bestFor: 'Sheet plus machining when one upload should cover both', notes: 'A network. The tolerance on the quote is the tolerance, not the brochure.', rubric: 'The quote names the process. Quality varies by the shop in the network, so this stays a 4.' }),
  row({ id: 'protolabs-sheet', category: 'sheet', name: 'Protolabs', url: 'https://www.protolabs.com/', quality: 4, price: 4, lead: 'days', cad: false, bestFor: 'A formed prototype on a short, stated lead time', notes: 'Quick-turn sheet and machining. A simple bracket is often cheaper at a local laser shop.', rubric: 'Documented processes and a fast lead. You pay for the speed.' }),
  row({ id: 'onlinemetals-sheet', category: 'sheet', name: 'OnlineMetals', url: 'https://www.onlinemetals.com/', quality: 4, price: 3, lead: 'days', cad: false, bestFor: 'A cut blank of 5052, 6061, CRS, or stainless', notes: 'Material, not a brake shop. Ask for the cert if the temper matters.', rubric: 'Alloy and temper are on the page. Small-quantity retail cut. No claim that a particular program buys here.' }),
  row({ id: 'mcmaster-sheet', category: 'sheet', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/raw-materials/', quality: 4, price: 4, lead: 'stock', cad: false, bestFor: 'One sheet or a small blank today', notes: 'Stock aluminum, steel, and stainless. Expensive per kilogram, fast.', rubric: 'Clear alloy callouts and same-day stock. The price is the convenience.' }),
  row({ id: 'xometry', category: 'quotes', name: 'Xometry', url: 'https://www.xometry.com/capabilities/', quality: 4, price: 3, lead: 'days', cad: false, bestFor: 'CNC, sheet, or printing when you want one upload and several processes', notes: 'Network of shops. Read the tolerance they actually quote.', rubric: 'The quote states the process. Quality varies by the shop in the network, so this is a 4, not a 5. Price is mid for a prototype.' }),
  row({ id: 'protolabs', category: 'quotes', name: 'Protolabs', url: 'https://www.protolabs.com/', quality: 4, price: 4, lead: 'days', cad: false, bestFor: 'A machined or molded prototype on a short, predictable lead', notes: 'Their own machines for a lot of the quick-turn work. More expensive than a local shop for a simple plate.', rubric: 'Documented processes and a fast lead. Price is the speed premium.' }),
  row({ id: 'oshcut', category: 'quotes', name: 'OSH Cut', url: 'https://www.oshcut.com/', quality: 4, price: 2, lead: 'days', cad: false, bestFor: 'A laser or waterjet flat part with a live price', notes: 'Flat cutting. Bending is limited compared with SendCutSend.', rubric: 'Public pricing and material list. Inexpensive flat parts. Quality is a laser shop with a clear spec.' }),

  row({ id: 'digikey', category: 'sensors', name: 'Digi-Key', url: 'https://www.digikey.com/en/products/filter/sensors-transducers', quality: 4, price: 3, lead: 'stock', cad: false, bestFor: 'A sensor, switch, or connector with a datasheet and a stock count', notes: 'The datasheet is the maker’s. Digi-Key is the counter.', rubric: 'Datasheets linked, real stock. Price is distributor retail. Quality is whichever manufacturer you pick.' }),
  row({ id: 'mouser', category: 'sensors', name: 'Mouser', url: 'https://www.mouser.com/c/sensors/', quality: 4, price: 3, lead: 'stock', cad: false, bestFor: 'The same part when Digi-Key is out', notes: 'Use the manufacturer datasheet, not the category blurb.', rubric: 'Same class as Digi-Key. Price is similar. Pick the one that has stock.' }),
  row({ id: 'automationdirect-sensors', category: 'sensors', name: 'AutomationDirect', url: 'https://www.automationdirect.com/adc/overview/catalog/sensors_-z-_encoders', quality: 4, price: 2, lead: 'stock', cad: true, bestFor: 'A prox, photoeye, or limit switch on a machine, with a cable', notes: 'Industrial form factors. Less selection than Digi-Key on board-level sensors.', rubric: 'Published prices and wiring diagrams. Good quality for a machine sensor. Lower price than a specialty sensor brand.' }),
  row({ id: 'balluff', category: 'sensors', name: 'Balluff', url: 'https://www.balluff.com/en-us/products', quality: 5, price: 4, lead: 'days', cad: true, bestFor: 'An industrial prox or RFID when the environment is ugly', notes: 'Machine-side sensors. Overkill for a bench switch.', rubric: 'Industrial sensor house with CAD and a catalog. Price is above AutomationDirect.' }),
  row({ id: 'omron', category: 'sensors', name: 'Omron', url: 'https://automation.omron.com/en/us/products/category/sensors', quality: 5, price: 4, lead: 'days', cad: true, bestFor: 'A photoeye or prox the controls guy already knows', notes: 'Automation sensors, not the component-distributor long tail.', rubric: 'Published sensing distances and CAD. Brand premium versus a house-brand prox.' }),

  row({ id: 'igus-cable', category: 'cable', name: 'igus', url: 'https://www.igus.com/cable-carriers', quality: 5, price: 3, lead: 'days', cad: true, bestFor: 'A cable carrier sized with their fill rules', notes: 'The carrier page’s 60% fill is a screen. igus will want their own fill and a chainflex cable if the bend is continuous.', rubric: 'The carrier catalog, with CAD and a life tool. Quality is that system. Price is moderate for a carrier that will actually cycle.' }),
  row({ id: 'mcmaster-cable', category: 'cable', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/cable-carriers/', quality: 4, price: 4, lead: 'stock', cad: true, bestFor: 'A short carrier and some cable today', notes: 'Fine for a slow axis. A high-cycle axis wants a carrier-rated cable.', rubric: 'Stock and drawings. Convenience price.' }),
  row({ id: 'panduit', category: 'cable', name: 'Panduit', url: 'https://www.panduit.com/en/products/wire-routing-management-protection.html', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'Duct, ties, and labels inside a panel', notes: 'Panel wire management, not a moving carrier.', rubric: 'Industrial wiring products with drawings. Mid price through distribution.' }),
  row({ id: 'hellermann', category: 'cable', name: 'HellermannTyton', url: 'https://www.hellermanntyton.com/products', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'Ties, mounts, and heat shrink with a real spec', notes: 'Use the tensile rating on the tie. A consumer tie is not the same part.', rubric: 'Published tie ratings. Similar band to Panduit.' }),

  row({ id: 'carr-lane', category: 'fixture', name: 'Carr Lane', url: 'https://www.carrlane.com/en-us/product', quality: 5, price: 3, lead: 'stock', cad: true, bestFor: 'A locating pin, clamp, or bushing with a CAD file and a catalog formula', notes: 'The locating-pin page points here for the real pin. Their catalog states the fit.', rubric: 'The fixture catalog. CAD, tolerances, and stock. Price is fair for a standard pin. Quality is why the page cites them.' }),
  row({ id: 'jergens', category: 'fixture', name: 'Jergens', url: 'https://www.jergensinc.com/Products', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A hoist ring, a clamp, or a fixture plate', notes: 'Workholding and lifting. Read the rated load. It is not a guess.', rubric: 'Published ratings and CAD. Same class of fixture house as Carr Lane, slightly less of a locating-pin catalog.' }),
  row({ id: 'fixtureworks', category: 'fixture', name: 'Fixtureworks', url: 'https://www.fixtureworks.com/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'Imao, OK-Vise, and other fixture parts in one place', notes: 'A distributor of several fixture lines, including quarter-turn fasteners.', rubric: 'CAD from the lines they carry. Quality follows that line. Price is catalog distribution.' }),
  row({ id: 'destaco', category: 'fixture', name: 'DESTACO', url: 'https://www.destaco.com/', quality: 4, price: 3, lead: 'days', cad: true, bestFor: 'A toggle clamp or a pneumatic clamp with a holding force', notes: 'Use their holding-force chart. The fixture page’s μN is only a screen.', rubric: 'Published clamp forces and CAD. Mid price for a named clamp.' }),
  row({ id: 'mcmaster-fixture', category: 'fixture', name: 'McMaster-Carr', url: 'https://www.mcmaster.com/products/toggle-clamps/', quality: 4, price: 4, lead: 'stock', cad: true, bestFor: 'A toggle clamp or a pin this afternoon', notes: 'Stock. The holding force on the page is what you design to, not a slogan.', rubric: 'Same-day fixture parts. Price is the stock premium versus Carr Lane in volume.' }),
]

export function suppliersIn(category: SupplierCategory | 'all'): Supplier[] {
  return category === 'all' ? SUPPLIERS : SUPPLIERS.filter((supplier) => supplier.category === category)
}

export function supplierValue(supplier: Pick<Supplier, 'quality' | 'price'>): number {
  return supplier.quality - (supplier.price - 3)
}

export function leadRank(lead: Lead): number {
  return { stock: 0, days: 1, weeks: 2, quote: 3 }[lead]
}

export function leadLabel(lead: Lead): string {
  return { stock: 'Stock, often next day', days: 'A few days', weeks: 'Weeks, or a distributor', quote: 'Quote' }[lead]
}

export function priceMarks(price: number): string {
  return '$'.repeat(Math.min(5, Math.max(1, Math.round(price))))
}
