import { describe, expect, it } from 'vitest'
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  GENERATION_LABEL_WIDTH,
  layoutFamily,
  layoutGenerationRings,
} from '../src/lib/layout'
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
  it('plaatst geboortedatums van oud naar jong met de klok mee, beginnend op één uur', () => {
    const family: Family = {
      people: [
        { id: 'unknown', name: 'Zonder datum', birth: {} },
        { id: 'young', name: 'A jong', birth: { year: 1980, month: 4, day: 2 } },
        { id: 'partial', name: 'B gedeeltelijk', birth: { year: 1920 } },
        { id: 'old', name: 'Z oud', birth: { year: 1920, month: 4, day: 2 } },
        { id: 'invalid', name: 'Ongeldig', birth: { year: 1910, month: 20 } },
      ].map((p) => ({ ...p, death: {}, lifeStatus: 'unknown' })),
      parentages: [],
      partnerships: [],
    }
    const { placements, rings } = layoutGenerationRings(family)
    expect(placements.map((p) => p.id)).toEqual(['old', 'partial', 'young', 'invalid', 'unknown'])
    const start = -Math.PI / 3
    const angles = placements.map((p) => {
      const angle = Math.atan2(p.y + CARD_HEIGHT / 2, p.x + CARD_WIDTH / 2)
      return angle < start - 0.000001 ? angle + 2 * Math.PI : angle
    })
    expect(angles[0]).toBeCloseTo(start)
    for (let i = 1; i < angles.length; i++) expect(angles[i]).toBeGreaterThan(angles[i - 1])
    expect(angles.at(-1)).toBeCloseTo(start + (5 * Math.PI) / 3)
    expect(
      Math.hypot(placements[0].x + CARD_WIDTH / 2, placements[0].y + CARD_HEIGHT / 2),
    ).toBeCloseTo(rings[0].radius)
    const filtered = layoutGenerationRings(family, new Set(['young', 'old']))
    expect(filtered.placements.map((p) => p.id)).toEqual(['old', 'young'])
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
  it('houdt de generatietitel ook bij kleine families vrij van kaarten', () => {
    for (const count of [2, 3, 7]) {
      const family: Family = {
        people: demoFamily.people.slice(0, count),
        parentages: [],
        partnerships: [],
      }
      const { placements, rings } = layoutGenerationRings(family)
      const label = { left: -GENERATION_LABEL_WIDTH / 2, top: -rings[0].radius - 38 }
      for (const p of placements) {
        expect(
          p.x + CARD_WIDTH <= label.left ||
            p.x >= label.left + GENERATION_LABEL_WIDTH ||
            p.y + CARD_HEIGHT <= label.top ||
            p.y >= label.top + 76,
        ).toBe(true)
      }
    }
  })
})
