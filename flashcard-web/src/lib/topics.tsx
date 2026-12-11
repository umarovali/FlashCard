import type { IconType } from 'react-icons'
import {
  PiAirplaneTilt, PiAlarm, PiAtom, PiBaby, PiBarbell, PiBasketball, PiBed, PiBicycle, PiBird, PiBoat,
  PiBookmarkSimple, PiBookOpen, PiBrain, PiBriefcase, PiBuildings, PiBus, PiButterfly, PiCake, PiCalculator,
  PiCalendar, PiCamera, PiCar, PiCarrot, PiCat, PiChalkboardTeacher, PiChatsCircle, PiCheckCircle, PiClock,
  PiCloudSun, PiCode, PiCoffee, PiCoins, PiCompass, PiCookie, PiCouch, PiCrown, PiDeviceMobile, PiDiamond,
  PiDog, PiDress, PiEgg, PiExam, PiEye, PiFilmSlate, PiFire, PiFirstAid, PiFish, PiFlag, PiFlask, PiFlower,
  PiForkKnife, PiGameController, PiGift, PiGlobeHemisphereWest, PiGraduationCap, PiHamburger, PiHandHeart,
  PiHeadphones, PiHeart, PiHeartbeat, PiHospital, PiHourglass, PiHouse, PiIceCream, PiKey, PiLaptop, PiLeaf,
  PiLightbulb, PiLightning, PiMapPin, PiMaskHappy, PiMedal, PiMoon, PiMusicNotes, PiNotebook, PiPalette,
  PiPawPrint, PiPencilSimple, PiPill, PiPizza, PiPlanet, PiPlant, PiPuzzlePiece, PiPushPin, PiQuestion,
  PiRocket, PiShapes, PiShoppingCart, PiSmiley, PiSnowflake, PiSneaker, PiSoccerBall, PiSparkle, PiStar,
  PiStorefront, PiStudent, PiSuitcase, PiSun, PiTShirt, PiTarget, PiTooth, PiTrain, PiTranslate, PiTree,
  PiTrophy, PiUsers, PiWarning,
} from 'react-icons/pi'
import type { Topic, TopicColor, TopicKey } from './types'

/**
 * Иконки для своих тем (Phosphor из react-icons — одинаково выглядят на любом устройстве).
 * В базе хранится имя без приставки Pi; порядок — как в сетке выбора.
 */
export const TOPIC_ICONS: Record<string, IconType> = {
  Star: PiStar, Sparkle: PiSparkle, Fire: PiFire, Lightning: PiLightning, Target: PiTarget, PushPin: PiPushPin,
  BookmarkSimple: PiBookmarkSimple, Flag: PiFlag, Heart: PiHeart, Diamond: PiDiamond, Crown: PiCrown, Trophy: PiTrophy,
  Medal: PiMedal, CheckCircle: PiCheckCircle, Warning: PiWarning, Question: PiQuestion, Brain: PiBrain, Lightbulb: PiLightbulb,
  PuzzlePiece: PiPuzzlePiece, Exam: PiExam, BookOpen: PiBookOpen, Notebook: PiNotebook, PencilSimple: PiPencilSimple,
  GraduationCap: PiGraduationCap, Student: PiStudent, ChalkboardTeacher: PiChalkboardTeacher, Calculator: PiCalculator,
  Translate: PiTranslate, ChatsCircle: PiChatsCircle, Atom: PiAtom, Flask: PiFlask, Code: PiCode,
  PawPrint: PiPawPrint, Cat: PiCat, Dog: PiDog, Bird: PiBird, Fish: PiFish, Butterfly: PiButterfly,
  Flower: PiFlower, Leaf: PiLeaf, Tree: PiTree, Plant: PiPlant, CloudSun: PiCloudSun, Snowflake: PiSnowflake,
  Sun: PiSun, Moon: PiMoon, Planet: PiPlanet, Rocket: PiRocket, ForkKnife: PiForkKnife, Pizza: PiPizza,
  Hamburger: PiHamburger, Coffee: PiCoffee, Cake: PiCake, IceCream: PiIceCream, Cookie: PiCookie, Carrot: PiCarrot,
  Egg: PiEgg, SoccerBall: PiSoccerBall, Basketball: PiBasketball, Barbell: PiBarbell, GameController: PiGameController,
  MusicNotes: PiMusicNotes, Palette: PiPalette, Camera: PiCamera, FilmSlate: PiFilmSlate, Headphones: PiHeadphones,
  Briefcase: PiBriefcase, Laptop: PiLaptop, DeviceMobile: PiDeviceMobile, House: PiHouse, Couch: PiCouch, Bed: PiBed,
  Key: PiKey, TShirt: PiTShirt, Dress: PiDress, Sneaker: PiSneaker, Car: PiCar, Bus: PiBus, Train: PiTrain,
  AirplaneTilt: PiAirplaneTilt, Bicycle: PiBicycle, Boat: PiBoat, Suitcase: PiSuitcase, MapPin: PiMapPin,
  Compass: PiCompass, GlobeHemisphereWest: PiGlobeHemisphereWest, Buildings: PiBuildings, Hospital: PiHospital,
  ShoppingCart: PiShoppingCart, Storefront: PiStorefront, Coins: PiCoins, Gift: PiGift, HandHeart: PiHandHeart,
  Smiley: PiSmiley, MaskHappy: PiMaskHappy, Users: PiUsers, Baby: PiBaby, Heartbeat: PiHeartbeat, Pill: PiPill,
  FirstAid: PiFirstAid, Tooth: PiTooth, Eye: PiEye, Clock: PiClock, Calendar: PiCalendar, Hourglass: PiHourglass,
  Alarm: PiAlarm, Shapes: PiShapes,
}

/** Градиенты тем: светлый верх → насыщенный низ, на обеих темах оформления читается белая иконка */
export const TOPIC_GRADIENTS: Record<TopicColor, string> = {
  violet: 'linear-gradient(135deg, #8f84e8 0%, #4a3fa0 100%)',
  pink: 'linear-gradient(135deg, #f7a1c4 0%, #d6336c 100%)',
  orange: 'linear-gradient(135deg, #ffb870 0%, #f76707 100%)',
  amber: 'linear-gradient(135deg, #ffd85c 0%, #e8890c 100%)',
  green: 'linear-gradient(135deg, #7ee08f 0%, #2b8a3e 100%)',
  teal: 'linear-gradient(135deg, #6ee9c6 0%, #0b8a6b 100%)',
  blue: 'linear-gradient(135deg, #82c8ff 0%, #1864ab 100%)',
  slate: 'linear-gradient(135deg, #b4bcc6 0%, #495057 100%)',
}

/** Внешний вид готовых тем; названия — в locales (topics.<key>) */
export const BUILTIN_TOPICS: Record<TopicKey, { icon: IconType; color: TopicColor }> = {
  animals: { icon: PiPawPrint, color: 'green' },
  food: { icon: PiForkKnife, color: 'orange' },
  people: { icon: PiUsers, color: 'violet' },
  body: { icon: PiHeartbeat, color: 'pink' },
  home: { icon: PiHouse, color: 'amber' },
  school: { icon: PiGraduationCap, color: 'blue' },
  work: { icon: PiBriefcase, color: 'slate' },
  clothes: { icon: PiTShirt, color: 'pink' },
  nature: { icon: PiTree, color: 'green' },
  city: { icon: PiBuildings, color: 'teal' },
  travel: { icon: PiAirplaneTilt, color: 'blue' },
  sport: { icon: PiSoccerBall, color: 'orange' },
  feelings: { icon: PiSmiley, color: 'amber' },
  time: { icon: PiClock, color: 'violet' },
  shopping: { icon: PiShoppingCart, color: 'teal' },
  tech: { icon: PiLaptop, color: 'blue' },
  general: { icon: PiShapes, color: 'slate' },
}

/** Иконка и цвет любой темы: у готовой — из списка выше, у своей — что выбрал ученик */
export function topicLook(topic: Pick<Topic, 'key' | 'icon' | 'color'>) {
  if (topic.key && BUILTIN_TOPICS[topic.key]) return BUILTIN_TOPICS[topic.key]
  return {
    icon: (topic.icon && TOPIC_ICONS[topic.icon]) || PiStar,
    color: topic.color ?? 'violet',
  }
}

/** Название темы: у готовой — перевод, у своей — как назвал ученик */
export const topicName = (topic: Pick<Topic, 'key' | 'name'>, t: (key: string) => string) =>
  topic.key ? t(`topics.${topic.key}`) : (topic.name ?? '')

/** Квадрат с градиентом и белой иконкой — как плитки «Тест» и «Диктант» */
export function TopicIcon({
  topic,
  size = 40,
  className = '',
}: {
  topic: Pick<Topic, 'key' | 'icon' | 'color'>
  size?: number
  className?: string
}) {
  const { icon: Icon, color } = topicLook(topic)
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-xl text-white shadow-[0_4px_12px_-4px_rgba(0,0,0,0.25)] ${className}`}
      style={{ width: size, height: size, background: TOPIC_GRADIENTS[color] }}
    >
      <Icon size={Math.round(size * 0.55)} />
    </span>
  )
}
