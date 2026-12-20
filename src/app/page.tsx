import { HeroSection } from '@/features/hero/HeroSection';
import { PortfolioSections } from '@/app/_components/PortfolioSections';
import { PortfolioEffects } from '@/app/_components/PortfolioEffects';
import { SectionDots } from '@/components/ui/section-dots/SectionDots';
import { HOME_SECTIONS } from '@/config/sections';

export default function HomePage() {
  return (
    <>
      <SectionDots sections={HOME_SECTIONS} showAfter="home" ariaLabel="بخش‌های صفحه" />
      <main>
        <HeroSection />
        <PortfolioSections />
      </main>
      <PortfolioEffects />
    </>
  );
}
