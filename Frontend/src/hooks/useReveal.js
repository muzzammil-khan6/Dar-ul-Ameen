import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function useReveal() {
  useEffect(() => {
    // Saare elements jinko class "reveal" di hogi, unko animate karo
    const elements = gsap.utils.toArray(".reveal");

    elements.forEach((el) => {
      gsap.fromTo(
        el,
        { y: 60, opacity: 0 }, // Shuru me neeche + gaib
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: "power3.out",
          scrollTrigger: {
            trigger: el,
            start: "top 80%", // Jab Section screen ke 88% par aaye to chalao
            once: true, // Sirf ek baar chalega, baar-baar nahi
          },
        },
      );
    });

    return () => ScrollTrigger.getAll().forEach((t) => t.kill());
  }, []);
}
