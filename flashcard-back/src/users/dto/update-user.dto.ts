import { IsString, IsNotEmpty, MaxLength, IsOptional } from 'class-validator'
import { Transform } from 'class-transformer'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

export class UpdateUserDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  firstName?: string

  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  lastName?: string
}
