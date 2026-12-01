'use client'
import { ViewportPortal } from '@xyflow/react'
import { CARD_HEIGHT, CARD_WIDTH, GENERATION_LABEL_WIDTH, type GenerationRing } from '@/lib/layout'

export function GenerationRings({ rings }: { rings: GenerationRing[] }) {
  const band = Math.hypot(CARD_WIDTH, CARD_HEIGHT) + 46
  const outer = (rings.at(-1)?.radius ?? 0) + band / 2 + 80
  if (!rings.length) return null
  return (
    <ViewportPortal>
      <svg
        className="generation-rings"
        aria-hidden="true"
        width={outer * 2}
        height={outer * 2}
        viewBox={`${-outer} ${-outer} ${outer * 2} ${outer * 2}`}
        style={{ left: -outer, top: -outer }}
      >
        {rings.map((ring) => (
          <g key={ring.generation}>
            <circle
              r={ring.radius}
              fill="none"
              stroke={ring.color}
              strokeWidth={band}
              opacity={0.12}
            />
            <circle
              r={ring.radius}
              fill="none"
              stroke={ring.color}
              strokeWidth={2}
              opacity={0.55}
              strokeDasharray="5 10"
            />
            <rect
              x={-GENERATION_LABEL_WIDTH / 2}
              y={-ring.radius - 38}
              width={GENERATION_LABEL_WIDTH}
              height={76}
              rx={18}
              fill="var(--surface)"
              stroke={ring.color}
              strokeOpacity={0.28}
            />
            <text
              textAnchor="middle"
              x={0}
              y={-ring.radius - 5}
              fill={ring.color}
              fontSize={22}
              fontWeight={600}
            >
              Generatie {ring.generation + 1}
            </text>
            <text textAnchor="middle" x={0} y={-ring.radius + 21} fill="var(--muted)" fontSize={16}>
              {ring.count} {ring.count === 1 ? 'persoon' : 'personen'}
            </text>
          </g>
        ))}
      </svg>
    </ViewportPortal>
  )
}
