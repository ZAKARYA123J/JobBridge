import i18n from '../i18n'

export function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

function numberLocale() {
  return i18n.language === 'fr' ? 'fr-FR' : 'en-US'
}

function dateLocale() {
  return i18n.language === 'fr' ? 'fr-FR' : 'en-GB'
}

export function formatNumber(value) {
  if (value === null || value === undefined || value === '') return ''
  return new Intl.NumberFormat(numberLocale()).format(Number(value))
}

export function formatSalary(offer) {
  const periodLabel = offer.pay_period
    ? i18n.t(`enums.payPeriod.${offer.pay_period}`, {
        defaultValue: offer.pay_period_label || '',
      })
    : offer.pay_period_label || ''
  if (!offer.pay_min && !offer.pay_max) return i18n.t('format.salaryNotDisclosed')

  const min = offer.pay_min ? formatNumber(Number(offer.pay_min)) : null
  const max = offer.pay_max ? formatNumber(Number(offer.pay_max)) : null

  if (min && max) return i18n.t('format.salaryRange', { min, max, period: periodLabel })
  if (min) return i18n.t('format.salaryFrom', { min, period: periodLabel })
  return i18n.t('format.salaryUpTo', { max, period: periodLabel })
}

export function formatDate(value, options = {}) {
  if (!value) return ''
  return new Intl.DateTimeFormat(dateLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(new Date(value))
}

export function formatDateTime(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(dateLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function formatMonth(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(dateLocale(), { month: 'short' }).format(
    new Date(`${value}-01T00:00:00`),
  )
}

export function timeAgo(value) {
  if (!value) return ''
  const diff = Date.now() - new Date(value).getTime()
  const minutes = Math.round(diff / 60000)

  if (minutes < 1) return i18n.t('format.justNow')
  if (minutes < 60) return i18n.t('format.minutesAgo', { count: minutes })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return i18n.t('format.hoursAgo', { count: hours })
  const days = Math.round(hours / 24)
  if (days < 30) return i18n.t('format.daysAgo', { count: days })
  const months = Math.round(days / 30)
  if (months < 12) return i18n.t('format.monthsAgo', { count: months })
  return i18n.t('format.yearsAgo', { count: Math.round(months / 12) })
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
