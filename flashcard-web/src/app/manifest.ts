import type { MetadataRoute } from 'next'

/**
 * Манифест PWA: после «Добавить на главный экран» сайт открывается как приложение —
 * без адресной строки браузера (display: standalone).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FlashCard — английские слова',
    short_name: 'FlashCard',
    description: 'Сфотографируй страницу словаря — карточки с переводом появятся сами',
    lang: 'ru',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f5f4fc',
    theme_color: '#f5f4fc',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
