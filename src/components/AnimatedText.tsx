import { useRef } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';

interface AnimatedCharProps {
  char: string;
  progress: MotionValue<number>;
  range: [number, number];
}

function AnimatedChar({ char, progress, range }: AnimatedCharProps) {
  const opacity = useTransform(progress, range, [0.2, 1]);
  return (
    <span className="relative inline-block">
      <span className="opacity-0 select-none" aria-hidden="true">
        {char === ' ' ? '\u00A0' : char}
      </span>
      <motion.span style={{ opacity }} className="absolute inset-0">
        {char === ' ' ? '\u00A0' : char}
      </motion.span>
    </span>
  );
}

interface AnimatedTextProps {
  text: string;
  className?: string;
  style?: React.CSSProperties;
}

export function AnimatedText({ text, className = '', style }: AnimatedTextProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.8', 'end 0.2'],
  });

  const words = text.split(' ');
  const totalChars = text.length;
  let charIndex = 0;

  return (
    <p ref={ref} className={className} style={style}>
      {words.map((word, wIdx) => {
        const letters = word.split('');
        const wordEl = (
          <span key={wIdx} className="inline-block whitespace-nowrap">
            {letters.map((char, cIdx) => {
              const start = charIndex / totalChars;
              const end = Math.min(1, (charIndex + 1) / totalChars);
              charIndex++;
              return (
                <AnimatedChar
                  key={`${wIdx}-${cIdx}`}
                  char={char}
                  progress={scrollYProgress}
                  range={[start, end]}
                />
              );
            })}
          </span>
        );
        const spaceStart = charIndex / totalChars;
        const spaceEnd = Math.min(1, (charIndex + 1) / totalChars);
        if (wIdx < words.length - 1) charIndex++;
        return (
          <span key={wIdx}>
            {wordEl}
            {wIdx < words.length - 1 && (
              <AnimatedChar char=" " progress={scrollYProgress} range={[spaceStart, spaceEnd]} />
            )}
          </span>
        );
      })}
    </p>
  );
}
