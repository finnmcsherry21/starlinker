export type ReportMeta = {
  project: string
  author: string
  revision: string
  date: string
  notes: string
}

export type BoltFigure = {
  kind: 'bolts'
  bolts: { id: string; x: number; y: number; tone: 'pass' | 'warn' | 'fail'; label: string }[]
}

export type ReportSection = {
  id: string
  title: string
  body: string[]
  figure?: BoltFigure
}

function figureSvg(figure: BoltFigure): string {
  const xs = figure.bolts.map((bolt) => bolt.x)
  const ys = figure.bolts.map((bolt) => bolt.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const span = Math.max(maxX - minX, maxY - minY, 1)
  const pad = span * 0.2
  const x0 = (minX + maxX) / 2 - span / 2 - pad
  const y0 = (minY + maxY) / 2 - span / 2 - pad
  const size = span + pad * 2
  const color = { pass: '#1f7a4d', warn: '#a15c07', fail: '#b42318' }
  const circles = figure.bolts.map((bolt) => {
    const sx = ((bolt.x - x0) / size) * 220
    const sy = 220 - ((bolt.y - y0) / size) * 220
    return `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="8" fill="${color[bolt.tone]}" /><text x="${(sx + 10).toFixed(1)}" y="${(sy + 4).toFixed(1)}" font-size="11" fill="#1c1915">${escapeHtml(bolt.label)}</text>`
  }).join('')
  return `<figure class="pattern"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="Bolt pattern">${circles}</svg><figcaption>Bolt pattern, coordinates in millimetres. Green margin at least 0, amber within 0.1 under, red further under.</figcaption></figure>`
}

export type ReportDocument = {
  meta: ReportMeta
  sections: ReportSection[]
}

const DISCLAIMER =
  'Personal engineering notes. Typical published data and textbook formulas. Not a released-design allowable and not company data.'

export function reportMarkdown(document: ReportDocument): string {
  const { meta, sections } = document
  const lines = [
    `# ${meta.project || 'Untitled project'}`,
    '',
    `| | |`,
    `| --- | --- |`,
    `| Author | ${meta.author || '—'} |`,
    `| Revision | ${meta.revision || '—'} |`,
    `| Date | ${meta.date} |`,
    '',
  ]
  if (meta.notes.trim()) {
    lines.push('## Notes', '', meta.notes.trim(), '')
  }
  for (const section of sections) {
    lines.push(`## ${section.title}`, '')
    if (section.body.length === 0) lines.push('_Nothing selected in this section._', '')
    else lines.push(...section.body.flatMap((paragraph) => [paragraph, '']))
  }
  lines.push(
    '## Sign-off',
    '',
    'Prepared: ____________________  Date: __________',
    '',
    'Checked: ____________________  Date: __________',
    '',
    'Approved: ____________________  Date: __________',
    '',
    '---',
    '',
    DISCLAIMER,
    '',
  )
  return lines.join('\n')
}

export function reportHtml(document: ReportDocument): string {
  const { meta, sections } = document
  const sectionHtml = sections
    .map(
      (section) => `<section><h2>${escapeHtml(section.title)}</h2>${
        section.figure ? figureSvg(section.figure) : ''
      }${
        section.body.length === 0
          ? '<p class="empty">Nothing selected in this section.</p>'
          : section.body.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')
      }</section>`,
    )
    .join('')
  const notes = meta.notes.trim() ? `<section><h2>Notes</h2><p>${escapeHtml(meta.notes.trim())}</p></section>` : ''
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(meta.project || 'Bench report')}</title>
<style>
  body { font-family: "IBM Plex Sans", "Segoe UI", sans-serif; color: #1c1915; margin: 0; background: #f4f0e8; }
  main { max-width: 800px; margin: 24px auto; background: #fff; padding: 32px 36px; }
  header { display: grid; grid-template-columns: 1fr auto; gap: 12px; border-bottom: 2px solid #1c1915; padding-bottom: 12px; }
  h1 { font-size: 22px; margin: 0; }
  .kicker { letter-spacing: 0.14em; text-transform: uppercase; font-size: 11px; color: #8d4e16; margin: 0 0 4px; }
  table { border-collapse: collapse; font-size: 13px; }
  td { padding: 2px 12px 2px 0; }
  h2 { font-size: 15px; margin: 22px 0 8px; }
  p { font-size: 14px; line-height: 1.45; margin: 0 0 8px; white-space: pre-wrap; }
  section { break-inside: avoid; page-break-inside: avoid; }
  figure.pattern { margin: 8px 0 12px; }
  figure.pattern svg { width: 220px; height: 220px; }
  figcaption { font-size: 12px; color: #5f584e; margin-top: 4px; }
  @page { margin: 16mm; }
  @media print { body { background: #fff; } main { margin: 0; max-width: none; box-shadow: none; } }
  .empty { color: #5f584e; }
  footer { margin-top: 28px; border-top: 1px solid #ddd3c4; padding-top: 8px; font-size: 12px; color: #5f584e; }
</style>
</head>
<body>
<main>
<header>
  <div>
    <p class="kicker">Bench design record</p>
    <h1>${escapeHtml(meta.project || 'Untitled project')}</h1>
  </div>
  <table>
    <tr><td>Author</td><td>${escapeHtml(meta.author || '—')}</td></tr>
    <tr><td>Revision</td><td>${escapeHtml(meta.revision || '—')}</td></tr>
    <tr><td>Date</td><td>${escapeHtml(meta.date)}</td></tr>
  </table>
</header>
${notes}
${sectionHtml}
<section>
  <h2>Sign-off</h2>
  <p>Prepared: ____________________ &nbsp; Date: __________</p>
  <p>Checked: ____________________ &nbsp; Date: __________</p>
  <p>Approved: ____________________ &nbsp; Date: __________</p>
</section>
<footer>${escapeHtml(DISCLAIMER)}</footer>
</main>
</body>
</html>`
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
