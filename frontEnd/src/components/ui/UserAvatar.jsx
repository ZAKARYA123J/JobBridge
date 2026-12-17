import { cn, initials } from '../../lib/format'

const shapes = {
  circle: 'rounded-full',
  rounded: 'rounded-xl',
}

export function UserAvatar({ user, name, className = '', shape = 'circle', alt }) {
  const displayName = name ?? user?.name ?? ''
  const avatarUrl = user?.avatar_url

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={alt ?? displayName}
        className={cn('shrink-0 object-cover ring-1 ring-black/5', shapes[shape], className)}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn('flex shrink-0 items-center justify-center', shapes[shape], className)}
    >
      {initials(displayName)}
    </span>
  )
}
