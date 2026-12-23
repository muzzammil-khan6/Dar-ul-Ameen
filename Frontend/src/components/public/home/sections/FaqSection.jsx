import gsap from "gsap";
import { useLayoutEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";

const faqData = [
  {
    question: "Can my child start as a complete beginner?",
    answer:
      "Yes. Tell us what your child has tried so far, and we’ll discuss a suitable starting point.",
  },
  {
    question: "How are live classes different from recorded practice?",
    answer:
      "Live classes are scheduled sessions with a teacher. Recorded practice uses prepared lessons to revisit learning between classes.",
  },
  {
    question: "How involved should a parent be?",
    answer:
      "Younger children may need help getting ready and using the learning space. Discuss the right level of support with your teacher.",
  },
  {
    question: "Which languages can teachers use?",
    answer:
      "Share your preference for English or Urdu during your introduction so we can discuss a suitable teacher.",
  },
  {
    question: "Will class times be shown in my timezone?",
    answer:
      "We’ll discuss your location and available times when arranging your introductory class.",
  },
  {
    question: "What happens after I book an introductory class?",
    answer:
      "We’ll discuss your child’s starting point, learning needs and suitable availability before arranging the next step.",
  },
];

export default function FaqSection({ onOpenSupportModal }) {
  const [openFaqIndex, setOpenFaqIndex] = useState(null);
  
  const { user } = useSelector((state) => state.auth || {});
  const heroRef = useRef(null);

  
  // useLayoutEffect(() => {
  //   if (!heroRef.current || user) return;

  //   const ctx = gsap.context(() => {
  //     const items = gsap.utils.toArray(".hero-animate");
  //     if (!items.length) return;

  //     gsap.set(items, { x: -300, opacity: 0 });

  //     gsap.to(items, {
  //       x: 0,
  //       opacity: 1,
  //       duration: 0.5,
  //       stagger: 0.25,
  //       ease: "none",
  //       immediateRender: false,
  //       scrollTrigger: {
  //         trigger: heroRef.current, // Pehle element ke bajaye poora hero container
  //         start: "top 115%",
  //         end: "top 30%", // Jab poora hero section screen ke 20% tak scroll ho, sab complete hon
  //         scrub: true,
  //       },
  //     });
  //   }, heroRef);

  //   return () => ctx.revert();
  // }, [user]);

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

  const toggleFaq = (idx) => {
    setOpenFaqIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <section ref={heroRef} id="faqs" className="bg-ivory border-b border-border my-2 py-2">
      <div className="max-w-7xl mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-start">
          {/* Left Column: Heading & Illustration */}
          <div className="lg:col-span-5 space-y-6">
            <div className="hero-animate ">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-charcoal leading-tight">
              A few things you
              <br />
              might be
              <br />
              wondering.
            </h2>

            <p className="text-base sm:text-lg text-muted leading-relaxed">
              Every family starts somewhere. Here are a few helpful answers before you take the next step.
              </p>
            </div>  

            <img
              src="https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/parent-updates_GrC8e56jWu.png"
              alt="A parent supporting a child's learning"
              loading="lazy"
              className="hero-animate w-full h-56 sm:h-64 object-cover rounded-xl border border-border shadow-xs select-none"
            />

            <div>
              <button
                type="button"
                onClick={onOpenSupportModal}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline underline-offset-4 cursor-pointer"
              >
                Ask us a question &rarr;
              </button>
            </div>
          </div>

          {/* Right Column: FAQ Accordion */}
          <div className="lg:col-span-7 divide-y my-12 divide-border border-y border-border">
            {faqData.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <article
                  key={item.question}
                  className={`hero-animate transition-colors py-5 ${
                    isOpen ? "bg-sage/40 -mx-4 px-4 rounded-xl" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    className="w-full text-left flex items-center justify-between gap-4 font-semibold text-base sm:text-lg text-charcoal hover:text-primary transition-colors cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span>{item.question}</span>
                    <span
                      className={`text-xl sm:text-2xl font-bold shrink-0 transition-transform ${
                        isOpen ? "text-primary" : "text-muted"
                      }`}
                    >
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="mt-3 text-sm sm:text-base text-muted leading-relaxed">
                      {item.answer}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
