import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator'

export const SLIDE_TYPES = ['image', 'video', 'text'] as const
export type SlideType = (typeof SLIDE_TYPES)[number]

/** Видео в истории — не длиннее минуты (размер ≤ 20 МБ проверяет админка и хранилище) */
export const MAX_VIDEO_SECONDS = 60
export const MAX_SLIDES = 10

/** http(s)-ссылка на файл: в production это Vercel Blob, локально — любой адрес */
const FILE_URL = { require_protocol: true, require_tld: false, protocols: ['http', 'https'] }

export class SlideDto {
  @IsIn(SLIDE_TYPES)
  type!: SlideType

  /** Картинка или видео */
  @ValidateIf((o: SlideDto) => o.type !== 'text')
  @IsUrl(FILE_URL)
  @MaxLength(1000)
  url?: string

  /** Текст на цветном фоне */
  @ValidateIf((o: SlideDto) => o.type === 'text')
  @IsString()
  @MinLength(1)
  @MaxLength(400)
  text?: string

  /** Цвет фона текстового слайда, #rrggbb */
  @IsOptional()
  @Matches(/^#[0-9a-f]{6}$/i)
  bg?: string

  /** Сколько секунд показывать; у видео — его длина */
  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(MAX_VIDEO_SECONDS)
  duration?: number
}

export class StoryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  title!: string

  @IsUrl(FILE_URL)
  @MaxLength(1000)
  cover!: string

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_SLIDES)
  @ValidateNested({ each: true })
  @Type(() => SlideDto)
  slides!: SlideDto[]

  @IsOptional()
  @IsString()
  @MaxLength(30)
  buttonText?: string | null

  /** https://… или путь внутри приложения: /scan, /learn */
  @IsOptional()
  @Matches(/^(https?:\/\/\S+|\/[^\s]*)$/, {
    message: 'buttonUrl must be a link or a path starting with /',
  })
  @MaxLength(500)
  buttonUrl?: string | null

  @IsOptional()
  @ValidateIf((o: StoryDto) => o.startsAt !== null)
  @IsISO8601()
  startsAt?: string | null

  @IsOptional()
  @ValidateIf((o: StoryDto) => o.endsAt !== null)
  @IsISO8601()
  endsAt?: string | null

  @IsOptional()
  @IsBoolean()
  published?: boolean
}

export class StoryOrderDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  ids!: string[]
}

export const STORY_EVENTS = ['open', 'complete', 'click'] as const
export type StoryEvent = (typeof STORY_EVENTS)[number]

export class StoryEventDto {
  @IsIn(STORY_EVENTS)
  event!: StoryEvent
}
