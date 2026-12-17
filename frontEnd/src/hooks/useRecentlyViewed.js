import { useCallback, useEffect, useState } from 'react'

const KEY = 'jobbridge-recently-viewed'
const MAX_ITEMS = 8

function readIds() {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function useRecentlyViewedIds() {
  const [ids, setIds] = useState(readIds)

  useEffect(() => {
    function sync() {
      setIds(readIds())
    }
    window.addEventListener('storage', sync)
    window.addEventListener('jobbridge:recently-viewed', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('jobbridge:recently-viewed', sync)
    }
  }, [])

  return ids
}

export function recordRecentlyViewed(offerId) {
  if (typeof window === 'undefined' || !offerId) return
  const id = Number(offerId)
  if (!Number.isFinite(id)) return
  const next = [id, ...readIds().filter((item) => Number(item) !== id)].slice(0, MAX_ITEMS)
  window.localStorage.setItem(KEY, JSON.stringify(next))
  window.dispatchEvent(new Event('jobbridge:recently-viewed'))
}

export function useRecordRecentlyViewed(offerId) {
  const record = useCallback(() => recordRecentlyViewed(offerId), [offerId])
  useEffect(() => {
    record()
  }, [record])
}
