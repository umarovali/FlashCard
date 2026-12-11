import { IsBoolean, IsUUID } from 'class-validator'

export class CreateReviewDto {
  @IsUUID()
  cardId!: string

  @IsBoolean()
  known!: boolean
}
