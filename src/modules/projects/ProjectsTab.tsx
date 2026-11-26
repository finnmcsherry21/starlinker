import { useState } from 'react'
import { Button, Input, TextArea } from '@/components/ui'
import { calculatorMeta } from '@/data/catalog'
import { useApp } from '@/state/useApp'

export function ProjectsTab() {
  const {
    projects,
    calcs,
    activeProjectId,
    activeProject,
    setActiveProjectId,
    createNamedProject,
    updateProject,
    deleteProject,
    deleteCalc,
    openCalc,
    cloneFrom,
    exportProjectJson,
  } = useApp()
  const [name, setName] = useState('')
  const saved = calcs.filter((calc) => calc.projectId === activeProjectId)

  return (
    <section>
      <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">Local</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Projects</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Saved calculations stay in this browser. Export the JSON if you want a copy, and import it on another machine. Nothing here is sent anywhere.
      </p>
      <div className="mt-4 grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <div className="space-y-2">
          {projects.map((project) => (
            <button
              key={project.id}
              type="button"
              onClick={() => setActiveProjectId(project.id)}
              className={`block w-full rounded-md border px-3 py-2 text-left ${project.id === activeProjectId ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}
            >
              <span className="block font-medium">{project.name}</span>
              <span className="text-xs text-muted">{calcs.filter((calc) => calc.projectId === project.id).length} saved</span>
            </button>
          ))}
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              createNamedProject(name)
              setName('')
            }}
          >
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="New project" aria-label="New project name" />
            <Button type="submit" variant="secondary">Add</Button>
          </form>
        </div>
        {activeProject ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-panel p-4">
              <label className="text-sm font-medium" htmlFor="project-name">Name</label>
              <Input
                id="project-name"
                className="mt-1"
                value={activeProject.name}
                onChange={(event) => updateProject(activeProject.id, { name: event.target.value })}
              />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium" htmlFor="project-author">Author
                  <Input id="project-author" className="mt-1 font-normal" value={activeProject.author} onChange={(event) => updateProject(activeProject.id, { author: event.target.value })} />
                </label>
                <label className="text-sm font-medium" htmlFor="project-rev">Revision
                  <Input id="project-rev" className="mt-1 font-normal" value={activeProject.revision} onChange={(event) => updateProject(activeProject.id, { revision: event.target.value })} />
                </label>
              </div>
              <label className="mt-3 block text-sm font-medium" htmlFor="project-notes">Notes</label>
              <TextArea
                id="project-notes"
                className="mt-1 font-sans"
                value={activeProject.notes}
                onChange={(event) => updateProject(activeProject.id, { notes: event.target.value })}
                placeholder="What this station is for, what is still unknown."
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => cloneFrom(activeProject.id, `${activeProject.name} copy`)}>
                  Clone project
                </Button>
                <Button variant="secondary" size="sm" onClick={() => exportProjectJson()}>Export this project</Button>
                <Button variant="danger" size="sm" onClick={() => deleteProject(activeProject.id)}>
                  Delete project
                </Button>
              </div>
            </div>
            {saved.length === 0 ? (
              <p className="text-sm text-muted">No calculations saved in this project yet. Use Save to project inside a calculator.</p>
            ) : (
              <ul className="space-y-2">
                {saved.map((calc) => (
                  <li key={calc.id} className="rounded-lg border border-line bg-panel p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{calc.title}</p>
                        <p className="text-xs text-muted">{calculatorMeta(calc.calculatorId)?.title ?? calc.calculatorId} · {new Date(calc.updatedAt).toLocaleString()}</p>
                        {calc.summary ? <p className="mt-1 text-sm text-muted">{calc.summary}</p> : null}
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => openCalc(calc)}>Open</Button>
                        <Button size="sm" variant="secondary" onClick={() => deleteCalc(calc.id)}>Delete</Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </section>
  )
}
