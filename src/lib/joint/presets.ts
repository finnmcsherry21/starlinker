export type JointPreset = {
  id: string
  name: string
  inputs: Record<string, string>
  summary: string
  updatedAt: string
}

function copyInputs(inputs: Record<string, string>): Record<string, string> {
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(inputs)) {
    if (typeof value === 'string') next[key] = value.slice(0, 4000)
  }
  return next
}

export function saveJointPreset(list: JointPreset[], name: string, inputs: Record<string, string>, summary: string, id = ''): JointPreset[] {
  const title = name.trim()
  if (!title) throw new Error('Name the joint before saving it.')
  const now = new Date().toISOString()
  const preset: JointPreset = {
    id: id || crypto.randomUUID(),
    name: title.slice(0, 80),
    inputs: copyInputs(inputs),
    summary: summary.slice(0, 2000),
    updatedAt: now,
  }
  const index = list.findIndex((entry) => entry.id === preset.id)
  if (index >= 0) {
    const next = [...list]
    next[index] = preset
    return next
  }
  return [preset, ...list]
}

export function renameJointPreset(list: JointPreset[], id: string, name: string): JointPreset[] {
  const title = name.trim()
  if (!title) throw new Error('The preset needs a name.')
  if (!list.some((entry) => entry.id === id)) throw new Error('That preset is not in the notebook.')
  return list.map((entry) => (entry.id === id ? { ...entry, name: title.slice(0, 80), updatedAt: new Date().toISOString() } : entry))
}

export function duplicateJointPreset(list: JointPreset[], id: string): JointPreset[] {
  const source = list.find((entry) => entry.id === id)
  if (!source) throw new Error('That preset is not in the notebook.')
  const copy: JointPreset = {
    ...source,
    id: crypto.randomUUID(),
    name: `${source.name} copy`.slice(0, 80),
    inputs: copyInputs(source.inputs),
    updatedAt: new Date().toISOString(),
  }
  return [copy, ...list]
}

export function deleteJointPreset(list: JointPreset[], id: string): JointPreset[] {
  if (!list.some((entry) => entry.id === id)) throw new Error('That preset is not in the notebook.')
  return list.filter((entry) => entry.id !== id)
}
