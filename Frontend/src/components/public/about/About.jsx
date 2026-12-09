// Job: About page for Dar-ul-Ameen using the official theme
import { memo } from "react";
import HeroSection from "./heroSection/HeroSection";
import MissionAndPhilosophy from "./missionAndPhilosopy/MissionAndPhilosophy";
import CorePillars from "./corePillars/CorePillars";
import CallToAction from "./callToAction/CallToAction";
function About() {
  
  return (
    <div className="bg-ivory text-charcoal min-h-screen">
      {/* 1. Header / Hero Section (Ivory) */}
      <HeroSection/>

      {/* 2. Mission & Philosophy (Sage) */}
      <MissionAndPhilosophy/>

      {/* 3. Core Pillars (Ivory) */}
      <CorePillars/>

      {/* 4. Call to Action (Deep Teal / Primary) */}
      <CallToAction/>
    </div>
  );
}

export default memo(About);
