import { Award, BookOpen, ShieldCheck, Sparkles } from "lucide-react";
import Card from "../../../common/Card";

const CorePillars = () => {

  const pillars = [
    {
      icon: BookOpen,
      title: "Authentic Islamic Knowledge",
      desc: "Rooted in authentic Quran and Sunnah, preserving traditional Islamic sciences with contemporary pedagogical standards.",
    },
    {
      icon: ShieldCheck,
      title: "Vetted & Certified Scholars",
      desc: "Every tutor undergoes comprehensive background verification, Tajweed audits, and pedagogical training.",
    },
    {
      icon: Award,
      title: "1v1 Personalized Mentorship",
      desc: "Tailored schedules and individual attention designed for focused Quran recitation, Arabic fluency, and academic success.",
    },
    {
      icon: Sparkles,
      title: "Trust & Transparency",
      desc: "Clear per-hour rates, secure wallet transactions, money-back guarantees, and parent-accessible monitoring.",
    },
  ];

  return (
    <section className="py-16 sm:py-20 bg-ivory border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold text-primary uppercase tracking-widest block mb-1">
            Why Choose Dar-ul-Ameen
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-charcoal">
            Built On Integrity and Scholarly Excellence
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {pillars.map((p, idx) => {
            const Icon = p.icon;
            return (
              <Card
                key={idx}
                hover
                className="p-6 bg-white border border-border rounded-xl shadow-xs flex flex-coljustify-between"
              >
                <div>
                  <div className="w-12 h-12 rounded-xl bg-primary text-white flex items-center justify-centermb-4 shadow-xs">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-bold text-charcoal text-base mb-2">
                    {p.title}
                  </h3>
                  <p className="text-xs text-muted leading-relaxed">
                    {p.desc}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  )
}

export default CorePillars