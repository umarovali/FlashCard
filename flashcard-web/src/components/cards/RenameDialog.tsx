'use client'

import { useState } from 'react'
import { Button, Input, Popup } from 'antd-mobile'
import { useTranslation } from 'react-i18next'

interface Props {
  visible: boolean
  initial?: string
  loading?: boolean
  onClose: () => void
  onSubmit: (title: string) => void
}

export default function RenameDialog({ visible, onClose, ...rest }: Props) {
  return (
    // destroyOnClose: форма монтируется заново при каждом открытии и берёт актуальное название
    <Popup visible={visible} onMaskClick={onClose} onClose={onClose} destroyOnClose bodyClassName="!rounded-t-3xl !bg-surface">
      <RenameForm {...rest} />
    </Popup>
  )
}

function RenameForm({ initial = '', loading, onSubmit }: Omit<Props, 'visible' | 'onClose'>) {
  const { t } = useTranslation()
  const [value, setValue] = useState(initial)
  const title = value.trim()

  return (
    <form
      className="flex flex-col gap-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      onSubmit={(e) => {
        e.preventDefault()
        if (title) onSubmit(title)
      }}
    >
      <p className="text-center font-display text-lg font-bold text-ink">{t('sets.renameTitle')}</p>
      <div className="rounded-xl border border-line bg-surface-2 px-3 py-2.5">
        <Input value={value} onChange={setValue} maxLength={80} clearable autoFocus />
      </div>
      <Button block color="primary" size="large" type="submit" disabled={!title} loading={loading} className="!rounded-xl">
        {t('common.save')}
      </Button>
    </form>
  )
}
