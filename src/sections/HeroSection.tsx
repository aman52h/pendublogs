import { Link } from 'react-router-dom';
import { FadeIn } from '../components/FadeIn';
import { ContactButton } from '../components/ContactButton';
import { Magnet } from '../components/Magnet';
import { LivingPortrait } from '../components/LivingPortrait';
import { BrandIcon } from '../components/BrandIcon';

interface HeroSectionProps {
  onContactClick: () => void;
}

export function HeroSection({ onContactClick }: HeroSectionProps) {
  return (
    <section
      className="relative h-screen flex flex-col justify-between bg-[#0C0C0C]"
      style={{ overflowX: 'clip' }}
    >
      {/* Navbar */}
      <FadeIn delay={0} y={-20} as="nav" className="relative z-20 px-6 md:px-10 pt-6 md:pt-8">
        <div className="flex items-center justify-between gap-4 w-full">
          <Link to="/" className="inline-flex items-center gap-2.5 group shrink-0">
            <BrandIcon className="w-8 h-8 md:w-9 md:h-9 group-hover:scale-105 transition-transform" />
            <span className="text-white font-bold uppercase tracking-wider text-sm md:text-lg lg:text-[1.4rem]">
              Pendublogs
            </span>
          </Link>

          <div className="flex items-center gap-4 sm:gap-7 md:gap-10">
            <a
              href="#blogs"
              className="text-[#D7E2EA] font-medium uppercase tracking-wider text-xs sm:text-sm md:text-lg lg:text-[1.25rem] hover:opacity-70 transition-opacity duration-200"
            >
              Blogs
            </a>
            <Link
              to="/blogs?tag=Gaming"
              className="hidden sm:inline text-[#D7E2EA] font-medium uppercase tracking-wider text-xs sm:text-sm md:text-lg lg:text-[1.25rem] hover:opacity-70 transition-opacity duration-200"
            >
              Gaming
            </Link>
            <Link
              to="/blogs?tag=Video%20Editing"
              className="hidden md:inline text-[#D7E2EA] font-medium uppercase tracking-wider text-xs sm:text-sm md:text-lg lg:text-[1.25rem] hover:opacity-70 transition-opacity duration-200"
            >
              Editing
            </Link>
            <Link
              to="/write"
              className="text-[#D7E2EA] font-medium uppercase tracking-wider text-xs sm:text-sm md:text-lg lg:text-[1.25rem] hover:opacity-70 transition-opacity duration-200"
            >
              Write
            </Link>
            <button
              type="button"
              onClick={onContactClick}
              className="text-[#D7E2EA] font-medium uppercase tracking-wider text-xs sm:text-sm md:text-lg lg:text-[1.25rem] hover:opacity-70 transition-opacity duration-200 cursor-pointer"
            >
              Contact
            </button>
          </div>
        </div>
      </FadeIn>

      {/* Hero Heading */}
      <div className="overflow-hidden px-4 sm:px-6 md:px-10 relative z-0 pointer-events-none">
        <FadeIn delay={0.15} y={40}>
          <h1 className="hero-heading font-black uppercase tracking-tight leading-none whitespace-nowrap w-full text-center text-[13vw] sm:text-[13.5vw] md:text-[14vw] lg:text-[14.5vw] mt-6 sm:mt-4 md:-mt-3 select-none">
            Pendublogs
          </h1>
        </FadeIn>
      </div>

      {/* Interactive Living Portrait */}
      <LivingPortrait />

      {/* Bottom Bar */}
      <div className="relative z-20 flex justify-between items-end px-6 md:px-10 pb-7 sm:pb-8 md:pb-10 mt-auto">
        <FadeIn delay={0.35} y={20}>
          <p
            className="px-3.5 py-2 rounded-2xl bg-[#14141A]/85 border border-pink-500/35 text-[#FDE68A] font-medium uppercase tracking-wide leading-snug max-w-[190px] sm:max-w-[250px] md:max-w-[290px] backdrop-blur-sm"
            style={{ fontSize: 'clamp(0.75rem, 1.3vw, 1.35rem)' }}
          >
            a 3d creator driven by crafting striking and unforgettable projects
          </p>
        </FadeIn>

        <FadeIn delay={0.5} y={20}>
          <Magnet padding={50} strength={3.5}>
            <ContactButton onClick={onContactClick} />
          </Magnet>
        </FadeIn>
      </div>
    </section>
  );
}
