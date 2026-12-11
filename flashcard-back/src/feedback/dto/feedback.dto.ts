import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator'
import { Transform } from 'class-transformer'

export const FEEDBACK_TYPES = ['bug', 'idea', 'question'] as const
export type FeedbackType = (typeof FEEDBACK_TYPES)[number]

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** Поля приходят из multipart/form-data вместе с фото */
export class FeedbackDto {
  @IsIn(FEEDBACK_TYPES)
  type!: FeedbackType

  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  text!: string

  /** Экран, с которого пришли, или версия интерфейса — для поиска ошибки */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  context?: string
}
