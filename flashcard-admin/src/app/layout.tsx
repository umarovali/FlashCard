import type { Metadata } from 'next'
import { AntdRegistry } from '@ant-design/nextjs-registry'
import { Providers } from './providers'
import './globals.css'

export const metadata: Metadata = {
  title: 'FlashCard — аналитика',
  description: 'Панель аналитики FlashCard для продакт-менеджера',
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <AntdRegistry>
          <Providers>{children}</Providers>
        </AntdRegistry>
      </body>
    </html>
  )
}
