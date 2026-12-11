import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { Transform, Type } from 'class-transformer'
import { PARTS_OF_SPEECH, type PartOfSpeech } from '../../common/constants'

export class CardsQueryDto {
  @IsOptional()
  @IsUUID()
  setId?: string

  @IsOptional()
  @IsIn(PARTS_OF_SPEECH)
  partOfSpeech?: PartOfSpeech

  @IsOptional()
  @IsString()
  @MaxLength(50)
  search?: string

  // Берём сырое значение из query: неявное приведение превратило бы "false" в true
  @IsOptional()
  @Transform(({ obj }: { obj: { known?: string } }) =>
    obj.known === 'true' ? true : obj.known === 'false' ? false : undefined,
  )
  @IsBoolean()
  known?: boolean

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number
}

class TranslationDto {
  @IsString()
  @IsNotEmpty()
  ru!: string

  @IsOptional()
  @IsString()
  kg?: string

  @IsOptional()
  @IsString()
  uz?: string
}

export class UpdateCardDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  word?: string

  @IsOptional()
  @IsString()
  @MaxLength(100)
  transcription?: string

  @IsOptional()
  @IsIn(PARTS_OF_SPEECH)
  partOfSpeech?: PartOfSpeech

  @IsOptional()
  @ValidateNested()
  @Type(() => TranslationDto)
  translation?: TranslationDto

  /** Все темы слова (заменяют прежние) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  topicIds?: string[]
}
