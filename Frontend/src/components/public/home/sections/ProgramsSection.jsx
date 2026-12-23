import { useLayoutEffect, useRef } from "react";
import ProgramCard from "./programCard/ProgramCard";
import gsap from "gsap";
import { useSelector } from "react-redux";

export const defaultPrograms = [
  {
    id: "foundations",
    name: "Quran Foundations",
    level: "Beginner",
    description: "Recognise Arabic letters and build a confident beginning.",
    image: "https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/program-foundations_iidcExY0y.png",
  },
  {
    id: "reading",
    name: "Quran Reading",
    level: "Developing reader",
    description: "Connect letters and develop a more fluent reading rhythm.",
    image: "https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/program-reading_jd1N9Hu_4.png",
  },
  {
    id: "tajweed",
    name: "Tajweed Foundations",
    level: "Foundational tajweed",
    description: "Listen closely and practise clear, careful pronunciation.",
    image: "https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/program-tajweed_FmgVnU_5Jh.png",
  },
];



export default function ProgramsSection({ onExploreProgram }) {
  
  const { user } = useSelector((state) => state.auth || {});

  const heroRef = useRef(null);
  useLayoutEffect(() => {
  if (!heroRef.current || user) return;

  const mm = gsap.matchMedia();

  // Desktop / Tablet (768px aur upar)
  mm.add("(min-width: 768px)", () => {
    const items = gsap.utils.toArray(".hero-animate", heroRef.current);
    if (!items.length) return;

    gsap.set(items, { x: -120, opacity: 0 });

    gsap.to(items, {
      x: 0,
      opacity: 1,
      duration: 0.5,
      stagger: 0.2,
      ease: "none",
      immediateRender: false,
      scrollTrigger: {
        trigger: heroRef.current,
        start: "top 90%",
        end: "top 30%",
        scrub: 0.4,
      },
    });
  });

  // Mobile (768px se neeche): Har item apni scroll position par animate hoga
  mm.add("(max-width: 767px)", () => {
    const items = gsap.utils.toArray(".hero-animate", heroRef.current);

    items.forEach((item) => {
      gsap.set(item, { x: -32, opacity: 0 });

      gsap.to(item, {
        x: 0,
        opacity: 1,
        ease: "none",
        immediateRender: false,
        scrollTrigger: {
          trigger: item,
          start: "top 92%",
          end: "top 65%",
          scrub: 0.4,
        },
      });
    });
  });

  return () => mm.revert();
}, [user]);


  return (
    <section id="programs" ref={heroRef} className="w-full px-4 bg-white border-b border-border py-2 my-2">  
      {/* Section Heading */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-end mb-4">
        <div className="hero-animate lg:col-span-7">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-charcoal leading-tight">
            A strong foundation,
            <br className="hidden sm:inline" />
            at their pace.
          </h2>
        </div>
        <div className="hero-animate lg:col-span-5">
          <p className="text-base sm:text-lg text-muted leading-relaxed">
            Thoughtful starting points for your child’s Quran journey. Live guidance, with space to practise.
          </p>
        </div>
      </div>
      {/* 3 Program Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {defaultPrograms.map((prog) => (
          <ProgramCard
            key={prog.id}
            program={prog}
            onExplore={onExploreProgram}
            className={"hero-animate"}
          />
        ))}
      </div>
    </section>
  );
}
