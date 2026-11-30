import { describe, expect, it } from 'vitest'
import { directFamilyIds } from '../src/lib/direct-family'
import { familyGenerations, layoutGenerationRings } from '../src/lib/layout'
import { demoFamily } from '../src/lib/demo'
import type { Family } from '../src/lib/types'

describe('Directe familie vanaf de stamouders', () => {
  it('behoudt stamouders en nakomelingen met verschillende achternamen, zonder aangetrouwde partners', () => {
    expect([...directFamilyIds(demoFamily)].sort()).toEqual(
      ['1', '2', '3', '5', '7', '9', '11', '13', '14', '15', '16'].sort(),
    )
  })
  it('gebruikt gezamenlijke kinderen en rekent de eigen kinderen/ouders van een aangetrouwde partner niet mee', () => {
    const family: Family = {
      people: ['root', 'founder', 'a', 'b', 'c', 'd', 'spouse', 'inlaw', 'step', 'grandchild'].map(
        (id) => ({ id, name: 'Dezelfde achternaam', birth: {}, death: {}, lifeStatus: 'unknown' }),
      ),
      parentages: [
        { id: 'inlaw-parent', parent: 'inlaw', child: 'spouse' },
        { id: 'step-parent', parent: 'spouse', child: 'step' },
      ],
      partnerships: [
        {
          id: 'founders',
          personA: 'root',
          personB: 'founder',
          children: ['a', 'b', 'c', 'd'],
          status: 'current',
        },
        {
          id: 'married',
          personA: 'a',
          personB: 'spouse',
          children: ['grandchild'],
          status: 'ended',
        },
      ],
    }
    const result = directFamilyIds(family)
    expect([...result].sort()).toEqual(['root', 'founder', 'a', 'b', 'c', 'd', 'grandchild'].sort())
    expect(familyGenerations(family).get('grandchild')).toBe(2)
    expect(
      directFamilyIds({
        ...family,
        people: [...family.people].reverse(),
        parentages: [...family.parentages].reverse(),
        partnerships: [...family.partnerships].reverse(),
      }),
    ).toEqual(result)
  })
  it('behoudt ook nakomelingen via een losse ouder-kindrelatie', () => {
    const family = structuredClone(demoFamily)
    family.people.push({
      id: 'extra',
      name: 'Andere naam',
      birth: {},
      death: {},
      lifeStatus: 'unknown',
    })
    family.parentages.push({ id: 'single', parent: '9', child: 'extra' })
    expect(directFamilyIds(family).has('extra')).toBe(true)
  })
  it('verandert geen invoer, en verbergt bij onbekende afstamming niet willekeurig mensen', () => {
    const original = JSON.stringify(demoFamily)
    directFamilyIds(demoFamily)
    expect(JSON.stringify(demoFamily)).toBe(original)
    expect(directFamilyIds({ people: [], partnerships: [], parentages: [] })).toEqual(new Set())
    expect(directFamilyIds({ ...demoFamily, parentages: [], partnerships: [] })).toEqual(
      new Set(demoFamily.people.map((p) => p.id)),
    )
  })
})

describe('Generatienummers met een actief filter', () => {
  it('houdt de volledige familiegeneratie aan en telt alleen zichtbare personen', () => {
    const full = familyGenerations(demoFamily)
    const ids = directFamilyIds(demoFamily)
    const filtered = layoutGenerationRings(demoFamily, ids)
    expect(filtered.placements).toHaveLength(ids.size)
    expect(filtered.rings.map((ring) => ring.count)).toEqual([2, 2, 3, 4])
    for (const p of filtered.placements) expect(p.generation).toBe(full.get(p.id))
    expect(layoutGenerationRings(demoFamily).placements).toHaveLength(demoFamily.people.length)
  })
  it('hernummert een losse selectie uit een latere generatie niet tot generatie één', () => {
    const filtered = layoutGenerationRings(demoFamily, new Set(['13']))
    expect(filtered.rings.map((ring) => ring.generation)).toEqual([3])
    expect(filtered.placements[0].generation).toBe(3)
    expect(layoutGenerationRings(demoFamily, new Set())).toEqual({ placements: [], rings: [] })
  })
})
