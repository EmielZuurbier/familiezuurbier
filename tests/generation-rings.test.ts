import { describe, expect, it } from 'vitest'
import { CARD_HEIGHT, CARD_WIDTH, layoutFamily, layoutGenerationRings } from '../src/lib/layout'
import { generationViewport } from '../src/lib/focus'
import { demoFamily } from '../src/lib/demo'
import type { Family } from '../src/lib/types'

describe('Generaties in concentrische ringen', () => {
  it('behoudt iedereen precies eenmaal op de ring van de vastgestelde generatie', () => {
    const original = JSON.stringify(demoFamily)
    const { placements, rings } = layoutGenerationRings(demoFamily)
    const ranks = new Map(layoutFamily(demoFamily).map((p) => [p.id, p.generation]))
    expect(new Set(placements.map((p) => p.id)).size).toBe(demoFamily.people.length)
    expect(rings.reduce((n, ring) => n + ring.count, 0)).toBe(demoFamily.people.length)
    for (const p of placements) {
      expect(p.generation).toBe(ranks.get(p.id))
      expect(Math.hypot(p.x + CARD_WIDTH / 2, p.y + CARD_HEIGHT / 2)).toBeCloseTo(
        rings[p.generation].radius,
      )
    }
    for (let i = 1; i < rings.length; i++)
      expect(rings[i].radius - rings[i - 1].radius).toBeCloseTo(rings[0].radius)
    expect(JSON.stringify(demoFamily)).toBe(original)
  })
  it('houdt ook een grote generatie vrij van overlappende kaarten', () => {
    const family: Family = {
      people: Array.from({ length: 102 }, (_, i) => ({
        id: String(i),
        name: `Persoon ${i}`,
        birth: {},
        death: {},
        lifeStatus: 'unknown',
      })),
      partnerships: [{ id: 'pair', personA: '0', personB: '1', status: 'current' }],
      parentages: Array.from({ length: 100 }, (_, i) => ({
        id: String(i),
        parent: '0',
        child: String(i + 2),
      })),
    }
    const { placements, rings } = layoutGenerationRings(family)
    expect(rings.map((r) => r.count)).toEqual([2, 100])
    for (const a of placements)
      for (const b of placements)
        if (a.id !== b.id)
          expect(Math.abs(a.x - b.x) >= CARD_WIDTH || Math.abs(a.y - b.y) >= CARD_HEIGHT).toBe(true)
  })
  it('is onafhankelijk van de invoervolgorde en kan lege invoer weergeven', () => {
    expect(
      layoutGenerationRings({
        ...demoFamily,
        people: [...demoFamily.people].reverse(),
        parentages: [...demoFamily.parentages].reverse(),
        partnerships: [...demoFamily.partnerships].reverse(),
      }),
    ).toEqual(layoutGenerationRings(demoFamily))
    expect(layoutGenerationRings({ people: [], parentages: [], partnerships: [] })).toEqual({
      placements: [],
      rings: [],
    })
  })
  it('centreert het volledige ringoverzicht op mobiel en desktop', () => {
    for (const size of [
      { width: 994, height: 516 },
      { width: 390, height: 680 },
    ]) {
      const view = generationViewport(3500, size)
      expect(view.x).toBe(size.width / 2)
      expect(view.y).toBe(size.height / 2)
      expect(7000 * view.zoom).toBeLessThan(size.width - 40)
      expect(7000 * view.zoom).toBeLessThan(size.height - 40)
    }
  })
})
