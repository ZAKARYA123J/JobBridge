import { Badge } from '../ui/Badge'
import { statusTone } from '../../lib/format'
import { useTranslation } from 'react-i18next'

export function ApplicationStatusBadge({ status, label }) {
  const { t } = useTranslation()
  const translated = t(`statuses.${status}`, { defaultValue: label || status })
  return <Badge tone={statusTone[status] || statusTone.DRAFT}>{translated}</Badge>
}
