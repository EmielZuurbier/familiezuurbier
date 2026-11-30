import type { Family } from './types'
import { familyGenerations } from './layout'
import { effectiveParentages } from './relations'

/** Follow descent from the main founding line, never a surname or a partner
 * link. The largest recorded descendant line identifies the founders; a
 * founding co-parent joins only when they share a recorded child. This keeps
 * spouses' own parents/children from becoming direct family through marriage. */
export function directFamilyIds(family: Family): Set<string> {
  const ids = new Set(family.people.map((p) => p.id))
  const parents = effectiveParentages(family.parentages, family.partnerships).filter(
    (r) => ids.has(r.parent) && ids.has(r.child),
  )
  const next = new Map<string, Set<string>>()
  for (const r of parents) {
    if (!next.has(r.parent)) next.set(r.parent, new Set())
    next.get(r.parent)!.add(r.child)
  }
  const descendants = (roots: Iterable<string>) => {
    const result = new Set<string>(),
      pending = [...roots]
    while (pending.length) {
      const id = pending.pop()!
      if (result.has(id)) continue
      result.add(id)
      pending.push(...(next.get(id) ?? []))
    }
    return result
  }
  const generations = familyGenerations(family)
  const founders = [...generations].filter(([, generation]) => generation === 0).map(([id]) => id)
  const lines = founders
    .map((id) => ({ id, members: descendants([id]) }))
    .sort(
      (a, b) =>
        b.members.size - a.members.size || a.id.localeCompare(b.id, 'nl', { numeric: true }),
    )
  if (!lines.length) return new Set()
  const main = lines[0]
  // With no recorded ancestry there is no basis for calling anyone an in-law.
  if (main.members.size === 1) return ids
  const roots = new Set([main.id])
  for (const id of founders) {
    if (id === main.id) continue
    const sharedChild = [...(next.get(id) ?? [])].some((child) => next.get(main.id)?.has(child))
    if (sharedChild) roots.add(id)
  }
  return descendants(roots)
}
