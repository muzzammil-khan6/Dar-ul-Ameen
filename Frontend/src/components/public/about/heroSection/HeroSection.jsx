import { Sparkles } from 'lucide-react';
import getImage from '../../../utils/imagekit';

const HeroSection = () => {
  return (
    <section className="relative overflow-hidden border-b border-border py-16 sm:py-24 bg-ivory">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sage border border-bordertext-primary text-xs font-semibold mb-6 shadow-xs">
          <Sparkles className="w-3.5 h-3.5 text-amber" />
          <span className="tracking-wide">
            Knowledge • Peace • Trust
          </span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold text-charcoal tracking-tight max-w-3xl mx-autoleading-tight">
          About Dar-ul-Ameen
        </h1>
        <p className="mt-4 text-base sm:text-lg text-muted max-w-2xl mx-auto leading-relaxed">
          A premium Islamic learning sanctuary connecting dedicated students worldwide with certified Quran,Arabic, and academic mentors for transformative 1v1 education.
        </p>
        {/* Core Visual Banner */}
        <div className="mt-10 max-w-3xl mx-auto rounded-2xl overflow-hidden shadow-sm border border-borderbg-white">
          <img
            src={getImage("hero.png", 1200)}
            alt="Dar-ul-Ameen Sanctuary"
            width={1200}
            height={400}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.target.style.display = "none";
            }}
            className="w-full h-auto max-h-[360px] object-cover"
          />
        </div>
      </div>
    </section>
  )
}

export default HeroSection