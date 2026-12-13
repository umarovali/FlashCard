import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { APP_TIMEZONE, startOfToday } from '../common/constants'
import { ScanLimitsService } from '../scan/scan-limits.service'
import { adminPhones } from './admin.guard'
import type { RangeDto } from './admin.dto'

const DAY_MS = 86_400_000
const OFFSET_MS = 6 * 3600_000 // Бишкек, UTC+6

/** Дата YYYY-MM-DD по Бишкеку */
const localDate = (ms: number) => new Date(ms + OFFSET_MS).toISOString().slice(0, 10)
const shift = (date: string, days: number) =>
  localDate(Date.parse(`${date}T00:00:00Z`) - OFFSET_MS + days * DAY_MS)
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1

/** Колонка времени → день по Бишкеку */
const day = (column: string) =>
  Prisma.raw(`((${column} AT TIME ZONE 'UTC') AT TIME ZONE '${APP_TIMEZONE}')::date`)

/** Мелкие числа приходят из Postgres как bigint/numeric — приводим к number */
type Row = Record<string, unknown>
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v))
/** Значение из JSON/SQL → строка для подписи; пусто → fallback */
function str(v: unknown, fallback = '?'): string {
  if (v === null || v === undefined) return fallback
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return `${v}`
  return JSON.stringify(v)
}

/** Функции приложения: откуда берём «кто пользовался» и «сколько раз» */
const FEATURES: { key: string; sql: Prisma.Sql }[] = [
  { key: 'scan', sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Scan" WHERE status = 'ok'` },
  { key: 'learn', sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Review"` },
  {
    key: 'test',
    sql: Prisma.sql`SELECT "userId", "createdAt" FROM "QuizResult" WHERE mode = 'test'`,
  },
  {
    key: 'dictation',
    sql: Prisma.sql`SELECT "userId", "createdAt" FROM "QuizResult" WHERE mode = 'dictation'`,
  },
  { key: 'speak', sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Event" WHERE name = 'speak'` },
  {
    key: 'card_edit',
    sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Event" WHERE name = 'card_edit'`,
  },
  {
    key: 'custom_topic',
    sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Topic" WHERE key IS NULL`,
  },
  {
    key: 'install',
    sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Event"
      WHERE (name = 'install_result' AND props->>'outcome' = 'accepted')
         OR (name = 'app_open' AND props->>'standalone' = 'true')`,
  },
  {
    key: 'accent_change',
    sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Event" WHERE name = 'accent_change'`,
  },
  {
    key: 'lang_change',
    sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Event" WHERE name = 'lang_change'`,
  },
  {
    key: 'theme_change',
    sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Event" WHERE name = 'theme_change'`,
  },
  {
    key: 'skin_change',
    sql: Prisma.sql`SELECT "userId", "createdAt" FROM "Event" WHERE name = 'skin_change'`,
  },
]

/** Свойства устройства и настроек из последнего app_open каждого ученика */
const AUDIENCE_KEYS = [
  'os',
  'browser',
  'standalone',
  'lang',
  'translationLang',
  'accent',
  'theme',
  'skin',
] as const

/**
 * Аналитика для панели flashcard-admin. Админы (ADMIN_PHONES) в цифры не попадают,
 * кроме расходов на ИИ — это реальные деньги, кто бы ни сканировал.
 */
@Injectable()
export class AnalyticsService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private limits: ScanLimitsService,
  ) {}

  /** Период и такой же по длине период перед ним — для сравнения «было / стало» */
  range({ from, to }: RangeDto) {
    const today = localDate(Date.now())
    const end = to && to <= today ? to : today
    const start = from && from <= end ? from : shift(end, -29)
    const length = daysBetween(start, end)
    return {
      from: start,
      to: end,
      prevFrom: shift(start, -length),
      prevTo: shift(start, -1),
      today,
      length,
    }
  }

  /** Общее начало запросов: настоящие ученики (без админов) и дни их активности */
  private base() {
    const admins = adminPhones(this.config)
    return Prisma.sql`
      WITH real_users AS (
        SELECT id, "createdAt", ${day('"createdAt"')} AS signup_day
        FROM "User" WHERE phone <> ALL(${admins}::text[])
      ),
      active_days AS (
        SELECT DISTINCT a."userId" AS user_id, ${day('a."createdAt"')} AS day
        FROM (
          SELECT "userId", "createdAt" FROM "Event"
          UNION ALL SELECT "userId", "createdAt" FROM "Review"
          UNION ALL SELECT "userId", "createdAt" FROM "Scan"
          UNION ALL SELECT "userId", "createdAt" FROM "QuizResult"
        ) a
        JOIN real_users u ON u.id = a."userId"
      )`
  }

  // ---------- Обзор ----------

  async overview(dto: RangeDto) {
    const r = this.range(dto)
    const [kpi] = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT
        (SELECT count(*) FROM real_users) AS "usersTotal",
        (SELECT count(DISTINCT user_id) FROM active_days WHERE day = ${r.today}::date) AS dau,
        (SELECT count(DISTINCT user_id) FROM active_days WHERE day > ${r.today}::date - 7) AS wau,
        (SELECT count(DISTINCT user_id) FROM active_days WHERE day > ${r.today}::date - 30) AS mau,
        (SELECT count(DISTINCT user_id) FROM active_days
          WHERE day BETWEEN ${r.from}::date AND ${r.to}::date) AS active,
        (SELECT count(DISTINCT user_id) FROM active_days
          WHERE day BETWEEN ${r.prevFrom}::date AND ${r.prevTo}::date) AS "activePrev",
        (SELECT count(*) FROM "Card") AS "cardsTotal",
        (SELECT count(*) FROM "Card" WHERE known) AS "knownTotal",
        (SELECT coalesce(sum("costUsd"), 0) FROM "AiUsage") AS "costTotal"`

    const series = await this.series(r.prevFrom, r.to)
    const current = series.filter((d) => d.day >= r.from)
    const previous = series.filter((d) => d.day < r.from)
    const sum = (rows: typeof series, key: keyof (typeof series)[number]) =>
      rows.reduce((acc, d) => acc + (d[key] as number), 0)
    const totals = (rows: typeof series) => ({
      newUsers: sum(rows, 'newUsers'),
      scans: sum(rows, 'scans'),
      cards: sum(rows, 'cards'),
      reviews: sum(rows, 'reviews'),
      quizzes: sum(rows, 'tests') + sum(rows, 'dictations'),
      costUsd: sum(rows, 'costUsd'),
    })

    const { global } = this.limits.limits
    const globalUsed = await this.prisma.scan.count({ where: { status: 'ok' } })
    // Сегодняшние неудачные сканы (вместе с админами): если их много — что-то со связью с ИИ
    const scanFailedToday = await this.prisma.scan.count({
      where: { status: 'failed', createdAt: { gte: startOfToday() } },
    })
    return {
      range: r,
      scanFailedToday,
      usersTotal: num(kpi.usersTotal),
      dau: num(kpi.dau),
      wau: num(kpi.wau),
      mau: num(kpi.mau),
      active: num(kpi.active),
      activePrev: num(kpi.activePrev),
      cardsTotal: num(kpi.cardsTotal),
      knownTotal: num(kpi.knownTotal),
      costTotal: num(kpi.costTotal),
      current: totals(current),
      previous: totals(previous),
      scanBudget: { used: globalUsed, limit: global },
      series: current,
    }
  }

  /** По дням: регистрации, активные (за день и за 7 дней), сканы, повторения, тесты, расходы */
  private async series(from: string, to: string) {
    const rows = await this.prisma.$queryRaw<Row[]>`${this.base()},
      d AS (SELECT generate_series(${from}::date, ${to}::date, interval '1 day')::date AS day),
      signups AS (SELECT signup_day AS day, count(*) AS n FROM real_users GROUP BY 1),
      active AS (SELECT day, count(*) AS n FROM active_days GROUP BY 1),
      scans AS (
        SELECT ${day('s."createdAt"')} AS day,
          count(*) FILTER (WHERE s.status = 'ok') AS ok,
          count(*) FILTER (WHERE s.status = 'failed') AS failed
        FROM "Scan" s JOIN real_users u ON u.id = s."userId" GROUP BY 1),
      cards AS (
        SELECT ${day('c."createdAt"')} AS day, count(*) AS n
        FROM "Card" c JOIN "Set" st ON st.id = c."setId" JOIN real_users u ON u.id = st."userId" GROUP BY 1),
      reviews AS (
        SELECT ${day('r."createdAt"')} AS day, count(*) AS n
        FROM "Review" r JOIN real_users u ON u.id = r."userId" GROUP BY 1),
      quizzes AS (
        SELECT ${day('q."createdAt"')} AS day,
          count(*) FILTER (WHERE q.mode = 'test') AS tests,
          count(*) FILTER (WHERE q.mode = 'dictation') AS dictations
        FROM "QuizResult" q JOIN real_users u ON u.id = q."userId" GROUP BY 1),
      cost AS (SELECT ${day('"createdAt"')} AS day, sum("costUsd") AS usd FROM "AiUsage" GROUP BY 1)
      SELECT d.day::text AS day,
        coalesce(signups.n, 0) AS "newUsers",
        coalesce(active.n, 0) AS "activeUsers",
        (SELECT count(DISTINCT user_id) FROM active_days a
          WHERE a.day BETWEEN d.day - 6 AND d.day) AS "weeklyActive",
        coalesce(scans.ok, 0) AS scans,
        coalesce(scans.failed, 0) AS "scansFailed",
        coalesce(cards.n, 0) AS cards,
        coalesce(reviews.n, 0) AS reviews,
        coalesce(quizzes.tests, 0) AS tests,
        coalesce(quizzes.dictations, 0) AS dictations,
        coalesce(cost.usd, 0) AS "costUsd",
        (SELECT count(*) FROM real_users WHERE signup_day <= d.day) AS "usersCumulative"
      FROM d
      LEFT JOIN signups USING (day) LEFT JOIN active USING (day) LEFT JOIN scans USING (day)
      LEFT JOIN cards USING (day) LEFT JOIN reviews USING (day) LEFT JOIN quizzes USING (day)
      LEFT JOIN cost USING (day)
      ORDER BY d.day`
    return rows.map((row) => ({
      day: String(row.day),
      newUsers: num(row.newUsers),
      activeUsers: num(row.activeUsers),
      weeklyActive: num(row.weeklyActive),
      usersCumulative: num(row.usersCumulative),
      scans: num(row.scans),
      scansFailed: num(row.scansFailed),
      cards: num(row.cards),
      reviews: num(row.reviews),
      tests: num(row.tests),
      dictations: num(row.dictations),
      costUsd: num(row.costUsd),
    }))
  }

  // ---------- Удержание и воронка ----------

  async retention() {
    const today = localDate(Date.now())
    // День N после регистрации: «был именно в этот день» и «вернулся в этот день или позже»
    const dayN = await this.prisma.$queryRaw<Row[]>`${this.base()},
      n AS (SELECT unnest(ARRAY[1, 3, 7, 14, 30]) AS n)
      SELECT n.n AS day,
        count(u.id) FILTER (WHERE u.signup_day <= ${today}::date - n.n) AS eligible,
        count(u.id) FILTER (WHERE u.signup_day <= ${today}::date - n.n AND EXISTS (
          SELECT 1 FROM active_days a WHERE a.user_id = u.id AND a.day = u.signup_day + n.n)) AS exact,
        count(u.id) FILTER (WHERE u.signup_day <= ${today}::date - n.n AND EXISTS (
          SELECT 1 FROM active_days a WHERE a.user_id = u.id AND a.day >= u.signup_day + n.n)) AS "orLater"
      FROM n CROSS JOIN real_users u
      GROUP BY n.n ORDER BY n.n`

    // Когорты по неделе регистрации: доля активных в неделю 0, 1, 2… после регистрации
    const cohorts = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT date_trunc('week', u.signup_day)::date::text AS week,
        count(DISTINCT u.id) AS size,
        floor((a.day - u.signup_day) / 7)::int AS offset,
        count(DISTINCT a.user_id) AS active
      FROM real_users u
      LEFT JOIN active_days a ON a.user_id = u.id AND a.day >= u.signup_day
      GROUP BY 1, 3 ORDER BY 1, 3`

    const byWeek = new Map<string, { week: string; size: number; weeks: number[] }>()
    const sizes = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT date_trunc('week', signup_day)::date::text AS week, count(*) AS size
      FROM real_users GROUP BY 1 ORDER BY 1`
    for (const s of sizes)
      byWeek.set(String(s.week), { week: String(s.week), size: num(s.size), weeks: [] })
    for (const c of cohorts) {
      const entry = byWeek.get(String(c.week))
      if (!entry || c.offset === null) continue
      entry.weeks[num(c.offset)] = num(c.active)
    }
    return {
      dayN: dayN.map((d) => ({
        day: num(d.day),
        eligible: num(d.eligible),
        exact: num(d.exact),
        orLater: num(d.orLater),
      })),
      cohorts: [...byWeek.values()].map((c) => ({
        ...c,
        weeks: Array.from({ length: c.weeks.length }, (_, i) => c.weeks[i] ?? 0),
      })),
    }
  }

  /** Путь ученика: зарегистрировался → сканировал → учил → тест → вернулся → активен на 2-й неделе */
  async funnel(dto: RangeDto) {
    const r = this.range(dto)
    const [f] = await this.prisma.$queryRaw<Row[]>`${this.base()},
      cohort AS (SELECT * FROM real_users WHERE signup_day BETWEEN ${r.from}::date AND ${r.to}::date)
      SELECT
        (SELECT count(*) FROM cohort) AS registered,
        (SELECT count(*) FROM cohort c
          WHERE EXISTS (SELECT 1 FROM "Scan" s WHERE s."userId" = c.id AND s.status = 'ok')) AS scanned,
        (SELECT count(*) FROM cohort c
          WHERE EXISTS (SELECT 1 FROM "Review" x WHERE x."userId" = c.id)) AS learned,
        (SELECT count(*) FROM cohort c
          WHERE EXISTS (SELECT 1 FROM "QuizResult" x WHERE x."userId" = c.id)) AS quizzed,
        (SELECT count(*) FROM cohort c
          WHERE (SELECT count(*) FROM active_days a WHERE a.user_id = c.id) >= 2) AS returned,
        (SELECT count(*) FROM cohort c WHERE EXISTS (
          SELECT 1 FROM active_days a WHERE a.user_id = c.id
            AND a.day BETWEEN c.signup_day + 7 AND c.signup_day + 13)) AS "week2",
        (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY mins) FROM (
          SELECT extract(epoch FROM min(s."createdAt") - c."createdAt") / 60 AS mins
          FROM cohort c JOIN "Scan" s ON s."userId" = c.id AND s.status = 'ok' GROUP BY c.id, c."createdAt"
        ) t) AS "medianMinutesToFirstScan"`
    return {
      range: r,
      steps: (['registered', 'scanned', 'learned', 'quizzed', 'returned', 'week2'] as const).map(
        (key) => ({
          key,
          users: num(f[key]),
        }),
      ),
      medianMinutesToFirstScan:
        f.medianMinutesToFirstScan === null ? null : num(f.medianMinutesToFirstScan),
    }
  }

  // ---------- Функции ----------

  async features(dto: RangeDto) {
    const r = this.range(dto)
    const union = Prisma.join(
      FEATURES.map(
        (f) =>
          Prisma.sql`SELECT ${f.key}::text AS feature, x."userId", x."createdAt" FROM (${f.sql}) x`,
      ),
      ' UNION ALL ',
    )
    const rows = await this.prisma.$queryRaw<Row[]>`${this.base()},
      used AS (
        SELECT f.feature, f."userId" FROM (${union}) f
        JOIN real_users u ON u.id = f."userId"
        WHERE ${day('f."createdAt"')} BETWEEN ${r.from}::date AND ${r.to}::date
      )
      SELECT feature, count(DISTINCT "userId") AS users, count(*) AS actions FROM used GROUP BY feature`
    const [active] = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT count(DISTINCT user_id) AS n FROM active_days WHERE day BETWEEN ${r.from}::date AND ${r.to}::date`

    const screens = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT e.props->>'screen' AS screen, count(*) AS views, count(DISTINCT e."userId") AS users
      FROM "Event" e JOIN real_users u ON u.id = e."userId"
      WHERE e.name = 'page_view' AND ${day('e."createdAt"')} BETWEEN ${r.from}::date AND ${r.to}::date
      GROUP BY 1 ORDER BY views DESC LIMIT 30`

    const found = new Map(rows.map((row) => [String(row.feature), row]))
    return {
      range: r,
      activeUsers: num(active.n),
      features: FEATURES.map(({ key }) => ({
        key,
        users: num(found.get(key)?.users),
        actions: num(found.get(key)?.actions),
      })),
      screens: screens.map((s) => ({
        screen: str(s.screen),
        views: num(s.views),
        users: num(s.users),
      })),
    }
  }

  // ---------- Обучение и качество скана ----------

  async learning(dto: RangeDto) {
    const r = this.range(dto)
    const inRange = (column: string) =>
      Prisma.sql`${day(column)} BETWEEN ${r.from}::date AND ${r.to}::date`

    const quizzes = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT q.mode, count(*) AS count, avg(q.score) AS "avgScore", avg(q.total) AS "avgWords"
      FROM "QuizResult" q JOIN real_users u ON u.id = q."userId"
      WHERE ${inRange('q."createdAt"')} GROUP BY q.mode`

    const [reviews] = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT count(*) AS total, count(*) FILTER (WHERE r.known) AS known,
        count(DISTINCT r."userId") AS users
      FROM "Review" r JOIN real_users u ON u.id = r."userId" WHERE ${inRange('r."createdAt"')}`

    const [scan] = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT count(*) FILTER (WHERE s.status = 'ok') AS ok,
        count(*) FILTER (WHERE s.status = 'failed') AS failed,
        avg(s."durationMs") FILTER (WHERE s.status = 'ok') AS "avgDurationMs",
        avg(s."cardsCount") FILTER (WHERE s.status = 'ok') AS "avgCards",
        coalesce(sum(s."cardsCount"), 0) AS "cardsScanned"
      FROM "Scan" s JOIN real_users u ON u.id = s."userId" WHERE ${inRange('s."createdAt"')}`

    const failures = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT s."errorCode" AS code, count(*) AS count
      FROM "Scan" s JOIN real_users u ON u.id = s."userId"
      WHERE s.status = 'failed' AND ${inRange('s."createdAt"')} GROUP BY 1 ORDER BY 2 DESC`

    // Каждая неудача отдельно — чтобы разбираться со сбоями. Здесь и админы: их ошибки тоже настоящие.
    // recovered — получился ли у ученика скан в течение часа после ошибки
    const recentFailures = await this.prisma.$queryRaw<Row[]>`
      SELECT s.id, s."createdAt", s."errorCode", s."errorDetail", s.attempts, s."durationMs",
        u.id AS "userId", u."firstName", u."lastName",
        EXISTS (SELECT 1 FROM "Scan" ok WHERE ok."userId" = s."userId" AND ok.status = 'ok'
          AND ok."createdAt" > s."createdAt" AND ok."createdAt" < s."createdAt" + interval '1 hour'
        ) AS recovered
      FROM "Scan" s JOIN "User" u ON u.id = s."userId"
      WHERE s.status = 'failed' AND ${inRange('s."createdAt"')}
      ORDER BY s."createdAt" DESC LIMIT 100`

    // Правки после скана: что именно ученики исправляют за ИИ
    const edits = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT f.field, count(*) AS count FROM "Event" e
      JOIN real_users u ON u.id = e."userId"
      CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(e.props->'fields', '[]'::jsonb)) AS f(field)
      WHERE e.name = 'card_edit' AND ${inRange('e."createdAt"')} GROUP BY 1 ORDER BY 2 DESC`
    const [editedCards] = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT count(*) AS n FROM "Event" e JOIN real_users u ON u.id = e."userId"
      WHERE e.name = 'card_edit' AND ${inRange('e."createdAt"')}`

    const speak = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT coalesce(e.props->>'source', '?') AS source, count(*) AS count
      FROM "Event" e JOIN real_users u ON u.id = e."userId"
      WHERE e.name = 'speak' AND ${inRange('e."createdAt"')} GROUP BY 1`

    const [words] = await this.prisma.$queryRaw<Row[]>`${this.base()},
      per_user AS (
        SELECT st."userId", count(*) AS cards, count(*) FILTER (WHERE c.known) AS known
        FROM "Card" c JOIN "Set" st ON st.id = c."setId" JOIN real_users u ON u.id = st."userId"
        GROUP BY 1)
      SELECT coalesce(sum(cards), 0) AS cards, coalesce(sum(known), 0) AS known,
        coalesce(avg(cards), 0) AS "avgCards", coalesce(avg(known), 0) AS "avgKnown"
      FROM per_user`

    return {
      range: r,
      quizzes: quizzes.map((q) => ({
        mode: String(q.mode),
        count: num(q.count),
        avgScore: num(q.avgScore),
        avgWords: num(q.avgWords),
      })),
      reviews: { total: num(reviews.total), known: num(reviews.known), users: num(reviews.users) },
      scan: {
        ok: num(scan.ok),
        failed: num(scan.failed),
        avgDurationMs: num(scan.avgDurationMs),
        avgCards: num(scan.avgCards),
        cardsScanned: num(scan.cardsScanned),
        failures: failures.map((f) => ({ code: str(f.code, 'UNKNOWN'), count: num(f.count) })),
        recentFailures: recentFailures.map((f) => ({
          id: str(f.id),
          at: (f.createdAt as Date).toISOString(),
          code: str(f.errorCode, 'UNKNOWN'),
          detail: f.errorDetail === null ? null : str(f.errorDetail),
          attempts: num(f.attempts),
          durationMs: num(f.durationMs),
          userId: str(f.userId),
          name: `${str(f.firstName, '')} ${str(f.lastName, '')}`.trim(),
          recovered: Boolean(f.recovered),
        })),
      },
      edits: {
        cards: num(editedCards.n),
        fields: edits.map((e) => ({ field: String(e.field), count: num(e.count) })),
      },
      speak: speak.map((s) => ({ source: String(s.source), count: num(s.count) })),
      words: {
        cards: num(words.cards),
        known: num(words.known),
        avgCards: num(words.avgCards),
        avgKnown: num(words.avgKnown),
      },
    }
  }

  // ---------- Аудитория ----------

  async audience() {
    const latest = await this.prisma.$queryRaw<Row[]>`${this.base()}
      SELECT DISTINCT ON (e."userId") e.props
      FROM "Event" e JOIN real_users u ON u.id = e."userId"
      WHERE e.name = 'app_open'
      ORDER BY e."userId", e."createdAt" DESC`
    const [{ n: total }] = await this.prisma.$queryRaw<
      Row[]
    >`${this.base()} SELECT count(*) AS n FROM real_users`

    const breakdown = Object.fromEntries(
      AUDIENCE_KEYS.map((key) => {
        const counts = new Map<string, number>()
        for (const row of latest) {
          const props = (row.props ?? {}) as Record<string, unknown>
          const value = str(props[key])
          counts.set(value, (counts.get(value) ?? 0) + 1)
        }
        return [
          key,
          [...counts].map(([value, users]) => ({ value, users })).sort((a, b) => b.users - a.users),
        ]
      }),
    )
    return { usersTotal: num(total), usersWithDevice: latest.length, ...breakdown }
  }

  // ---------- Расходы на ИИ ----------

  async ai(dto: RangeDto) {
    const r = this.range(dto)
    const daily = await this.prisma.$queryRaw<Row[]>`
      WITH d AS (SELECT generate_series(${r.from}::date, ${r.to}::date, interval '1 day')::date AS day)
      SELECT d.day::text AS day,
        coalesce(sum(a."costUsd") FILTER (WHERE a.kind = 'scan'), 0) AS scan,
        coalesce(sum(a."costUsd") FILTER (WHERE a.kind = 'grade'), 0) AS grade,
        coalesce(sum(a."costUsd") FILTER (WHERE a.kind = 'topics'), 0) AS topics,
        coalesce(sum(a."costUsd") FILTER (WHERE a.kind = 'word'), 0) AS word
      FROM d LEFT JOIN "AiUsage" a ON ${day('a."createdAt"')} = d.day
      GROUP BY d.day ORDER BY d.day`

    const kinds = await this.prisma.$queryRaw<Row[]>`
      SELECT kind, count(*) AS requests, sum("inputTokens") AS "inputTokens",
        sum("outputTokens") AS "outputTokens", sum("costUsd") AS "costUsd", avg("costUsd") AS "avgCostUsd"
      FROM "AiUsage" WHERE ${day('"createdAt"')} BETWEEN ${r.from}::date AND ${r.to}::date
      GROUP BY kind ORDER BY "costUsd" DESC`

    const top = await this.prisma.$queryRaw<Row[]>`
      SELECT u.id, u."firstName", u."lastName", count(*) AS requests, sum(a."costUsd") AS "costUsd"
      FROM "AiUsage" a JOIN "User" u ON u.id = a."userId"
      WHERE ${day('a."createdAt"')} BETWEEN ${r.from}::date AND ${r.to}::date
      GROUP BY u.id ORDER BY "costUsd" DESC LIMIT 10`

    const [all] = await this.prisma.$queryRaw<Row[]>`
      SELECT coalesce(sum("costUsd"), 0) AS total,
        coalesce(avg("costUsd") FILTER (WHERE kind = 'scan'), 0) AS "avgScan" FROM "AiUsage"`
    const { global } = this.limits.limits
    const globalUsed = await this.prisma.scan.count({ where: { status: 'ok' } })

    return {
      range: r,
      daily: daily.map((d) => ({
        day: String(d.day),
        scan: num(d.scan),
        grade: num(d.grade),
        topics: num(d.topics),
        word: num(d.word),
      })),
      kinds: kinds.map((k) => ({
        kind: String(k.kind),
        requests: num(k.requests),
        inputTokens: num(k.inputTokens),
        outputTokens: num(k.outputTokens),
        costUsd: num(k.costUsd),
        avgCostUsd: num(k.avgCostUsd),
      })),
      topUsers: top.map((t) => ({
        id: String(t.id),
        name: `${String(t.firstName)} ${String(t.lastName)}`,
        requests: num(t.requests),
        costUsd: num(t.costUsd),
      })),
      totalUsd: num(all.total),
      avgScanUsd: num(all.avgScan),
      scanBudget: { used: globalUsed, limit: global },
    }
  }

  // ---------- Ученики ----------

  async users(search?: string) {
    const admins = adminPhones(this.config)
    const like = search ? `%${search}%` : null
    const rows = await this.prisma.$queryRaw<Row[]>`
      WITH activity AS (
        SELECT "userId", "createdAt" FROM "Event"
        UNION ALL SELECT "userId", "createdAt" FROM "Review"
        UNION ALL SELECT "userId", "createdAt" FROM "Scan"
        UNION ALL SELECT "userId", "createdAt" FROM "QuizResult"
      )
      SELECT u.id, u."firstName", u."lastName", u.phone, u."inviteCode", u."createdAt",
        u.phone = ANY(${admins}::text[]) AS "isAdmin",
        (SELECT max(a."createdAt") FROM activity a WHERE a."userId" = u.id) AS "lastActiveAt",
        (SELECT count(DISTINCT ${day('a."createdAt"')}) FROM activity a WHERE a."userId" = u.id) AS "activeDays",
        (SELECT count(*) FROM "Scan" s WHERE s."userId" = u.id AND s.status = 'ok') AS scans,
        (SELECT count(*) FROM "Card" c JOIN "Set" st ON st.id = c."setId" WHERE st."userId" = u.id) AS cards,
        (SELECT count(*) FROM "Card" c JOIN "Set" st ON st.id = c."setId"
          WHERE st."userId" = u.id AND c.known) AS known,
        (SELECT count(*) FROM "Review" r WHERE r."userId" = u.id) AS reviews,
        (SELECT count(*) FROM "QuizResult" q WHERE q."userId" = u.id) AS quizzes,
        (SELECT coalesce(sum("costUsd"), 0) FROM "AiUsage" x WHERE x."userId" = u.id) AS "costUsd",
        (SELECT e.props FROM "Event" e WHERE e."userId" = u.id AND e.name = 'app_open'
          ORDER BY e."createdAt" DESC LIMIT 1) AS device
      FROM "User" u
      WHERE ${like}::text IS NULL OR u."firstName" ILIKE ${like} OR u."lastName" ILIKE ${like}
        OR u.phone LIKE ${like} OR u."inviteCode" ILIKE ${like}
      ORDER BY u."createdAt" DESC LIMIT 500`
    return rows.map((u) => this.userRow(u))
  }

  private userRow(u: Row) {
    const device = (u.device ?? {}) as Record<string, unknown>
    return {
      id: String(u.id),
      firstName: String(u.firstName),
      lastName: String(u.lastName),
      phone: String(u.phone),
      inviteCode: (u.inviteCode as string | null) ?? null,
      isAdmin: Boolean(u.isAdmin),
      createdAt: u.createdAt as Date,
      lastActiveAt: (u.lastActiveAt as Date | null) ?? null,
      activeDays: num(u.activeDays),
      scans: num(u.scans),
      cards: num(u.cards),
      known: num(u.known),
      reviews: num(u.reviews),
      quizzes: num(u.quizzes),
      costUsd: num(u.costUsd),
      os: (device.os as string | undefined) ?? null,
      browser: (device.browser as string | undefined) ?? null,
      standalone: device.standalone === true,
    }
  }

  async user(id: string) {
    const [row] = (await this.users()).filter((u) => u.id === id)
    if (!row) return null
    const since = shift(localDate(Date.now()), -59)

    const activity = await this.prisma.$queryRaw<Row[]>`
      WITH d AS (SELECT generate_series(${since}::date, ${localDate(Date.now())}::date, interval '1 day')::date AS day)
      SELECT d.day::text AS day,
        (SELECT count(*) FROM "Event" e WHERE e."userId" = ${id} AND ${day('e."createdAt"')} = d.day) AS events,
        (SELECT count(*) FROM "Review" r WHERE r."userId" = ${id} AND ${day('r."createdAt"')} = d.day) AS reviews,
        (SELECT count(*) FROM "Scan" s WHERE s."userId" = ${id} AND ${day('s."createdAt"')} = d.day) AS scans,
        (SELECT count(*) FROM "QuizResult" q WHERE q."userId" = ${id} AND ${day('q."createdAt"')} = d.day) AS quizzes
      FROM d ORDER BY d.day`

    // Лента: события (без переходов по экранам), сканы, тесты и повторения — по дням
    const timeline = await this.prisma.$queryRaw<Row[]>`
      SELECT * FROM (
        SELECT e."createdAt" AS at, e.name AS type, e.props AS details FROM "Event" e
          WHERE e."userId" = ${id} AND e.name <> 'page_view'
        UNION ALL
        SELECT s."createdAt", 'scan', jsonb_build_object('status', s.status, 'cards', s."cardsCount",
          'error', s."errorCode", 'seconds', round(s."durationMs" / 1000.0)) FROM "Scan" s WHERE s."userId" = ${id}
        UNION ALL
        SELECT q."createdAt", 'quiz', jsonb_build_object('mode', q.mode, 'score', q.score, 'total', q.total)
          FROM "QuizResult" q WHERE q."userId" = ${id}
        UNION ALL
        SELECT max(r."createdAt"), 'learn', jsonb_build_object('cards', count(*),
          'known', count(*) FILTER (WHERE r.known))
          FROM "Review" r WHERE r."userId" = ${id} GROUP BY ${day('r."createdAt"')}
      ) t ORDER BY at DESC LIMIT 150`

    return {
      ...row,
      activity: activity.map((a) => ({
        day: String(a.day),
        events: num(a.events),
        reviews: num(a.reviews),
        scans: num(a.scans),
        quizzes: num(a.quizzes),
      })),
      timeline: timeline.map((t) => ({
        at: t.at as Date,
        type: String(t.type),
        details: t.details ?? null,
      })),
    }
  }
}
