import { Badge } from '../ui/Badge'
import { statusTone } from '../../lib/format'

export function ApplicationStatusBadge({ status, label }) {
  return <Badge tone={statusTone[status] || statusTone.DRAFT}>{label || status}</Badge>
}
