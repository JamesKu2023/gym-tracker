import type { ProgressBadge } from '../types'

export function Badge({ badge }: { badge: ProgressBadge }) {
  return <span className={`badge badge-${badge.kind}`}>{badge.label}</span>
}
