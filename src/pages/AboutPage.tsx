import { useApp } from '../context/AppContext';
import { AboutHero } from '../components/about/AboutHero';
import { Timeline } from '../components/about/Timeline';
import { Growth } from '../components/about/Growth';
import { Making } from '../components/about/Making';
import { FittingTeam } from '../components/about/FittingTeam';
import { WallRules } from '../components/about/WallRules';
import { CareLabels } from '../components/about/CareLabels';
import { NextStretch } from '../components/about/NextStretch';
import '../components/about/about.css';

/** The FitMate story, told along one tape measure. The words and figures are in server/data/brandStory.mjs. */
export function AboutPage() {
  const { lang, products } = useApp();
  const vi = lang === 'vi';

  return (
    <div className="about-page -mb-20 bg-white text-[#141722]">
      <AboutHero vi={vi} />
      <Timeline vi={vi} products={products} />
      <Growth vi={vi} />
      <Making vi={vi} products={products} />
      <FittingTeam vi={vi} products={products} />
      <WallRules vi={vi} />
      <CareLabels vi={vi} />
      <NextStretch vi={vi} />
    </div>
  );
}
