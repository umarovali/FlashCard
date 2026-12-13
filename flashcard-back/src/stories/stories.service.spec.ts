import { BadRequestException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { StoriesService } from './stories.service'
import type { PrismaService } from '../prisma/prisma.service'
import type { StoryDto } from './stories.dto'

/** Сервис без базы: подменяем только то, что нужно в тесте */
function setup(stories: unknown[] = []) {
  const prisma = {
    story: {
      findMany: jest.fn().mockResolvedValue(stories),
      aggregate: jest.fn().mockResolvedValue({ _min: { position: 3 } }),
      create: jest.fn(({ data }: { data: unknown }) => Promise.resolve(data)),
    },
  }
  const service = new StoriesService(
    prisma as unknown as PrismaService,
    { get: () => '' } as unknown as ConfigService,
  )
  return { service, prisma }
}

const base: StoryDto = {
  title: '  Новый сканер ',
  cover: 'https://x.public.blob.vercel-storage.com/c.png',
  slides: [{ type: 'text', text: ' Привет ' }],
}

describe('StoriesService', () => {
  it('unseen stories come first, admin order kept inside each group', async () => {
    const story = (id: string, seen: boolean) => ({
      id,
      title: id,
      cover: '',
      slides: [],
      buttonText: null,
      buttonUrl: null,
      views: seen ? [{}] : [],
    })
    const { service } = setup([
      story('a', true),
      story('b', false),
      story('c', true),
      story('d', false),
    ])
    const list = await service.forUser('u1')
    expect(list.map((s) => `${s.id}${s.seen ? '+' : ''}`)).toEqual(['b', 'd', 'a+', 'c+'])
    expect(list[0]).not.toHaveProperty('views')
  })

  it('new story goes to the front, text and button are tidied, default colour is set', async () => {
    const { service } = setup()
    const created = (await service.create({
      ...base,
      buttonText: ' ',
      buttonUrl: '',
    })) as unknown as Record<string, unknown>
    expect(created).toMatchObject({
      title: 'Новый сканер',
      position: 2,
      buttonText: null,
      buttonUrl: null,
      published: false,
      slides: [{ type: 'text', text: 'Привет', bg: '#5b4fe0' }],
    })
  })

  it('media slide keeps only url and duration', async () => {
    const { service } = setup()
    const slide = {
      type: 'video',
      url: 'https://v.mp4',
      duration: 12,
      text: 'лишнее',
      bg: '#000000',
    } as StoryDto['slides'][number]
    const created = (await service.create({ ...base, slides: [slide] })) as unknown as {
      slides: unknown[]
    }
    expect(created.slides).toEqual([{ type: 'video', url: 'https://v.mp4', duration: 12 }])
  })

  it('rejects a button without a link and dates in the wrong order', async () => {
    const { service } = setup()
    await expect(service.create({ ...base, buttonText: 'Попробовать' })).rejects.toBeInstanceOf(
      BadRequestException,
    )
    await expect(
      service.create({ ...base, startsAt: '2026-12-20T00:00:00Z', endsAt: '2026-12-19T00:00:00Z' }),
    ).rejects.toBeInstanceOf(BadRequestException)
  })
})
