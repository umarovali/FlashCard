import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

/** bcrypt учитывает только первые 72 байта */
export class ChangePasswordDto {
  /** Не нужен, если у аккаунта ещё нет пароля (зарегистрирован до появления паролей) */
  @IsOptional()
  @IsString()
  @MaxLength(72)
  currentPassword?: string

  @IsString()
  @MinLength(6)
  @MaxLength(72)
  newPassword!: string
}
