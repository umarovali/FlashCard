import { IsString, IsNotEmpty, MaxLength } from 'class-validator'
import { Transform } from 'class-transformer'

export class UpdateSetDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  title!: string
}
