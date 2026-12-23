import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";
import { useSelector } from "react-redux";

export default function FamilyLearningSection() {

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
    <section ref={heroRef} className="bg-ivory border-b border-border py-2 my-2">
      <div className="w-full mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-center">
          {/* Left Column: Copy & Feedback */}
          <div className="lg:col-span-5 space-y-6">
            <div className="hero-animate z-10">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-charcoal leading-tight">
              Stay close to
              <br />
              their learning.
            </h2>

            <p className="text-base sm:text-lg text-muted leading-relaxed">
              Know what your child is practising, where they’re growing and how you can help.
            </p>
            </div>
              
            <div className="hero-animate z-10 p-6 rounded-xl bg-sage border border-border space-y-2">
              <span className="text-xs uppercase font-bold text-primary tracking-wider block">
                Teacher feedback
              </span>
              <p className="text-base sm:text-lg font-semibold text-charcoal italic leading-relaxed">
                “Amina is recognising A and B confidently. Try C together next.”
              </p>
            </div>
          </div>

          {/* Right Column: Family Learning Photo */}
          <div className="lg:col-span-7">
            <img
              src="https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/family-learning_nAtktdqDLo.png"
              alt="Mother and child learning together"
              loading="lazy"
              className="hero-animate w-full h-[360px] object-cover rounded-2xl border border-border shadow-sm select-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
