import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsObject,
  IsOptional,
  Matches,
  ValidateNested,
} from 'class-validator'

/**
 * События приложения (имя — snake_case). Основные:
 * app_open — открыл приложение (устройство, язык, акцент, установлено ли на экран);
 * page_view — открыл экран; speak — послушал слово; learn_start / learn_finish — «Учить»;
 * quiz_start — тест/диктант; accent_change, lang_change, translation_lang_change, theme_change,
 * skin_change — настройки; install_click / install_result / install_banner_hide — установка;
 * scan_limit_hit — упёрся в лимит сканов. На сервере пишется card_edit — правка карточки.
 */
export class EventDto {
  @Matches(/^[a-z][a-z0-9_]{1,39}$/)
  name!: string

  @IsOptional()
  @IsObject()
  props?: Record<string, unknown>

  /** Время на телефоне: события копятся и уходят пачкой */
  @IsOptional()
  @IsDateString()
  at?: string
}

export class TrackDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => EventDto)
  events!: EventDto[]
}
