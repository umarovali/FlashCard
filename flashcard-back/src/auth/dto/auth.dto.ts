import {
  IsString,
  IsNotEmpty,
  Matches,
  Length,
  MaxLength,
  MinLength,
  IsIn,
  IsOptional,
} from 'class-validator'
import { Transform } from 'class-transformer'
import { BOT_LANGS, type BotLang } from '../telegram-bot.texts'
import { PHONE_MESSAGE, PHONE_REGEX } from '../../common/constants'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** Зачем подтверждаем номер: регистрация или восстановление пароля */
export const OTP_PURPOSES = ['register', 'reset'] as const
export type OtpPurpose = (typeof OTP_PURPOSES)[number]

/** bcrypt учитывает только первые 72 байта */
class PasswordField {
  @IsString()
  @MinLength(6)
  @MaxLength(72)
  password!: string
}

class PhonePurpose {
  @IsString()
  @Matches(PHONE_REGEX, { message: PHONE_MESSAGE })
  phone!: string

  @IsIn(OTP_PURPOSES)
  purpose!: OtpPurpose
}

export class SendOtpDto extends PhonePurpose {
  /** Для регистрации во время закрытого теста — проверяем до отправки кода */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  inviteCode?: string

  /** Язык интерфейса — на нём бот напишет сообщение с кодом */
  @IsOptional()
  @IsIn(BOT_LANGS)
  lang?: BotLang
}

export class VerifyOtpDto extends PhonePurpose {
  @IsString()
  @Length(4, 4)
  code!: string
}

export class RegisterDto extends PasswordField {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  inviteCode?: string

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  firstName!: string

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  lastName!: string

  /** Временный токен из ответа verify-otp: доказывает, что телефон подтверждён */
  @IsString()
  @IsNotEmpty()
  ticket!: string
}

export class LoginDto extends PasswordField {
  @IsString()
  @Matches(PHONE_REGEX, { message: PHONE_MESSAGE })
  phone!: string
}

export class ResetPasswordDto extends PasswordField {
  @IsString()
  @IsNotEmpty()
  ticket!: string
}
