'use client'

import { useEffect, useState } from 'react'
import { ThemeProvider } from 'next-themes'
import { I18nextProvider } from 'react-i18next'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConfigProvider } from 'antd-mobile'
import { MotionConfig } from 'motion/react'
import ruRU from 'antd-mobile/es/locales/ru-RU'
import axios from 'axios'
import { createI18n, syncResources } from '@/lib/i18n'
import type { Lang } from '@/lib/types'
import './antd-react19'
// Ловим предложение «установить приложение» с первой же страницы, даже если это /login
import '@/lib/install'

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Повторяем только сетевые сбои и 5xx; 4xx повторять бессмысленно
        retry: (count, error) => {
          if (axios.isAxiosError(error) && error.response && error.response.status < 500) return false
          return count < 2
        },
      },
    },
  })
}

export function Providers({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const [queryClient] = useState(makeQueryClient)
  const [i18n] = useState(() => createI18n(lang))

  // Fast Refresh перезапускает эффекты после правок — так подхватываются новые переводы
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') syncResources(i18n)
  }, [i18n])

  return (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        {/* class → для Tailwind (dark:), data-prefers-color-scheme → для antd-mobile */}
        <ThemeProvider
          attribute={['class', 'data-prefers-color-scheme']}
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <ConfigProvider locale={ruRU}>
            {/* Если в системе включено «Уменьшить движение» — анимации становятся мгновенными */}
            <MotionConfig reducedMotion="user">{children}</MotionConfig>
          </ConfigProvider>
        </ThemeProvider>
      </I18nextProvider>
      {/* Только в разработке: в production-сборку не попадает */}
    </QueryClientProvider>
  )
}
