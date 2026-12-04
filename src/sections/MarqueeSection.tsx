import { useEffect, useRef, useState } from 'react';
import { SHOWCASE_TILES } from '../data/showcaseTiles';

export function MarqueeSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [offset, setOffset] = useState(0);

  const row1 = SHOWCASE_TILES.slice(0, 11);
  const row2 = SHOWCASE_TILES.slice(11);
  const row1Tripled = [...row1, ...row1, ...row1];
  const row2Tripled = [...row2, ...row2, ...row2];

  useEffect(() => {
    const update = () => {
      if (!sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const sectionTop = rect.top + window.scrollY;
      setOffset((window.scrollY - sectionTop + window.innerHeight) * 0.3);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  return (
    <section ref={sectionRef} className="bg-[#0C0C0C] pt-24 sm:pt-32 md:pt-40 pb-10 overflow-hidden">
      <div className="flex flex-col gap-3">
        {/* Row 1: moves RIGHT */}
        <div
          className="flex gap-3"
          style={{
            transform: `translateX(${offset - 200}px)`,
            willChange: 'transform',
          }}
        >
          {row1Tripled.map((src, i) => (
            <img
              key={`r1-${i}`}
              src={src}
              alt={`3D showcase tile ${i + 1}`}
              loading="lazy"
              className="w-[420px] h-[270px] shrink-0 rounded-2xl object-cover border border-white/10"
            />
          ))}
        </div>

        {/* Row 2: moves LEFT */}
        <div
          className="flex gap-3"
          style={{
            transform: `translateX(${-(offset - 200)}px)`,
            willChange: 'transform',
          }}
        >
          {row2Tripled.map((src, i) => (
            <img
              key={`r2-${i}`}
              src={src}
              alt={`Motion showcase tile ${i + 1}`}
              loading="lazy"
              className="w-[420px] h-[270px] shrink-0 rounded-2xl object-cover border border-white/10"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
