import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";
import { useSelector } from "react-redux";

export default function FeaturesSection() {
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
    <section ref={heroRef} className="w-full px-4 bg-primary text-white border-b border-primaryDark py-2 my-2 select-none">
      <div>
        <h2 className="hero-animate text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight mb-6">
          A teacher to guide.
          <br />
          Space to make it your own.
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Large Feature Card */}
          <article className="hero-animate z-10 h-[370px] bg-white rounded-xl border border-border overflow-hidden text-charcoal flex flex-col justify-between shadow-sm">
            <img
              src="https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/teacher-online_9r70GYgeSl.png"
              alt="Teacher supporting a child's online lesson"
              loading="lazy"
              className="h-64 w-full object-cover"
            />
            <div className="p-2 space-y-3">
              <h3 className="text-xl sm:text-2xl font-bold text-charcoal">
                Together, in real time.
              </h3>
              <p className="text-sm sm:text-base text-muted leading-relaxed">
                Patient, personal guidance helps your child ask questions and grow in confidence.
              </p>
            </div>
          </article>

          {/* Small Feature Cards Stack */}
          <div className="hero-animate flex flex-col gap-4 justify-between">
            <article className="hero-animate bg-white rounded-xl border border-border overflow-hidden text-charcoal p-4 flex flex-col sm:flex-row items-center gap-4 shadow-sm">
              <img
                src="https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/practice_k0gTDX6c2.png"
                alt="Child practicing Quran lesson"
                loading="lazy"
                className="w-full sm:w-44 h-40 sm:h-36 object-cover rounded-lg shrink-0"
              />
              <div className="space-y-2">
                <h3 className="text-lg sm:text-xl font-bold text-charcoal">
                  Confidence, one little practice at a time.
                </h3>
                <p className="text-sm text-muted leading-relaxed">
                  Prepared lessons make revisiting a new idea feel manageable.
                </p>
              </div>
            </article>

            <article className="hero-animate bg-white rounded-xl border border-border overflow-hidden text-charcoal p-4 flex flex-col sm:flex-row items-center gap-5 shadow-sm">
              <img
                src="https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/parent-updates_GrC8e56jWu.png"
                alt="Parent reviewing student progress"
                loading="lazy"
                className="w-full sm:w-44 h-40 sm:h-36 object-cover rounded-lg shrink-0"
              />
              <div className="space-y-2">
                <h3 className="text-lg sm:text-xl font-bold text-charcoal">
                  Know their next small step.
                </h3>
                <p className="text-sm text-muted leading-relaxed">
                  Clear feedback helps you support learning without the guesswork.
                </p>
              </div>
            </article>
          </div>
        </div>

        {/* Feature footnote */}
        <p className="hero-animate mt-4 text-xs sm:text-sm text-white/75 leading-relaxed max-w-3xl">
          Recorded practice uses prepared learning materials. A child’s live-session recording is a separate, policy-dependent option—not included by default.
        </p>
      </div>
    </section>
  );
}
