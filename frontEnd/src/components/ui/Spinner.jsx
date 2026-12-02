import { Loader2 } from 'lucide-react'

export function Spinner({ className = 'h-6 w-6', label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
      <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />
      <span className="text-sm">{label}</span>
    </div>
  )
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner className="h-8 w-8" label="Loading" />
    </div>
  )
}
