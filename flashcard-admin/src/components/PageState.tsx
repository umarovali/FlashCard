import { Alert, Skeleton } from 'antd'

/** Загрузка / ошибка запроса страницы */
export function PageState({ loading, error }: { loading: boolean; error: unknown }) {
  if (loading) return <Skeleton active paragraph={{ rows: 8 }} />
  if (error)
    return (
      <Alert
        type="error"
        showIcon
        message="Не удалось загрузить данные"
        description="Проверьте, что сервер FlashCard запущен, и обновите страницу."
      />
    )
  return null
}

export function PageTitle({ title, sub }: { title: string; sub?: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h1 className="text-[22px] font-semibold text-[var(--ink)]">{title}</h1>
      {sub && <p className="mt-1 text-[14px] text-[var(--ink-2)]">{sub}</p>}
    </div>
  )
}
