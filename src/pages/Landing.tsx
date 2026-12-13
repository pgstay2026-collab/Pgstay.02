import Atmosphere from "../components/Atmosphere";
import FeaturedHostels from "../components/FeaturedHostels";
import Footer from "../components/Footer";
import ForOwners from "../components/ForOwners";
import HowItWorks from "../components/HowItWorks";
import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import WhyPGStay from "../components/WhyPGStay";

interface LandingProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export default function Landing({ isDark, onToggleTheme }: LandingProps) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[var(--surface)] text-[var(--ink)]">
      <div className="relative">
        <Atmosphere className="hidden lg:block" />
        <Navbar isDark={isDark} onToggleTheme={onToggleTheme} />
        <main className="relative z-10">
          <Hero />
        </main>
      </div>

      <FeaturedHostels />
      <HowItWorks />
      <WhyPGStay />
      <ForOwners />
      <Footer />
    </div>
  );
}
