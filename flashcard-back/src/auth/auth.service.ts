import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
  Logger,
  HttpException,
  HttpStatus,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { randomInt } from 'crypto'
import { compare, hash } from 'bcryptjs'
import { UsersService } from '../users/users.service'
import { BCRYPT_ROUNDS } from '../common/constants'
import { TelegramGatewayService } from './telegram-gateway.service'
import { TelegramBotService, type Delivery } from './telegram-bot.service'
import { OtpStore, OTP_TTL_MS } from './otp.store'
import { InvitesService } from '../invites/invites.service'
import {
  SendOtpDto,
  VerifyOtpDto,
  RegisterDto,
  LoginDto,
  ResetPasswordDto,
  type OtpPurpose,
} from './dto/auth.dto'

const OTP_RESEND_MS = 60 * 1000
const OTP_MAX_ATTEMPTS = 5

export type AccessPayload = { sub: string; phone: string; type: 'access' }
/** Пропуск после подтверждения номера: на регистрацию или смену пароля */
type TicketPayload = { phone: string; type: OtpPurpose }

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private config: ConfigService,
    private otpStore: OtpStore,
    private bot: TelegramBotService,
    private telegram: TelegramGatewayService,
    private invites: InvitesService,
  ) {}

  private get isDev() {
    return this.config.get('NODE_ENV') !== 'production'
  }

  async sendOtp({ phone, purpose, lang = 'ru', inviteCode }: SendOtpDto) {
    const user = await this.usersService.findByPhone(phone)
    if (purpose === 'register' && user) {
      throw new ConflictException({ code: 'PHONE_EXISTS', message: 'Phone already registered' })
    }
    if (purpose === 'reset' && !user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'No account with this phone' })
    }
    // Закрытый тест: неверный код — сразу, чтобы не слать сообщение в Telegram зря
    if (purpose === 'register') await this.invites.check(inviteCode)

    const existing = this.otpStore.get(phone)
    if (existing && Date.now() - existing.sentAt < OTP_RESEND_MS) {
      throw new HttpException(
        { code: 'OTP_WAIT', message: 'Please wait before requesting a new code' },
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }

    const code = randomInt(1000, 10000).toString()
    let requestId: string | undefined
    let delivery: Delivery | { channel: 'dev'; devCode: string }

    // Свой бот (бесплатно) → Telegram Gateway ($0.01) → в разработке код на экране
    if (this.bot.enabled) {
      delivery = await this.bot.deliver(phone, code, lang)
    } else if (this.telegram.enabled) {
      requestId = await this.telegram.sendCode(phone, code, OTP_TTL_MS / 1000)
      delivery = { channel: 'telegram' }
    } else if (!this.isDev) {
      this.logger.error('Neither TELEGRAM_BOT_TOKEN nor TELEGRAM_GATEWAY_TOKEN is set')
      throw new HttpException(
        { code: 'OTP_SEND_FAILED', message: 'Code delivery is not configured' },
        HttpStatus.SERVICE_UNAVAILABLE,
      )
    } else {
      this.logger.log(`OTP for ${phone}: ${code}`)
      delivery = { channel: 'dev', devCode: code }
    }

    this.otpStore.set(phone, {
      code,
      purpose,
      requestId,
      expiresAt: Date.now() + OTP_TTL_MS,
      sentAt: Date.now(),
      attempts: 0,
    })

    return delivery
  }

  verifyOtp({ phone, code, purpose }: VerifyOtpDto) {
    const entry = this.otpStore.get(phone)
    if (!entry || entry.purpose !== purpose) {
      this.otpStore.delete(phone)
      throw new BadRequestException({ code: 'OTP_EXPIRED', message: 'OTP not found or expired' })
    }

    if (entry.requestId) this.telegram.reportCode(entry.requestId, code)

    if (entry.code !== code) {
      entry.attempts += 1
      if (entry.attempts >= OTP_MAX_ATTEMPTS) this.otpStore.delete(phone)
      throw new BadRequestException({ code: 'OTP_INVALID', message: 'Invalid OTP code' })
    }

    this.otpStore.delete(phone)
    const ticket = this.jwtService.sign({ phone, type: purpose } satisfies TicketPayload, {
      expiresIn: '15m',
    })
    return { ticket }
  }

  async register(dto: RegisterDto) {
    const { phone } = this.readTicket(dto.ticket, 'register')
    if (await this.usersService.findByPhone(phone)) {
      throw new ConflictException({ code: 'PHONE_EXISTS', message: 'Phone already registered' })
    }

    const passwordHash = await hash(dto.password, BCRYPT_ROUNDS)
    const inviteCode = await this.invites.consume(dto.inviteCode)
    try {
      const user = await this.usersService.create({
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone,
        passwordHash,
        inviteCode,
      })
      return { token: this.signAccess(user.id, user.phone), user }
    } catch (error) {
      if (inviteCode) await this.invites.release(inviteCode)
      throw error
    }
  }

  async login({ phone, password }: LoginDto) {
    const found = await this.usersService.findByPhoneWithPassword(phone)

    // Говорим прямо, что номера нет, — ученик сразу поймёт, что нужна регистрация.
    // Скрывать это смысла нет: регистрация всё равно сообщает «номер уже занят».
    if (!found) {
      throw new UnauthorizedException({
        code: 'USER_NOT_FOUND',
        message: 'No account with this phone',
      })
    }
    if (!found.passwordHash) {
      // Зарегистрировался до появления паролей — пусть задаст его через «Забыли пароль»
      throw new UnauthorizedException({ code: 'PASSWORD_NOT_SET', message: 'Set a password first' })
    }
    if (!(await compare(password, found.passwordHash))) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Wrong phone or password',
      })
    }

    const user = await this.usersService.findById(found.id) // уже без хеша пароля
    return { token: this.signAccess(user.id, user.phone), user }
  }

  async resetPassword(dto: ResetPasswordDto) {
    const { phone } = this.readTicket(dto.ticket, 'reset')
    const found = await this.usersService.findByPhone(phone)
    if (!found) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'No account with this phone' })
    }

    const user = await this.usersService.setPassword(
      found.id,
      await hash(dto.password, BCRYPT_ROUNDS),
    )
    return { token: this.signAccess(user.id, user.phone), user }
  }

  private readTicket(ticket: string, type: OtpPurpose) {
    try {
      const payload = this.jwtService.verify<TicketPayload>(ticket)
      if (payload.type === type) return payload
    } catch {
      // ниже — общая ошибка
    }
    throw new UnauthorizedException({
      code: 'SESSION_EXPIRED',
      message: 'Session expired, verify your phone again',
    })
  }

  private signAccess(id: string, phone: string) {
    return this.jwtService.sign({ sub: id, phone, type: 'access' } satisfies AccessPayload)
  }
}
