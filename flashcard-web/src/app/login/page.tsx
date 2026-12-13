'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Tabs } from 'antd-mobile'
import { LeftOutline } from 'antd-mobile-icons'
import { FiChevronDown, FiGlobe } from 'react-icons/fi'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'motion/react'
import { useAuth } from '@/store/auth'
import { useLanguage } from '@/hooks/useLanguage'
import { UI_LANGS, type AuthResponse } from '@/lib/types'
import { LANG_NAMES } from '@/lib/lang'
import LanguageSheet from '@/components/shared/LanguageSheet'
import Logo from '@/components/shared/Logo'
import { FormAlert } from '@/components/auth/fields'
import VerifyPhone from '@/components/auth/VerifyPhone'
import { DetailsForm, NewPasswordForm, SignInForm } from '@/components/auth/forms'
import { useAuthOptions } from '@/lib/queries'
import { isNetworkError } from '@/lib/errors'

/**
 * Вход — номер и пароль. Регистрация и «Забыли пароль?» — сначала код из Telegram,
 * потом имя/пароль. Номер переносится между режимами, чтобы не вводить его снова.
 */
type Mode = 'signIn' | 'signUp' | 'reset'

// useSearchParams требует Suspense: иначе Next не соберёт страницу статически
export default function LoginPageWrapper() {
  return (
    <Suspense>
      <LoginPage />
    </Suspense>
  )
}

function LoginPage() {
  const { t } = useTranslation()
  // Ссылка-приглашение вида /login?invite=FC-7K2M: сразу открываем регистрацию с кодом
  const invited = useSearchParams().get('invite')?.toUpperCase() ?? ''
  const { data: options, error: optionsError, refetch: recheck, isFetching: rechecking } = useAuthOptions()
  // Сервер не отвечает ещё до ввода данных — чаще всего мешает VPN: подсказываем сразу
  const offline = isNetworkError(optionsError)
  const router = useRouter()
  const setAuth = useAuth((s) => s.setAuth)
  const { lang, changeLanguage } = useLanguage()

  const [mode, setMode] = useState<Mode>(invited ? 'signUp' : 'signIn')
  const [digits, setDigits] = useState('')
  const [ticket, setTicket] = useState<string>()
  const [invite, setInvite] = useState(invited)
  // Почему нас перевели на этот шаг (например, «номер не зарегистрирован»)
  const [notice, setNotice] = useState<string>()
  const [langOpen, setLangOpen] = useState(false)

  const go = (next: Mode, phoneDigits = digits, reason?: string) => {
    setDigits(phoneDigits)
    setTicket(undefined)
    setMode(next)
    setNotice(reason)
  }

  const done = ({ token, user }: AuthResponse) => {
    setAuth(token, user)
    router.replace('/')
  }

  const verified = (phone: string, value: string, code?: string) => {
    setDigits(phone.slice(4))
    setTicket(value)
    if (code) setInvite(code)
    setNotice(undefined)
  }

  return (
    <div className="flex min-h-dvh flex-col px-5 pb-8 pt-5">
      <div className="flex justify-end">
        <button
          onClick={() => setLangOpen(true)}
          aria-label={`${t('profile.interfaceLanguage')}: ${LANG_NAMES[lang]}`}
          className="glass flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-brand-text outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
        >
          <FiGlobe size={15} aria-hidden />
          {LANG_NAMES[lang]}
          <FiChevronDown size={15} aria-hidden />
        </button>
      </div>
      <LanguageSheet
        visible={langOpen}
        title={t('profile.interfaceLanguage')}
        langs={UI_LANGS}
        value={lang}
        onChange={changeLanguage}
        onClose={() => setLangOpen(false)}
      />

      <div className="mt-6 flex flex-col items-center text-center">
        <Logo size={60} />
        <h1 className="mt-4 font-display text-xl font-bold text-ink">{t('auth.title')}</h1>
        <p className="mt-1.5 max-w-xs text-sm text-muted">{t('auth.subtitle')}</p>
      </div>

      {offline && (
        <div className="mt-5 flex flex-col items-center gap-2">
          <FormAlert message={t('auth.noConnection')} className="w-full" />
          <button
            type="button"
            onClick={() => recheck()}
            disabled={rechecking}
            className="text-sm font-medium text-brand-text disabled:text-muted"
          >
            {rechecking ? t('common.loading') : t('common.retry')}
          </button>
        </div>
      )}

      <div className="glass-blur mt-6 rounded-3xl p-5 shadow-card">
        {mode === 'reset' ? (
          <div className="mb-4 flex items-start gap-2">
            <button onClick={() => go('signIn')} aria-label={t('auth.back')} className="-ml-1 mt-0.5 text-ink">
              <LeftOutline fontSize={18} />
            </button>
            <div>
              <p className="font-display text-base font-bold text-ink">{t('auth.resetTitle')}</p>
              <p className="text-xs text-muted">{t('auth.resetSubtitle')}</p>
            </div>
          </div>
        ) : (
          <Tabs
            activeKey={mode}
            onChange={(key) => go(key as Mode)}
            className="-mx-5 -mt-3 mb-4"
            style={{ '--title-font-size': '15px', '--active-line-height': '3px' } as React.CSSProperties}
          >
            <Tabs.Tab key="signIn" title={t('auth.signInTab')} />
            <Tabs.Tab key="signUp" title={t('auth.signUpTab')} />
          </Tabs>
        )}

        <FormAlert message={notice} tone="info" className="mb-4" />

        <AnimatePresence mode="wait">
          <motion.div
            key={`${mode}-${ticket ? 'details' : 'phone'}`}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.15 }}
          >
            {mode === 'signIn' && (
              <SignInForm
                digits={digits}
                onSuccess={done}
                onForgot={(d, reason) => go('reset', d, reason)}
                onNotRegistered={(d, reason) => go('signUp', d, reason)}
              />
            )}

            {mode !== 'signIn' && !ticket && (
              <VerifyPhone
                // Узнали, что нужен код приглашения, — пересоздаём форму с этим полем
                key={String(!!options?.inviteRequired)}
                purpose={mode === 'signUp' ? 'register' : 'reset'}
                digits={digits}
                askInvite={mode === 'signUp' && !!options?.inviteRequired}
                inviteCode={invite}
                onVerified={verified}
                onSendError={(code, d, reason) => {
                  // Номер уже есть — переводим на вход; номера нет — на регистрацию
                  if (code === 'PHONE_EXISTS') go('signIn', d, reason)
                  if (code === 'USER_NOT_FOUND') go('signUp', d, reason)
                }}
              />
            )}

            {mode === 'signUp' && ticket && <DetailsForm ticket={ticket} inviteCode={invite} onSuccess={done} onExpired={(reason) => go('signUp', digits, reason)} />}
            {mode === 'reset' && ticket && <NewPasswordForm ticket={ticket} onSuccess={done} onExpired={(reason) => go('reset', digits, reason)} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
