import { useState, useEffect, useRef } from "react";
import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

import HeroSection from "../../components/home/HeroSection";
import ProgramsSection from "../../components/home/ProgramsSection";
import HowItWorksSection from "../../components/home/HowItWorksSection";
import FeaturesSection from "../../components/home/FeaturesSection";
import FamilyLearningSection from "../../components/home/FamilyLearningSection";
import TeachersSection from "../../components/home/TeachersSection";
import ScheduleSection from "../../components/home/ScheduleSection";
import VisionSection from "../../components/home/VisionSection";
import FaqSection from "../../components/home/FaqSection";
import FinalCtaSection from "../../components/home/FinalCtaSection";
import IntroModal from "../../components/home/IntroModal";

export default function Home() {
  const { user, activeRole } = useSelector((state) => state.auth || {});

  const [modalOpen, setModalOpen] = useState(false);
  const [modalData, setModalData] = useState({ type: "intro" });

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

   const heroRef = useRef(null);
  useEffect(() => {
    if (!heroRef.current || user) return;
    const ctx = gsap.context(() => {
      gsap.from(".hero-animate", {
        y: 40,
        opacity: 0,
        duration: 0.8,
        stagger: 0.15, // Ek ke baad ek aayenge
        ease: "power3.out",
        delay: 0.2,
      });
    }, heroRef);
    return () => ctx.revert();
  }, [user]);

    useEffect(() => {
    // Saare elements jinko class "reveal" di hogi, unko animate karo
    const elements = gsap.utils.toArray(".reveal");

    elements.forEach((el) => {
      gsap.fromTo(
        el,
        { x: -600, opacity: 0 }, // Shuru me neeche + gaib
        {
          x: 0,
          opacity: 1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: el,
            start: "top 90%", // Jab Section screen ke 90% par aaye to chalao
            end: "top 40%",
            scrub: true, // Sirf ek baar chalega, baar-baar nahi,
            //onEnter: () => console.log("entered")
          },
        },
      );
    });

  }, []);

  ScrollTrigger.getAll().forEach((t) => t.kill());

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
