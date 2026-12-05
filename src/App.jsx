import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import Hub from "./components/Hub.jsx";
import CyberConnect from "./games/CyberConnect.jsx";
import NeonHockey from "./games/NeonHockey.jsx";
import FacePuzzle from "./games/FacePuzzle.jsx";

export default function App() {
  const { i18n } = useTranslation();
  const [activeGame, setActiveGame] = useState(null);
  const returnToGamesRef = useRef(false);

  useEffect(() => {
    const lang = i18n.language === "ar" ? "ar" : "en";
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [i18n.language]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && activeGame) {
        returnToGamesRef.current = true;
        setActiveGame(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeGame]);

  useEffect(() => {
    if (!activeGame && returnToGamesRef.current) {
      returnToGamesRef.current = false;
      const id = window.setTimeout(() => {
        document.getElementById("games")?.scrollIntoView({ behavior: "instant", block: "start" });
      }, 400);
      return () => window.clearTimeout(id);
    }
  }, [activeGame]);

  const handleBack = () => {
    returnToGamesRef.current = true;
    setActiveGame(null);
  };

  return (
    <AnimatePresence mode="wait">
      {activeGame ? (
        <motion.div
          key={activeGame}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.35 }}
        >
          {activeGame === "cyber" && <CyberConnect onBack={handleBack} />}
          {activeGame === "hockey" && <NeonHockey onBack={handleBack} />}
          {activeGame === "puzzle" && <FacePuzzle onBack={handleBack} />}
        </motion.div>
      ) : (
        <motion.div
          key="hub"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Hub onSelectGame={setActiveGame} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
