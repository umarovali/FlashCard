import type { Metadata, Viewport } from 'next'
import { cookies, headers } from 'next/headers'
import { Onest, Manrope, Noto_Sans } from 'next/font/google'
import './globals.css'
import { Providers } from '@/providers'
import AppShell from '@/components/shared/AppShell'
import { detectUiLang, isUiLang, LANG_COOKIE } from '@/lib/lang'
import { HTML_LANG } from '@/lib/format'

// Оба шрифта с кириллицей; cyrillic-ext нужен для кыргызских ң, ө, ү
const onest = Onest({
  subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
  variable: '--ff-body',
})

const manrope = Manrope({
  subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
  variable: '--ff-display',
})

// Только для транскрипции: знаки IPA лежат в подмножестве latin-ext
const notoSans = Noto_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--ff-ipa',
})

export const metadata: Metadata = {
  title: 'FlashCard',
  description: 'Учи английские слова легко',
  // iPhone: с главного экрана открывать без панелей Safari
  appleWebApp: { capable: true, title: 'FlashCard', statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f4fc' },
    { media: '(prefers-color-scheme: dark)', color: '#13111f' },
  ],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Язык из cookie → сервер сразу рендерит нужный язык, без мигания русского текста.
  // Кто ещё не выбирал язык сам — по языку браузера (английский браузер → English)
  const saved = (await cookies()).get(LANG_COOKIE)?.value
  const lang = isUiLang(saved) ? saved : detectUiLang((await headers()).get('accept-language'))

  return (
    <html lang={HTML_LANG[lang]} className={`${onest.variable} ${manrope.variable} ${notoSans.variable}`} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <Providers lang={lang}>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  )
}
