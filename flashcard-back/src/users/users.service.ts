import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import sharp from 'sharp'
import { compare, hash } from 'bcryptjs'
import { PrismaService } from '../prisma/prisma.service'
import { BCRYPT_ROUNDS } from '../common/constants'
import { UpdateUserDto } from './dto/update-user.dto'
import { ChangePasswordDto } from './dto/change-password.dto'

/** Хеш пароля никогда не уходит клиенту */
const omit = { passwordHash: true } as const

/** Аватар — квадрат 256×256 в WebP (~10–20 КБ): храним прямо в базе как data URL */
const AVATAR_SIZE = 256

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findByPhone(phone: string) {
    return this.prisma.user.findUnique({ where: { phone }, omit })
  }

  /** Только для проверки пароля при входе */
  findByPhoneWithPassword(phone: string) {
    return this.prisma.user.findUnique({ where: { phone } })
  }

  create(data: {
    firstName: string
    lastName: string
    phone: string
    passwordHash: string
    inviteCode?: string
  }) {
    return this.prisma.user.create({ data, omit })
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, omit })
    if (!user) throw new NotFoundException('User not found')
    return user
  }

  update(id: string, dto: UpdateUserDto) {
    return this.prisma.user.update({ where: { id }, data: dto, omit })
  }

  setPassword(id: string, passwordHash: string) {
    return this.prisma.user.update({ where: { id }, data: { passwordHash }, omit })
  }

  async setAvatar(id: string, buffer: Buffer) {
    let webp: Buffer
    try {
      webp = await sharp(buffer)
        .rotate() // учитываем EXIF-поворот с телефона
        .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover' })
        .webp({ quality: 80 })
        .toBuffer()
    } catch {
      throw new BadRequestException({ code: 'BAD_IMAGE', message: 'Cannot read image' })
    }
    const avatar = `data:image/webp;base64,${webp.toString('base64')}`
    return this.prisma.user.update({ where: { id }, data: { avatar }, omit })
  }

  removeAvatar(id: string) {
    return this.prisma.user.update({ where: { id }, data: { avatar: null }, omit })
  }

  async changePassword(id: string, { currentPassword, newPassword }: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id } })
    if (!user) throw new NotFoundException('User not found')

    // Если пароль уже есть — без старого не меняем (телефон мог оказаться в чужих руках).
    // Ответ 400, а не 401: на 401 фронт разлогинивает пользователя
    if (
      user.passwordHash &&
      !(currentPassword && (await compare(currentPassword, user.passwordHash)))
    ) {
      throw new BadRequestException({
        code: 'WRONG_PASSWORD',
        message: 'Current password is wrong',
      })
    }

    await this.setPassword(id, await hash(newPassword, BCRYPT_ROUNDS))
    return { ok: true }
  }
}
