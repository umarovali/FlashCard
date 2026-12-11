import type { User } from '@/lib/types'

/** Фото профиля, а если его нет — инициалы на фирменном градиенте */
export default function Avatar({
  user,
  className = '',
  textClassName = 'text-sm',
}: {
  user: Pick<User, 'firstName' | 'lastName' | 'avatar'> | undefined
  className?: string
  textClassName?: string
}) {
  const initials = user ? `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}` : ''
  return (
    <div className={`bg-hero flex shrink-0 items-center justify-center overflow-hidden ${className}`}>
      {user?.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.avatar} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className={`font-display font-bold text-white ${textClassName}`}>{initials}</span>
      )}
    </div>
  )
}
