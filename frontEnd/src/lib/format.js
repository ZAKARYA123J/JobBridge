export function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

export function formatNumber(value) {
  if (value === null || value === undefined || value === '') return ''
  return new Intl.NumberFormat('en-US').format(Number(value))
}

export function formatSalary(offer) {
  const periodLabel = offer.pay_period_label || ''
  if (!offer.pay_min && !offer.pay_max) return 'Salary not disclosed'

  const min = offer.pay_min ? formatNumber(Number(offer.pay_min)) : null
  const max = offer.pay_max ? formatNumber(Number(offer.pay_max)) : null

  if (min && max) return `${min} – ${max} MAD ${periodLabel}`
  if (min) return `From ${min} MAD ${periodLabel}`
  return `Up to ${max} MAD ${periodLabel}`
}

export function formatDate(value, options = {}) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(new Date(value))
}

export function timeAgo(value) {
  if (!value) return ''
  const diff = Date.now() - new Date(value).getTime()
  const minutes = Math.round(diff / 60000)

  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.round(days / 30)
  if (months < 12) return `${months}mo ago`
  return `${Math.round(months / 12)}y ago`
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function truncate(text = '', length = 160) {
  if (text.length <= length) return text
  return `${text.slice(0, length).trimEnd()}…`
}

export const statusTone = {
  DRAFT: 'bg-slate-100 text-slate-600 ring-slate-200',
  PUBLISHED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  CLOSED: 'bg-amber-50 text-amber-700 ring-amber-200',
  ARCHIVED: 'bg-slate-100 text-slate-500 ring-slate-200',
  PENDING: 'bg-amber-50 text-amber-700 ring-amber-200',
  REVIEWED: 'bg-sky-50 text-sky-700 ring-sky-200',
  SHORTLISTED: 'bg-violet-50 text-violet-700 ring-violet-200',
  ACCEPTED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 ring-rose-200',
}
