import { IsIn, IsString, MaxLength, MinLength } from 'class-validator'
import { Transform } from 'class-transformer'

export const ACCENTS = ['en-GB', 'en-US'] as const
export type Accent = (typeof ACCENTS)[number]

export class TtsDto {
  /** Слово или короткая фраза с карточки */
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  text!: string

  @IsIn(ACCENTS)
  accent!: Accent
}
