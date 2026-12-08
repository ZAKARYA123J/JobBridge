function lookup(t, key, fallback) {
  if (!key) return fallback || ''
  return t(key, { defaultValue: fallback || key })
}

export function enumLabel(t, group, value, fallback = '') {
  if (!value) return fallback
  return lookup(t, `enums.${group}.${value}`, fallback)
}

export function statusLabel(t, status, fallback = '') {
  if (!status) return fallback
  return lookup(t, `statuses.${status}`, fallback)
}

export function roleLabel(t, user) {
  return enumLabel(t, 'role', user?.role, user?.role_label)
}

export function localizeOptions(t, group, options) {
  return (options || []).map((option) => ({
    ...option,
    label: enumLabel(t, group, option.value, option.label),
  }))
}
