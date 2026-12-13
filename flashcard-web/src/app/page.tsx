import HomeHeader from '@/components/home/HomeHeader'
import StoriesRow from '@/components/home/StoriesRow'
import StatsCard from '@/components/home/StatsCard'
import StudyCard from '@/components/home/StudyCard'
import RecentSets from '@/components/home/RecentSets'
import InstallBanner from '@/components/install/InstallBanner'

export default function Home() {
  return (
    <>
      <HomeHeader />
      <StoriesRow />
      <StatsCard />
      <StudyCard />
      <InstallBanner />
      <RecentSets />
    </>
  )
}
