import { useRef } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { FadeIn } from '../components/FadeIn';
import { LiveProjectButton } from '../components/LiveProjectButton';

export interface ProjectItem {
  num: string;
  name: string;
  category: string;
  summary: string;
  col1Img1: string;
  col1Img2: string;
  col2Img: string;
}

const PROJECTS: ProjectItem[] = [
  {
    num: '01',
    name: 'Vortex Studio',
    category: 'Client',
    summary: 'Real-time 3D product stage, orbital lighting rig, and interactive WebGL showcase built for a creative studio launch.',
    col1Img1: '/projects/p1-1.svg',
    col1Img2: '/projects/p1-2.svg',
    col2Img: '/projects/p1-3.svg',
  },
  {
    num: '02',
    name: 'Kinetix Identity',
    category: 'Personal',
    summary: 'Procedural geometric brand system, kinetic 3D shaders, and motion design toolkit for digital storytellers.',
    col1Img1: '/projects/p2-1.svg',
    col1Img2: '/projects/p2-2.svg',
    col2Img: '/projects/p2-3.svg',
  },
  {
    num: '03',
    name: 'Solstice Digital',
    category: 'Client',
    summary: 'Warm atmospheric rendering pipeline, volumetric hero visuals, and fluid interactive landing experience.',
    col1Img1: '/projects/p3-1.svg',
    col1Img2: '/projects/p3-2.svg',
    col2Img: '/projects/p3-3.svg',
  },
];

interface ProjectCardProps {
  project: ProjectItem;
  index: number;
  totalCards: number;
  progress: MotionValue<number>;
  range: [number, number];
  onSelectProject: (p: ProjectItem) => void;
}

function ProjectCard({
  project,
  index,
  totalCards,
  progress,
  range,
  onSelectProject,
}: ProjectCardProps) {
  const targetScale = 1 - (totalCards - 1 - index) * 0.03;
  const scale = useTransform(progress, range, [1, targetScale]);

  return (
    <div className="h-[85vh] flex items-start justify-center sticky top-24 md:top-32">
      <motion.div
        style={{
          scale,
          top: `${index * 28}px`,
          transformOrigin: 'top center',
        }}
        className="relative w-full max-w-6xl rounded-[40px] sm:rounded-[50px] md:rounded-[60px] border-2 border-[#D7E2EA] bg-[#0C0C0C] p-4 sm:p-6 md:p-8 shadow-2xl"
      >
        {/* Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5 sm:mb-7">
          <div className="flex items-baseline gap-4 sm:gap-6">
            <span
              className="font-black text-[#D7E2EA] leading-none"
              style={{ fontSize: 'clamp(2.5rem, 6vw, 5rem)' }}
            >
              {project.num}
            </span>
            <div>
              <span className="block text-xs sm:text-sm uppercase tracking-widest text-[#BBCCD7]/70 font-medium">
                {project.category}
              </span>
              <h3 className="text-xl sm:text-3xl md:text-4xl font-bold uppercase text-[#D7E2EA] tracking-tight">
                {project.name}
              </h3>
            </div>
          </div>

          <LiveProjectButton onClick={() => onSelectProject(project)} />
        </div>

        {/* Bottom Row: 40% / 60% Image Grid */}
        <div className="grid grid-cols-1 md:grid-cols-10 gap-3 sm:gap-4">
          <div className="md:col-span-4 flex flex-col gap-3 sm:gap-4">
            <img
              src={project.col1Img1}
              alt={`${project.name} render 1`}
              loading="lazy"
              className="w-full object-cover rounded-[32px] sm:rounded-[42px] md:rounded-[50px]"
              style={{ height: 'clamp(130px, 16vw, 230px)' }}
            />
            <img
              src={project.col1Img2}
              alt={`${project.name} render 2`}
              loading="lazy"
              className="w-full object-cover rounded-[32px] sm:rounded-[42px] md:rounded-[50px]"
              style={{ height: 'clamp(160px, 22vw, 340px)' }}
            />
          </div>
          <div className="md:col-span-6">
            <img
              src={project.col2Img}
              alt={`${project.name} hero render`}
              loading="lazy"
              className="w-full h-full object-cover rounded-[32px] sm:rounded-[42px] md:rounded-[50px]"
              style={{ maxHeight: 'clamp(302px, 39vw, 586px)' }}
            />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

interface ProjectsSectionProps {
  onSelectProject: (p: ProjectItem) => void;
}

export function ProjectsSection({ onSelectProject }: ProjectsSectionProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  return (
    <section
      id="projects"
      className="relative z-10 bg-[#0C0C0C] rounded-t-[40px] sm:rounded-t-[50px] md:rounded-t-[60px] -mt-10 sm:-mt-12 md:-mt-14 px-5 sm:px-8 md:px-10 pt-20 sm:pt-28 pb-28"
    >
      <FadeIn delay={0} y={40}>
        <h2
          className="hero-heading font-black uppercase leading-none tracking-tight text-center mb-12 sm:mb-16 md:mb-20"
          style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}
        >
          Project
        </h2>
      </FadeIn>

      <div ref={containerRef} className="relative">
        {PROJECTS.map((project, index) => {
          const start = index / PROJECTS.length;
          return (
            <ProjectCard
              key={project.num}
              project={project}
              index={index}
              totalCards={PROJECTS.length}
              progress={scrollYProgress}
              range={[start, 1]}
              onSelectProject={onSelectProject}
            />
          );
        })}
      </div>
    </section>
  );
}
