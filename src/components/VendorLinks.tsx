export function VendorLinks({ links }: { links: { href: string; label: string }[] }) {
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {links.map((link) => (
        <li key={link.href}>
          <a className="text-accent-2 underline-offset-2 hover:underline" href={link.href} target="_blank" rel="noreferrer">
            {link.label}
          </a>
        </li>
      ))}
    </ul>
  )
}

export const LIFE_LINKS = [
  { href: 'https://www.skf.com/us/digital-tools/select-and-evaluate/product-select', label: 'SKF Product Select' },
  { href: 'https://www.skf.com/group/products/rolling-bearings/principles-of-rolling-bearing-selection/bearing-selection-process/bearing-size/size-selection-based-on-rating-life/skf-rating-life', label: 'SKF rating life' },
  { href: 'https://www.thk.com/us/en/products/lm_guide/selection/0003/', label: 'THK LM guide load' },
]

export const SCREW_LINKS = [
  { href: 'https://www.thk.com/us/en/products/ball_screw/selection/0007/', label: 'THK permissible speed' },
  { href: 'https://www.thk.com/us/en/products/ball_screw/selection/0010/', label: 'THK service life' },
  { href: 'https://www.thk.com/us/en/products/ball_screw/selection/0006/', label: 'THK axial load' },
]

export const AIR_LINKS = [
  { href: 'https://www.festo.com/us/en/s/air-consumption', label: 'Festo air consumption' },
  { href: 'https://www.smc.eu/en-gb/products/engineering-tools/vacuum-components-selector', label: 'SMC vacuum selector' },
  { href: 'https://www.festo.com/us/en/s/smart-vacuum', label: 'Festo vacuum design' },
]

export const SAFETY_LINKS = [
  { href: 'https://www.dguv.de/ifa/praxishilfen/practical-solutions-machine-safety/software-sistema/index.jsp', label: 'IFA SISTEMA' },
  { href: 'https://www.dguv.de/ifa/praxishilfen/practical-solutions-machine-safety/performance-level-calculator/index.jsp', label: 'IFA performance level calculator' },
]
