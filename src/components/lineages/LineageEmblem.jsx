import React from 'react'
import { getLineageEmblemSpec } from './lineageEmblemData'

export { FACE_COLORS, getLineageEmblemSpec } from './lineageEmblemData'

export default function LineageEmblem({ index = 0, pigment, className = 'w-8 h-8 shrink-0' }) {
  const spec = getLineageEmblemSpec(index, pigment)

  return (
    <svg
      aria-hidden="true"
      data-emblem-id={spec.id}
      viewBox="0 0 32 32"
      fill="none"
      stroke={spec.pigment}
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {spec.elements.map((el, i) => {
        const Tag = el.tag
        return <Tag key={`${spec.id}-${i}`} {...el.props} />
      })}
    </svg>
  )
}
