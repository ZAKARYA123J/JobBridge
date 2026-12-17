import { useEffect, useState } from 'react'
import { cn, initials } from '../../lib/format'

const shapes = {
  circle: 'rounded-full',
  rounded: 'rounded-xl',
}

export function OrganizationLogo({ organization, name, className = '', shape = 'rounded', alt }) {
  const [failed, setFailed] = useState(false)
  const displayName = name ?? organization?.name ?? ''
  const logoUrl = organization?.logo

  useEffect(() => {
    setFailed(false)
  }, [logoUrl])

  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt={alt ?? displayName}
        onError={() => setFailed(true)}
        className={cn(
          'shrink-0 bg-slate-50 object-cover ring-1 ring-slate-200',
          shapes[shape],
          className,
        )}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-brand-50 to-brand-100 font-bold text-brand-700 ring-1 ring-brand-200',
        shapes[shape],
        className,
      )}
    >
      {initials(displayName)}
    </span>
  )
}
