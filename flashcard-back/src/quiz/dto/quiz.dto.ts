import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { Transform, Type } from 'class-transformer'
import { TRANSLATION_LANGS, type TranslationLang } from '../../common/constants'

export const QUIZ_MODES = ['test', 'dictation'] as const
export type QuizMode = (typeof QUIZ_MODES)[number]

/** forward — слово → перевод, reverse — перевод → слово, mixed — вперемешку */
export const QUIZ_DIRECTIONS = ['forward', 'mixed', 'reverse'] as const
export type QuizDirection = (typeof QUIZ_DIRECTIONS)[number]

/** Самое большое число слов в одном тесте */
export const MAX_QUIZ_SIZE = 300

/** "a,b,c" из query → ['a', 'b', 'c'] */
const csv = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.split(',').filter(Boolean) : value

export class QuizCardsQueryDto {
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  setIds?: string[]

  /** Только слова этих тем (любой из них) */
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  topicIds?: string[]

  /** Конкретные карточки — для «Повторить ошибки» */
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @ArrayMaxSize(MAX_QUIZ_SIZE)
  @IsUUID('all', { each: true })
  cardIds?: string[]

  @IsOptional()
  @IsInt()
  @Min(0)
  unitFrom?: number

  @IsOptional()
  @IsInt()
  @Min(0)
  unitTo?: number

  /** Сколько случайных слов взять (не меньше 5); без него — все */
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(MAX_QUIZ_SIZE)
  count?: number
}

export class QuizItemDto {
  @IsUUID()
  cardId!: string

  /** Спрашивали наоборот: показали перевод, ответ — английское слово */
  @IsBoolean()
  reversed!: boolean

  /** Тест: ученик нажал «знаю» */
  @IsOptional()
  @IsBoolean()
  known?: boolean

  /** Диктант: что ученик написал */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  answer?: string
}

export class CreateQuizResultDto {
  @IsIn(QUIZ_MODES)
  mode!: QuizMode

  @IsOptional()
  @IsIn(QUIZ_DIRECTIONS)
  direction?: QuizDirection

  /** Старые версии сайта присылают флаг вместо направления: true — вперемешку */
  @IsOptional()
  @IsBoolean()
  bothWays?: boolean

  @IsIn(TRANSLATION_LANGS)
  lang!: TranslationLang

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_QUIZ_SIZE)
  @ValidateNested({ each: true })
  @Type(() => QuizItemDto)
  items!: QuizItemDto[]
}
