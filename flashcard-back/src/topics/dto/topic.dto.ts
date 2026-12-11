import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator'
import { Transform } from 'class-transformer'
import { TOPIC_COLORS } from '../../common/topics'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

export class CreateTopicDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  name!: string

  /** Имя иконки Phosphor без приставки Pi: PawPrint, Pizza… Список — на фронте */
  @IsString()
  @Matches(/^[A-Za-z0-9]{1,40}$/)
  icon!: string

  @IsIn(TOPIC_COLORS)
  color!: string
}

export class UpdateTopicDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  name?: string

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9]{1,40}$/)
  icon?: string

  @IsOptional()
  @IsIn(TOPIC_COLORS)
  color?: string

  @IsOptional()
  @IsBoolean()
  hidden?: boolean
}

export class TopicCardsDto {
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  cardIds!: string[]
}
