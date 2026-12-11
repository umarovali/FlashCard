import { Test } from '@nestjs/testing'
import { JwtModule } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { hash } from 'bcryptjs'
import { AuthService } from './auth.service'
import { UsersService } from '../users/users.service'
import { TelegramGatewayService } from './telegram-gateway.service'
import { TelegramBotService } from './telegram-bot.service'
import { OtpStore } from './otp.store'
import { InvitesService } from '../invites/invites.service'

const PHONE = '+996700123456'
const USER = { id: 'u1', phone: PHONE, firstName: 'Али', lastName: 'Умаров' }

/** Код из ответа send-otp в режиме разработки */
const devCodeOf = (res: object) => ('devCode' in res ? (res.devCode as string) : '')

describe('AuthService', () => {
  let service: AuthService
  const users = {
    findByPhone: jest.fn(),
    findByPhoneWithPassword: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    setPassword: jest.fn(),
  }
  const telegram = { enabled: false, sendCode: jest.fn(), reportCode: jest.fn() }
  const bot = { enabled: false, deliver: jest.fn() }
  const invites = { check: jest.fn(), consume: jest.fn(), release: jest.fn() }

  beforeEach(async () => {
    jest.resetAllMocks()
    telegram.enabled = false
    bot.enabled = false
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret' })],
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        OtpStore,
        { provide: TelegramGatewayService, useValue: telegram },
        { provide: TelegramBotService, useValue: bot },
        { provide: InvitesService, useValue: invites },
        { provide: ConfigService, useValue: { get: () => 'development' } },
      ],
    }).compile()
    service = module.get(AuthService)
  })

  /** Отправить код и подтвердить его — получить пропуск */
  async function verify(purpose: 'register' | 'reset') {
    const sent = await service.sendOtp({ phone: PHONE, purpose })
    return service.verifyOtp({ phone: PHONE, purpose, code: devCodeOf(sent) }).ticket
  }

  it('register: phone confirmed by code, password stored as hash', async () => {
    users.findByPhone.mockResolvedValue(null)
    const ticket = await verify('register')

    users.create.mockImplementation((data: object) => Promise.resolve({ ...USER, ...data }))
    const res = await service.register({
      firstName: 'Али',
      lastName: 'Умаров',
      password: 'secret1',
      ticket,
    })

    const [[saved]] = users.create.mock.calls as [[{ phone: string; passwordHash: string }]]
    expect(saved.phone).toBe(PHONE)
    expect(saved.passwordHash).not.toBe('secret1')
    expect(res.token).toBeDefined()
  })

  it('register: invite code is checked before the Telegram code is sent', async () => {
    users.findByPhone.mockResolvedValue(null)
    invites.check.mockRejectedValue(new ForbiddenException({ code: 'INVITE_INVALID' }))
    await expect(
      service.sendOtp({ phone: PHONE, purpose: 'register', inviteCode: 'FC-XXXX' }),
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(invites.check).toHaveBeenCalledWith('FC-XXXX')
  })

  it('register: invite is consumed and saved; released if the account is not created', async () => {
    users.findByPhone.mockResolvedValue(null)
    const ticket = await verify('register')
    invites.consume.mockResolvedValue('FC-7K2M')
    users.create.mockImplementation((data: object) => Promise.resolve({ ...USER, ...data }))
    const dto = { firstName: 'Али', lastName: 'Умаров', password: 'secret1', ticket }

    await service.register({ ...dto, inviteCode: 'fc-7k2m' })
    expect(invites.consume).toHaveBeenCalledWith('fc-7k2m')
    const [[saved]] = users.create.mock.calls as [[{ inviteCode?: string }]]
    expect(saved.inviteCode).toBe('FC-7K2M')

    users.create.mockRejectedValue(new Error('db down'))
    await expect(service.register({ ...dto, inviteCode: 'fc-7k2m' })).rejects.toThrow('db down')
    expect(invites.release).toHaveBeenCalledWith('FC-7K2M')
  })

  it('register: code is not sent to an already registered phone', async () => {
    users.findByPhone.mockResolvedValue(USER)
    await expect(service.sendOtp({ phone: PHONE, purpose: 'register' })).rejects.toBeInstanceOf(
      ConflictException,
    )
  })

  it('register rejects a forged ticket and a reset ticket', async () => {
    await expect(
      service.register({ firstName: 'A', lastName: 'B', password: 'secret1', ticket: 'garbage' }),
    ).rejects.toBeInstanceOf(UnauthorizedException)

    users.findByPhone.mockResolvedValue(USER)
    const resetTicket = await verify('reset')
    await expect(
      service.register({ firstName: 'A', lastName: 'B', password: 'secret1', ticket: resetTicket }),
    ).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it('login: right password passes, wrong password and unknown phone get their own errors', async () => {
    users.findByPhoneWithPassword.mockResolvedValue({
      ...USER,
      passwordHash: await hash('secret1', 4),
    })
    users.findById.mockResolvedValue(USER)
    const res = await service.login({ phone: PHONE, password: 'secret1' })
    expect(res.token).toBeDefined()
    expect(res.user).not.toHaveProperty('passwordHash')

    await expect(service.login({ phone: PHONE, password: 'wrong-pass' })).rejects.toMatchObject({
      response: { code: 'INVALID_CREDENTIALS' },
    })
    users.findByPhoneWithPassword.mockResolvedValue(null)
    await expect(service.login({ phone: PHONE, password: 'secret1' })).rejects.toMatchObject({
      response: { code: 'USER_NOT_FOUND' },
    })
  })

  it('login without a password asks to set one', async () => {
    users.findByPhoneWithPassword.mockResolvedValue({ ...USER, passwordHash: null })
    await expect(service.login({ phone: PHONE, password: 'secret1' })).rejects.toMatchObject({
      response: { code: 'PASSWORD_NOT_SET' },
    })
  })

  it('reset: only for existing accounts, sets a new password', async () => {
    users.findByPhone.mockResolvedValue(null)
    await expect(service.sendOtp({ phone: PHONE, purpose: 'reset' })).rejects.toBeInstanceOf(
      NotFoundException,
    )

    users.findByPhone.mockResolvedValue(USER)
    const ticket = await verify('reset')
    users.setPassword.mockResolvedValue(USER)
    const res = await service.resetPassword({ password: 'newpass1', ticket })
    expect(users.setPassword).toHaveBeenCalledWith('u1', expect.stringMatching(/^\$2[aby]\$/))
    expect(res.token).toBeDefined()
  })

  it('wrong code is rejected, code is single-use and bound to its purpose', async () => {
    users.findByPhone.mockResolvedValue(null)
    const devCode = devCodeOf(await service.sendOtp({ phone: PHONE, purpose: 'register' }))
    const wrong = devCode === '0000' ? '1111' : '0000'
    expect(() => service.verifyOtp({ phone: PHONE, purpose: 'register', code: wrong })).toThrow(
      BadRequestException,
    )
    expect(() => service.verifyOtp({ phone: PHONE, purpose: 'reset', code: devCode })).toThrow(
      BadRequestException,
    )
  })

  it('with Telegram enabled the code is sent there and not returned', async () => {
    telegram.enabled = true
    telegram.sendCode.mockResolvedValue('req-1')
    users.findByPhone.mockResolvedValue(null)

    const res = await service.sendOtp({ phone: PHONE, purpose: 'register' })
    expect(res).toEqual({ channel: 'telegram' })
    expect(telegram.sendCode).toHaveBeenCalledWith(PHONE, expect.stringMatching(/^\d{4}$/), 600)
  })

  it('bot takes priority over Gateway and gets the interface language', async () => {
    bot.enabled = true
    telegram.enabled = true
    bot.deliver.mockResolvedValue({ channel: 'telegram-link', link: 'https://t.me/x?start=abc' })
    users.findByPhone.mockResolvedValue(null)

    const res = await service.sendOtp({ phone: PHONE, purpose: 'register', lang: 'kg' })
    expect(res).toEqual({ channel: 'telegram-link', link: 'https://t.me/x?start=abc' })
    expect(bot.deliver).toHaveBeenCalledWith(PHONE, expect.stringMatching(/^\d{4}$/), 'kg')
    expect(telegram.sendCode).not.toHaveBeenCalled()
  })
})
