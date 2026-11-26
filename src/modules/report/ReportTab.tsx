import { useEffect, useMemo, useState } from 'react'
import { Empty, Page } from '@/components/Page'
import { Button } from '@/components/ui'
import { downloadBlob } from '@/lib/backup'
import { REPORT_FLAGS, buildReport, type ReportFlags } from '@/lib/buildReport'
import { listRecords, type LibraryRecord } from '@/lib/libraryDb'
import { reportHtml, reportMarkdown } from '@/lib/report'
import { downloadPdf } from '@/lib/reportPdf'
import { buildPacket } from '@/lib/workbook'
import { useApp } from '@/state/useApp'

const INITIAL: ReportFlags = {
  notes: true,
  calcs: true,
  bom: true,
  stacks: true,
  cpk: true,
  fai: true,
  fmea: true,
  risks: true,
  tracker: true,
  takt: true,
  checks: true,
  library: false,
  joints: true,
}

export function ReportTab() {
  const app = useApp()
  const [flags, setFlags] = useState<ReportFlags>(INITIAL)
  const [records, setRecords] = useState<LibraryRecord[]>([])
  const [libraryReady, setLibraryReady] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    listRecords()
      .then((rows) => {
        if (!live) return
        setRecords(rows)
        setLibraryReady(true)
      })
      .catch(() => {
        if (!live) return
        setRecords([])
        setLibraryReady(true)
      })
    return () => {
      live = false
    }
  }, [])
  const document = useMemo(() => {
    if (!app.activeProjectId) return null
    const titles = records.map((record) => `${record.kind}: ${record.title}`)
    const saved = records.filter((record) => record.tags.includes('bolted-joint')).map((record) => record.summary || record.title)
    const joints = libraryReady ? saved : ['Loading saved joints.']
    return buildReport(appAsState(app), app.activeProjectId, flags, titles, joints)
  }, [app, flags, libraryReady, records])
  if (!app.activeProject) return <Empty>Create a project before a report.</Empty>
  if (!document) return null
  const html = reportHtml(document)
  const filename = `${(app.activeProject.name || 'bench').replace(/[^\w\- ]+/g, '')}-rev-${app.activeProject.revision || 'A'}`

  return (
    <Page
      kicker="Project"
      title="Report"
      lede="Pick the sections. This is the design-review packet: the preview, the PDF, and an Excel workbook with live stack formulas and a Prepared, Checked, Approved block."
      actions={
        <>
          <Button onClick={() => downloadBlob(`${filename}.md`, new Blob([reportMarkdown(document)], { type: 'text/markdown' }))}>Markdown</Button>
          <Button variant="secondary" onClick={() => downloadBlob(`${filename}.html`, new Blob([html], { type: 'text/html' }))}>HTML</Button>
          <Button variant="secondary" onClick={async () => {
            if (!app.activeProjectId) return
            try {
              const buffer = await buildPacket(appAsState(app), app.activeProjectId)
              downloadBlob(`${filename}.xlsx`, new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
              setMessage(null)
            } catch (caught) {
              setMessage(caught instanceof Error ? caught.message : 'Could not build the workbook.')
            }
          }}>Excel</Button>
          <Button variant="secondary" onClick={async () => {
            try {
              await downloadPdf(document, `${filename}.pdf`)
              setMessage(null)
            } catch (caught) {
              setMessage(caught instanceof Error ? caught.message : 'Could not build the PDF.')
            }
          }}>PDF</Button>
        </>
      }
    >
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">Report sections</legend>
        {REPORT_FLAGS.map((flag) => (
          <label key={flag.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={flags[flag.id]}
              onChange={(event) => setFlags((current) => ({ ...current, [flag.id]: event.target.checked }))}
            />
            {flag.label}
          </label>
        ))}
      </fieldset>
      {message ? <p className="text-sm text-fail">{message}</p> : null}
      <iframe title="Report preview" className="h-[640px] w-full rounded-lg border border-line bg-white" sandbox="" srcDoc={html} />
    </Page>
  )
}

function appAsState(app: ReturnType<typeof useApp>) {
  return {
    version: 2 as const,
    theme: app.theme,
    activeMaterialId: app.materialId,
    activeProjectId: app.activeProjectId,
    projects: app.projects,
    calcs: app.calcs,
    bom: app.bom,
    stacks: app.stacks,
    cpk: app.cpk,
    fai: app.fai,
    fmea: app.fmea,
    risks: app.risks,
    todos: app.todos,
    gantt: app.gantt,
    checks: app.checks,
    takt: app.takt,
    drafts: app.drafts,
    lastHash: '',
    pendingHash: null,
    jointPresets: app.jointPresets ?? [],
    customFasteners: app.customFasteners ?? [],
    customMaterials: app.customMaterials ?? [],
  }
}
