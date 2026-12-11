'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, Button, Card, Form, Input } from 'antd'
import { LockOutlined, PhoneOutlined } from '@ant-design/icons'
import { api, loginError } from '@/lib/api'
import { useAuth } from '@/store/auth'
import { useHydrated } from '@/lib/hydrated'
import Logo from '@/components/Logo'

interface Values {
  phone: string
  password: string
}

export default function LoginPage() {
  const router = useRouter()
  const hydrated = useHydrated()
  const token = useAuth((s) => s.token)
  const setAuth = useAuth((s) => s.setAuth)
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (hydrated && token) router.replace('/')
  }, [hydrated, token, router])

  async function submit({ phone, password }: Values) {
    setError(undefined)
    setLoading(true)
    try {
      const { token, user } = await api.login(`+996${phone.replace(/\D/g, '')}`, password)
      // Проверяем доступ к аналитике до сохранения входа
      await api.me(token)
      setAuth(token, `${user.firstName} ${user.lastName}`)
    } catch (e) {
      setError(loginError(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-[#efedfb] via-[#f6f5fb] to-[#e8f1fc] p-4">
      <Card className="w-full max-w-[400px] shadow-xl" styles={{ body: { padding: 32 } }}>
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <Logo size={64} />
          </div>
          <h1 className="text-[20px] font-semibold">FlashCard — аналитика</h1>
          <p className="mt-1 text-[14px] text-[var(--ink-2)]">Войдите своим аккаунтом FlashCard</p>
        </div>
        <Form<Values> layout="vertical" onFinish={submit} requiredMark={false} disabled={loading}>
          <Form.Item
            name="phone"
            label="Номер телефона"
            rules={[{ required: true, pattern: /^\d{9}$/, message: '9 цифр после +996' }]}
            normalize={(v: string) => v.replace(/\D/g, '').slice(0, 9)}
          >
            <Input size="large" prefix={<span className="mr-1 text-[var(--ink-2)]"><PhoneOutlined /> +996</span>} placeholder="700123456" inputMode="numeric" autoFocus />
          </Form.Item>
          <Form.Item name="password" label="Пароль" rules={[{ required: true, message: 'Введите пароль' }]}>
            <Input.Password size="large" prefix={<LockOutlined />} />
          </Form.Item>
          {error && <Alert type="error" showIcon message={error} className="!mb-4" />}
          <Button type="primary" htmlType="submit" size="large" block loading={loading}>
            Войти
          </Button>
        </Form>
      </Card>
    </div>
  )
}
