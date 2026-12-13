import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { Transform } from 'class-transformer'

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Период отчёта по дням Бишкека, включительно. По умолчанию — последние 30 дней */
export class RangeDto {
  @IsOptional()
  @Matches(DATE)
  from?: string

  @IsOptional()
  @Matches(DATE)
  to?: string
}

export class UsersQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(50)
  search?: string
}

export class CreateInvitesDto {
  @IsInt()
  @Min(1)
  @Max(100)
  count!: number

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  note?: string

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxUses?: number

  /** Опубликовать коды постом в Telegram-канале (TELEGRAM_CHANNEL) */
  @IsOptional()
  @IsBoolean()
  publish?: boolean
}
