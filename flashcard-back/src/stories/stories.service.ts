import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { adminPhones } from '../admin/admin.guard'
import type { StoryDto, StoryEvent } from './stories.dto'

/** Активна сейчас: опубликована и попадает в даты показа */
const activeNow = (now: Date): Prisma.StoryWhereInput => ({
  published: true,
  AND: [
    { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
    { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
  ],
})

@Injectable()
export class StoriesService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  /** Ряд историй на главной: сначала непросмотренные, внутри — по порядку из админки */
  async forUser(userId: string) {
    const stories = await this.prisma.story.findMany({
      where: activeNow(new Date()),
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        title: true,
        cover: true,
        slides: true,
        buttonText: true,
        buttonUrl: true,
        views: { where: { userId }, select: { openedAt: true } },
      },
    })
    const list = stories.map(({ views, ...s }) => ({ ...s, seen: views.length > 0 }))
    // sort стабильный: порядок из админки внутри групп сохраняется
    return list.sort((a, b) => Number(a.seen) - Number(b.seen))
  }

  /** Открыл / досмотрел / нажал кнопку. Запоминаем первый раз — для «просмотрено» и статистики */
  async mark(userId: string, storyId: string, event: StoryEvent) {
    const story = await this.prisma.story.findUnique({
      where: { id: storyId },
      select: { id: true },
    })
    if (!story) throw new NotFoundException({ code: 'STORY_NOT_FOUND', message: 'Story not found' })
    await this.prisma.storyView.createMany({ data: [{ storyId, userId }], skipDuplicates: true })
    if (event === 'complete')
      await this.prisma.storyView.updateMany({
        where: { storyId, userId, completedAt: null },
        data: { completedAt: new Date() },
      })
    if (event === 'click')
      await this.prisma.storyView.updateMany({
        where: { storyId, userId, clickedAt: null },
        data: { clickedAt: new Date() },
      })
    return { ok: true }
  }

  /** Для админки: все истории со статистикой. Админы в цифры не попадают — они смотрят для проверки */
  async adminList() {
    const notAdmin = { user: { phone: { notIn: adminPhones(this.config) } } }
    const [stories, stats, students] = await Promise.all([
      this.prisma.story.findMany({ orderBy: [{ position: 'asc' }, { createdAt: 'desc' }] }),
      this.prisma.storyView.groupBy({
        by: ['storyId'],
        where: notAdmin,
        _count: { _all: true, completedAt: true, clickedAt: true },
      }),
      this.prisma.user.count({ where: { phone: { notIn: adminPhones(this.config) } } }),
    ])
    const byId = new Map(stats.map((s) => [s.storyId, s._count]))
    return {
      students,
      stories: stories.map((s) => {
        const c = byId.get(s.id)
        return {
          ...s,
          views: c?._all ?? 0,
          completions: c?.completedAt ?? 0,
          clicks: c?.clickedAt ?? 0,
        }
      }),
    }
  }

  async create(dto: StoryDto) {
    const data = this.toData(dto)
    // Новая история — в начало ряда
    const first = await this.prisma.story.aggregate({ _min: { position: true } })
    return this.prisma.story.create({ data: { ...data, position: (first._min.position ?? 1) - 1 } })
  }

  async update(id: string, dto: StoryDto) {
    await this.exists(id)
    return this.prisma.story.update({ where: { id }, data: this.toData(dto) })
  }

  async remove(id: string) {
    await this.exists(id)
    await this.prisma.story.delete({ where: { id } })
    return { ok: true }
  }

  /** Новый порядок ряда: позиция = индекс в списке */
  async reorder(ids: string[]) {
    await this.prisma.$transaction(
      ids.map((id, position) =>
        this.prisma.story.updateMany({ where: { id }, data: { position } }),
      ),
    )
    return { ok: true }
  }

  private async exists(id: string) {
    const story = await this.prisma.story.findUnique({ where: { id }, select: { id: true } })
    if (!story) throw new NotFoundException({ code: 'STORY_NOT_FOUND', message: 'Story not found' })
  }

  private toData(dto: StoryDto) {
    const buttonText = dto.buttonText?.trim() || null
    const buttonUrl = dto.buttonUrl?.trim() || null
    if (!buttonText !== !buttonUrl)
      throw new BadRequestException({
        code: 'BUTTON_INCOMPLETE',
        message: 'Button needs both text and link',
      })
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : null
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null
    if (startsAt && endsAt && endsAt <= startsAt)
      throw new BadRequestException({
        code: 'DATES_INVALID',
        message: 'endsAt must be after startsAt',
      })
    // Только известные поля слайда: лишнее из запроса в базу не попадает
    const slides = dto.slides.map(({ type, url, text, bg, duration }) =>
      type === 'text'
        ? { type, text: text!.trim(), bg: bg ?? '#5b4fe0', duration }
        : { type, url, duration },
    )
    return {
      title: dto.title.trim(),
      cover: dto.cover,
      slides: slides as Prisma.InputJsonValue,
      buttonText,
      buttonUrl,
      startsAt,
      endsAt,
      published: dto.published ?? false,
    }
  }
}
