'use client'

import { unstableSetRender } from 'antd-mobile'
import { createRoot, type Root } from 'react-dom/client'

// antd-mobile v5 рендерит Toast/Dialog через старый ReactDOM.render, которого нет в React 19.
// Подключаем createRoot — иначе Toast.show() и Dialog.confirm() молча не работают.
unstableSetRender((node, container) => {
  const el = container as (Element | DocumentFragment) & { _reactRoot?: Root }
  el._reactRoot ??= createRoot(el)
  const root = el._reactRoot
  root.render(node)
  return async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
    root.unmount()
  }
})
