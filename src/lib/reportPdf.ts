import type { ReportDocument } from '@/lib/report'

export async function downloadPdf(document: ReportDocument, filename: string) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'pt', format: 'letter' })
  const margin = 48
  const width = pdf.internal.pageSize.getWidth()
  const height = pdf.internal.pageSize.getHeight()
  let y = margin
  let page = 1

  const footer = () => {
    pdf.setFont('times', 'normal')
    pdf.setFontSize(9)
    pdf.setTextColor(90)
    pdf.text(`${document.meta.project}  ·  rev ${document.meta.revision || '—'}  ·  ${document.meta.date}  ·  ${page}`, margin, height - 28)
    pdf.setTextColor(20)
  }

  const next = () => {
    footer()
    pdf.addPage()
    page += 1
    y = margin
    pdf.setFont('times', 'bold')
    pdf.setFontSize(10)
    pdf.text('Bench design record', margin, y)
    y += 18
  }

  const ensure = (needed: number) => {
    if (y + needed > height - 48) next()
  }

  const paragraph = (text: string, size = 11, gap = 14) => {
    pdf.setFont('times', 'normal')
    pdf.setFontSize(size)
    const lines = pdf.splitTextToSize(text, width - margin * 2) as string[]
    for (const line of lines) {
      ensure(gap)
      pdf.text(line, margin, y)
      y += gap
    }
  }

  pdf.setDrawColor(28, 25, 21)
  pdf.setLineWidth(1.2)
  pdf.line(margin, margin + 46, width - margin, margin + 46)
  pdf.setFont('times', 'bold')
  pdf.setFontSize(9)
  pdf.setTextColor(141, 78, 22)
  pdf.text('BENCH DESIGN RECORD', margin, margin)
  pdf.setTextColor(20)
  pdf.setFontSize(18)
  pdf.text(document.meta.project || 'Untitled project', margin, margin + 22)
  pdf.setFont('times', 'normal')
  pdf.setFontSize(11)
  pdf.text(`Author  ${document.meta.author || '—'}`, width - margin - 180, margin + 8)
  pdf.text(`Revision  ${document.meta.revision || '—'}`, width - margin - 180, margin + 22)
  pdf.text(`Date  ${document.meta.date}`, width - margin - 180, margin + 36)
  y = margin + 68

  if (document.meta.notes.trim()) {
    pdf.setFont('times', 'bold')
    pdf.setFontSize(13)
    ensure(18)
    pdf.text('Notes', margin, y)
    y += 16
    paragraph(document.meta.notes.trim())
    y += 6
  }

  for (const section of document.sections) {
    pdf.setFont('times', 'bold')
    pdf.setFontSize(13)
    ensure(20)
    pdf.text(section.title, margin, y)
    y += 16
    if (section.body.length === 0) paragraph('Nothing in this section.')
    else for (const block of section.body) paragraph(block)
    y += 8
  }

  y += 8
  pdf.setFont('times', 'bold')
  pdf.setFontSize(13)
  ensure(20)
  pdf.text('Sign-off', margin, y)
  y += 16
  paragraph('Prepared: ____________________    Date: __________')
  paragraph('Checked: ____________________    Date: __________')
  paragraph('Approved: ____________________    Date: __________')
  y += 8
  paragraph('Personal engineering notes. Typical published data and textbook formulas. Not a released-design allowable and not company data.', 9, 12)
  footer()
  pdf.save(filename)
}
