import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

import HeroSection from "./sections/HeroSection";
import ProgramsSection from "./sections/ProgramsSection";
import HowItWorksSection from "./sections/HowItWorksSection";
import FeaturesSection from "./sections/FeaturesSection";
import FamilyLearningSection from "./sections/FamilyLearningSection";
import TeachersSection from "./sections/TeachersSection";
import ScheduleSection from "./sections/ScheduleSection";
import VisionSection from "./sections/VisionSection";
import FaqSection from "./sections/FaqSection";
import FinalCtaSection from "./sections/FinalCtaSection";
import IntroModal from "./sections/IntroModal";

export default function Home() {
  const { user, activeRole } = useSelector((state) => state.auth || {});

  const [modalOpen, setModalOpen] = useState(false);
  const [modalData, setModalData] = useState({ type: "intro" });

  // useEffect(() => {
  //   // Saare elements jinko class "reveal" di hogi, unko animate karo
  //   const elements = gsap.utils.toArray(".reveal");

  //   elements.forEach((el) => {
  //     gsap.fromTo(
  //       el,
  //       { y: 100, opacity: 0 }, // Shuru me left + gaib
  //       {
  //         y: 0,
  //         opacity: 1,
  //         ease: "power3.out",
  //         scrollTrigger: {
  //           trigger: el,
  //           start: "top 100%", // Jab Section screen ke 90% par aaye to chalao
  //           end: "top 20%",
  //           scrub: true, // Sirf ek baar chalega, baar-baar nahi,
  //         },
  //       },
  //     );
  //   });
  // }, []);
  // ScrollTrigger.getAll().forEach((t) => t.kill());

  useEffect(() => {
    if (user) return;

    const ctx = gsap.context(() => {
      const elements = gsap.utils.toArray(".reveal");

      elements.forEach((el) => {
        gsap.fromTo(
          el,
          { y: 60, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top 95%",
              end: "top 65%",
              scrub: 0.4,
            },
          }
        );
      });
    });

    return () => ctx.revert();
  }, [user]);

  // Home page is reserved exclusively for unauthenticated visitors
  if (user) {
    const role =
      activeRole || (Array.isArray(user.role) ? user.role[0] : user.role);
    if (role === "teacher") {
      return <Navigate to="/teacher/dashboard" replace />;
    }
    if (role === "admin") {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/student/dashboard" replace />;
  }


  const handleOpenModal = (type = "intro", program = null) => {
    setModalData({ type, program });
    setModalOpen(true);
  };

  return (
    <div className="bg-ivory text-charcoal font-sans selection:bg-amber selection:text-charcoal">
      {/* 1. Hero Section */}
      <HeroSection onOpenIntroModal={() => handleOpenModal("intro")} />

      {/* 2. Programs / Courses Section (White) */}
      <div className="reveal"><ProgramsSection onExploreProgram={(prog) => handleOpenModal("program", prog)} /></div>

      {/* 3. How It Works Section (Soft Sage) */}
      <div className="reveal"><HowItWorksSection onOpenIntroModal={() => handleOpenModal("intro")} /></div>

      {/* 4. Teacher Guidance & Real-time Features (Deep Teal) */}
      <div className="reveal"><FeaturesSection /></div>

      {/* 5. Family Learning & Parent Updates (Warm Ivory) */}
      <div className="reveal"><FamilyLearningSection /></div>

      {/* 6. Qualified Tutors Section (Soft Sage) */}
      {/* <TeachersSection /> */}

      {/* 7. Schedule & Family Routine (Warm Ivory) */}
      {/* <ScheduleSection onOpenIntroModal={() => handleOpenModal("intro")} /> */}

      {/* 8. Vision & Future Learning Areas (Soft Sage) */}
      <div className="reveal"><VisionSection /></div>

      {/* 9. FAQs Section (Warm Ivory) */}
      <div className="reveal"><FaqSection onOpenSupportModal={() => handleOpenModal("support")} /></div>

      {/* 10. Final Call to Action (Soft Sage with Golden Amber CTA) */}
      <div className="reveal"><FinalCtaSection onOpenIntroModal={() => handleOpenModal("intro")} /></div>

      {/* Interactive Introductory / Program Modal */}
      <IntroModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        modalData={modalData}
      />
    </div>
  );
}
