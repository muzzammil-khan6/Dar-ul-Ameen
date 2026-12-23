import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";
import { useSelector } from "react-redux";

const visionAreas = [
  {
    id: "early-years",
    title: "Early Years",
    description: "Curiosity, confidence and hands-on discovery.",
    image: "https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/early-years_4UBGZVMozj.png",
  },
  {
    id: "school-learning",
    title: "School Learning",
    description: "A wider world of books, questions and ideas.",
    image: "https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/school-learning_MnQGUO2Whz.png",
  },
  {
    id: "technology",
    title: "Technology & Innovation",
    description: "Computing, coding and thoughtful making.",
    image: "https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/technology_8tv7PPBy2.png",
  },
];

export default function VisionSection() {
  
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
    <section ref={heroRef} id="vision" className="bg-sage border-b border-border my-2 py-2">
      <div className="w-full mx-auto px-4">
        <div className="hero-animate flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-charcoal leading-tight">
              A beginning with room to grow.
            </h2>
            <p className="text-base sm:text-lg text-muted mt-3 max-w-xl">
              Starting with Quran learning, with a broader world of education ahead.
            </p>
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            Future learning areas
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {visionAreas.map((area) => (
            <article
              key={area.id}
              className="bg-white border border-border rounded-xl p-5 shadow-xs flex flex-col space-y-4"
            >
              <img
                src={area.image}
                alt={`${area.title} learning activity`}
                loading="lazy"
                className="hero-animate h-56 sm:h-64 w-full object-cover rounded-lg select-none"
              />
              <div className="hero-animate space-y-1.5">
                <h3 className="text-xl font-bold text-primary">
                  {area.title}
                </h3>
                <p className="text-sm text-muted leading-relaxed">
                  {area.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
