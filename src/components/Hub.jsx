import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useTranslation } from "react-i18next";
import {
  Gamepad2,
  Puzzle,
  Globe,
  Play,
  ArrowRight,
  Lightbulb,
  Instagram,
  ChevronDown,
  ShieldCheck,
} from "lucide-react";
import ParticleField from "./ParticleField.jsx";
import HandTrackingDiagram from "./HandTrackingDiagram.jsx";
import CustomCursor from "./CustomCursor.jsx";
import i18n, { persistLanguage } from "../i18n.js";

export default function Hub({ onSelectGame }) {
  const { t } = useTranslation();
  const containerRef = useRef(null);
  const isAr = i18n.language === "ar";

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });
  // Fade hero across the first viewport only (was ending at 20% of the entire long page)
  const heroOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.7], [1, 0.94]);

  const toggleLang = () => {
    const next = isAr ? "en" : "ar";
    persistLanguage(next);
    i18n.changeLanguage(next);
  };

  const scrollToGames = () => {
    document.getElementById("games")?.scrollIntoView({ behavior: "smooth" });
  };

  const games = [
    {
      id: "cyber",
      titleTop: isAr ? "سايبر" : "CYBER",
      titleBottom: isAr ? "كونكت" : "CONNECT",
      desc: t("cyberConnect.desc"),
      icon: <Gamepad2 className="w-10 h-10 text-neon-cyan" />,
      border: "border-neon-cyan/25 hover:border-neon-cyan",
      hoverBg: "hover:bg-neon-cyan/[0.04]",
      accent: "text-neon-cyan",
    },
    {
      id: "hockey",
      titleTop: isAr ? "هوكي" : "NEON",
      titleBottom: isAr ? "نيوني" : "HOCKEY",
      desc: t("neonHockey.desc"),
      icon: <Gamepad2 className="w-10 h-10 text-neon-pink" />,
      border: "border-neon-pink/25 hover:border-neon-pink",
      hoverBg: "hover:bg-[#ff4d94]/[0.04]",
      accent: "text-neon-pink",
    },
    {
      id: "puzzle",
      titleTop: isAr ? "لغز" : "FACE",
      titleBottom: isAr ? "الوجه" : "PUZZLE",
      desc: t("facePuzzle.desc"),
      icon: <Puzzle className="w-10 h-10 text-neon-yellow" />,
      border: "border-neon-yellow/25 hover:border-neon-yellow",
      hoverBg: "hover:bg-neon-yellow/[0.04]",
      accent: "text-neon-yellow",
    },
  ];

  return (
    <div ref={containerRef} className="hide-native-cursor relative min-h-screen text-white selection:bg-neon-cyan/30">
      <CustomCursor />
      <ParticleField />

      <header className="fixed top-0 inset-x-0 z-50 p-4 sm:p-6 flex justify-between items-center pointer-events-none">
        <div className="flex items-center gap-3 bg-[#0b0b0e] px-4 sm:px-6 py-2.5 rounded-full border border-white/10 pointer-events-auto">
          <img src="/club-logo.webp" alt="" className="h-6 w-auto rounded-sm" />
          <span className="font-tech font-bold text-xs sm:text-sm uppercase italic">{t("title")}</span>
        </div>
        <button
          type="button"
          onClick={toggleLang}
          className="pointer-events-auto flex items-center gap-2 px-4 sm:px-5 min-h-[44px] py-2.5 rounded-full border border-white/15 bg-[#0b0b0e] hover:bg-white/10 transition-colors text-xs font-bold"
        >
          <Globe className="w-4 h-4" />
          {isAr ? "English" : "Arabic / العربية"}
        </button>
      </header>

      {/* Hero */}
      <motion.section
        style={{ opacity: heroOpacity, scale: heroScale }}
        className="min-h-[100dvh] flex flex-col items-center justify-center p-6 pt-24 text-center relative overflow-hidden"
      >
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(90vw,600px)] h-[min(90vw,600px)] bg-neon-cyan/5 rounded-full blur-[120px] pointer-events-none" />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%)] bg-[length:100%_3px] opacity-10"
        />

        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: { opacity: 0 },
            visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
          }}
          className="relative z-10"
        >
          <motion.div
            variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}
            className="flex items-center justify-center gap-4 mb-6"
          >
            <span className="text-neon-cyan text-sm sm:text-base font-semibold">
              {t("tactile")}
            </span>
          </motion.div>

          <h1 className="font-tech text-5xl sm:text-7xl md:text-[6.5rem] font-black tracking-tight uppercase mb-7 leading-[0.95] flex flex-col items-center group">
            <motion.span
              variants={{ hidden: { y: 60, opacity: 0 }, visible: { y: 0, opacity: 1 } }}
              className="text-white block mb-2 relative"
            >
              {t("futureOf")}
              {/* FIX: decorative glitch clones hidden from screen readers & SEO text extraction */}
              {/* unslop-anything-ignore hover-scale */}
              <span aria-hidden="true" className="absolute inset-0 text-neon-pink opacity-0 group-hover:opacity-100 group-hover:translate-x-1 group-hover:-translate-y-1 transition-[opacity,transform] duration-75 mix-blend-screen select-none">
                {t("futureOf")}
              </span>
              <span aria-hidden="true" className="absolute inset-0 text-neon-cyan opacity-0 group-hover:opacity-100 group-hover:-translate-x-1 group-hover:translate-y-1 transition-[opacity,transform] duration-75 mix-blend-screen select-none">
                {t("futureOf")}
              </span>
            </motion.span>
            <motion.span
              variants={{ hidden: { y: 60, opacity: 0 }, visible: { y: 0, opacity: 1 } }}
              className="text-gradient-cyan block italic"
            >
              {t("interaction")}
            </motion.span>
          </h1>

          <motion.div variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }} className="max-w-3xl mx-auto">
            <p className="text-gray-300 font-medium text-sm sm:text-lg leading-relaxed mb-10">
              {t("subtitle")}
            </p>
            <button
              type="button"
              onClick={scrollToGames}
              className="group relative px-10 sm:px-14 py-4 bg-neon-cyan/10 border border-neon-cyan/60 overflow-hidden transition-colors hover:bg-neon-cyan hover:text-black active:scale-[0.98] rounded-full"
            >
                            <span className="relative z-10 flex items-center gap-3 text-neon-cyan font-bold text-sm sm:text-base group-hover:text-black transition-colors">
                <Gamepad2 className="w-5 h-5" />
                {t("enterInterface")}
              </span>
            </button>
          </motion.div>
        </motion.div>

        <button
          type="button"
          onClick={scrollToGames}
          className="mt-14 sm:mt-20 flex items-center gap-2 px-4 py-2 text-white/70 hover:text-neon-cyan transition-colors"
        >
          <span className="text-xs font-semibold">{t("initiateSequence")}</span>
          <ChevronDown className="w-4 h-4" aria-hidden="true" />
        </button>
      </motion.section>

      {/* Game selection */}
      <section id="games" className="min-h-screen py-24 sm:py-32 px-6 flex flex-col items-center relative">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-16 text-center"
        >
          <h2 className="font-tech text-3xl sm:text-4xl font-black uppercase tracking-tight mb-5 italic">
            <span className="text-gradient-cyan">{t("selectEnv")}</span>
          </h2>
          <div className="w-48 h-px bg-gradient-to-r from-transparent via-neon-cyan to-transparent mx-auto" />
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-7xl w-full">
          {games.map((g, idx) => (
            <motion.div
              key={g.id}
              initial={{ y: 60, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1, duration: 0.6 }}
            >
              <button
                type="button"
                onClick={() => onSelectGame(g.id)}
                className={`group relative flex flex-col w-full h-[440px] sm:h-[480px] text-start p-8 sm:p-10 rounded-3xl border-2 bg-[#0c0c10] transition-[border-color,background-color] duration-200 overflow-hidden ${g.border} ${g.hoverBg}`}
              >
                <div className="mb-8">{g.icon}</div>
                <h3 className={`font-tech font-black text-3xl sm:text-4xl tracking-tight uppercase italic leading-tight ${g.accent}`}>
                  {g.titleTop}
                  <br />
                  <span className="text-white">{g.titleBottom}</span>
                </h3>
                <p className="mt-4 text-gray-400 text-base leading-relaxed group-hover:text-gray-200 transition-colors">
                  {g.desc}
                </p>
                <div className="mt-auto pt-6 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-white/70 group-hover:text-neon-cyan transition-colors">
                    {t("launchMode")} <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                  </span>
                  <div className="w-12 h-12 rounded-full border border-white/15 flex items-center justify-center group-hover:bg-neon-cyan group-hover:border-neon-cyan group-hover:text-black transition-colors">
                    <Play className="w-5 h-5 fill-current" />
                  </div>
                </div>
              </button>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Tech / About */}
      <section className="py-24 px-6 bg-white/[0.02] border-y border-white/5">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row gap-14 items-center">
          <div className="flex-1 space-y-6">
            <h2 className="font-tech text-3xl sm:text-4xl font-black uppercase italic tracking-tight leading-tight">
              {t("noController")}
              <br />
              <span className="text-neon-cyan">{t("justVision")}</span>
            </h2>
            <p className="text-gray-400 text-lg leading-relaxed">{t("visionDesc")}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 pt-2">
              <div className="space-y-1">
                <p className="font-tech text-neon-cyan text-3xl font-bold">21</p>
                <p className="text-sm text-gray-400">{t("statPoints")}</p>
              </div>
              <div className="space-y-1">
                <p className="font-tech text-neon-pink text-2xl sm:text-3xl font-bold flex items-center gap-2">
                  <ShieldCheck className="w-6 h-6" /> {t("statPrivate")}
                </p>
                <p className="text-sm text-gray-400">{t("statPrivateDesc")}</p>
              </div>
              <div className="space-y-1">
                <p className="font-tech text-neon-yellow text-3xl font-bold">3</p>
                <p className="text-sm text-gray-400">{t("statGamesDesc")}</p>
              </div>
            </div>
          </div>

          <div className="flex-1 w-full rounded-3xl border border-white/10 bg-[#0c0c10] p-6 sm:p-8 flex flex-col items-center gap-6">
            <HandTrackingDiagram pinchLabel={isAr ? "قرصة (4 ↔ 8)" : "Pinch (4 ↔ 8)"} />
            <div className="w-full pt-5 border-t border-white/10 text-start">
              <p className="text-sm font-bold mb-1.5 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-neon-cyan shrink-0" aria-hidden="true" /> {t("proTip")}
              </p>
              <p className="text-sm text-gray-300 leading-relaxed">{t("proTipDesc")}</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="py-24 flex flex-col items-center px-6 text-center">
        <div className="w-px h-20 bg-gradient-to-b from-transparent via-white/20 to-transparent mb-12" />
        <p className="mb-2 text-xs text-gray-400">{t("devLabel")}</p>
        <p className="text-white text-2xl sm:text-3xl font-black tracking-tight mb-3 uppercase italic" dir="ltr">
          Rahmani Mostapha
        </p>
        <p className="text-gray-300 font-medium mb-10 text-sm">
          {t("clubLabel")}: <span className="text-neon-cyan">Media&communication</span>
        </p>
        <div className="flex flex-wrap justify-center gap-4" dir="ltr">
          <a
            href="https://instagram.com/itsmeokazaki"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 px-6 py-3 rounded-2xl border border-white/10 bg-white/5 text-white/75 hover:text-neon-cyan hover:border-neon-cyan/40 transition-colors"
          >
            <Instagram className="w-4 h-4" />
            <span className="font-bold text-sm">@itsmeokazaki</span>
          </a>
          <a
            href="https://instagram.com/qc__club"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 px-6 py-3 rounded-2xl border border-white/10 bg-white/5 text-white/75 hover:text-neon-pink hover:border-neon-pink/40 transition-colors"
          >
            <Instagram className="w-4 h-4" />
            <span className="font-bold text-sm">@qc__club</span>
          </a>
        </div>
      </footer>
    </div>
  );
}
