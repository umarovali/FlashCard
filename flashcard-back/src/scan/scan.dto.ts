import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'
import { Transform } from 'class-transformer'

// Поля приходят из multipart/form-data строками; пустую строку считаем «не задано»
const toInt = ({ value }: { value: unknown }) =>
  value === '' || value === undefined || value === null ? undefined : Number(value)

export class ScanDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @MaxLength(80)
  title?: string

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(1)
  @Max(10000)
  rangeFrom?: number

  @IsOptional()
  @Transform(toInt)
  @IsInt()
  @Min(1)
  @Max(10000)
  rangeTo?: number

  /** Один на снимок: повторная отправка того же снимка (двойное нажатие) не создаёт второй набор */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  requestId?: string
}
