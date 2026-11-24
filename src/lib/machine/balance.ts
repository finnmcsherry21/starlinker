import { requireFinite } from '@/lib/validate'

export type WorkTask = { name: string; seconds: number }

export function lineBalance(tasks: WorkTask[], taktSeconds: number): {
  minimumStations: number
  stations: { tasks: WorkTask[]; seconds: number }[]
  efficiency: number
  overTakt: string[]
} {
  const takt = requireFinite('Takt', taktSeconds)
  if (!(takt > 0)) throw new Error('Takt must be positive.')
  if (tasks.length === 0) throw new Error('Add at least one task.')
  const clean = tasks.map((task) => ({
    name: task.name || 'Task',
    seconds: requireFinite(task.name || 'Task', task.seconds, { min: 0 }),
  }))
  const overTakt = clean.filter((task) => task.seconds > takt).map((task) => task.name)
  const work = clean.reduce((sum, task) => sum + task.seconds, 0)
  const minimumStations = Math.max(1, Math.ceil(work / takt - 1e-9))
  const ordered = [...clean].sort((a, b) => b.seconds - a.seconds)
  const stations: { tasks: WorkTask[]; seconds: number }[] = []
  for (const task of ordered) {
    const fit = stations.find((station) => station.seconds + task.seconds <= takt + 1e-9)
    if (fit) {
      fit.tasks.push(task)
      fit.seconds += task.seconds
    } else {
      stations.push({ tasks: [task], seconds: task.seconds })
    }
  }
  const efficiency = stations.length === 0 ? 0 : work / (stations.length * takt)
  return { minimumStations, stations, efficiency, overTakt }
}
