import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const STORAGE_KEY = "qc_hub_lang";

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "ar") return saved;
  } catch {
    // ignore
  }
  return "en";
}

const resources = {
  en: {
    translation: {
      title: "Hand Tracking Games",
      subtitle: "Play in a whole new way — no controller, just your hands",
      devLabel: "Developed by",
      clubLabel: "Club",
      selectGame: "Select a Game",
      selectEnv: "Select Environment",
      backToMenu: "Back to Hub",
      backToGameMenu: "Game Menu",
      startGame: "Start Game",
      turnOnCamera: "Turn On Camera",
      retryCamera: "Retry Camera",
      useTouch: "Play with Mouse / Touch",
      touchMode: "Mouse / Touch Mode",
      loadingCamera: "Loading Camera & Vision Engine...",
      cameraActive: "Camera Active",
      cameraError: "Camera unavailable — you can still play with Mouse / Touch.",
      rules: "Rules",
      singlePlayer: "Single Player",
      singlePlayerVsAi: "Solo vs AI",
      multiPlayer: "2 Players",
      wins: "Wins",
      rematch: "Rematch",
      score: "Score",
      moves: "Moves",
      level: "Level",
      player1: "Player 1",
      player2: "Player 2",
      tactile: "Tactile Innovation",
      futureOf: "Future of",
      interaction: "Interaction",
      enterInterface: "Enter Interface",
      initiateSequence: "Initiate Sequence",
      launchMode: "Launch Mode",
      noController: "No Controller",
      justVision: "Just Vision",
      visionDesc:
        "Our games run a real-time 21-point hand tracking engine directly in your browser. Nothing is uploaded — just your webcam and your skill.",
      statPoints: "Tracking Points",
      statPrivate: "On-Device",
      statPrivateDesc: "Zero video uploads",
      statGames: "Games",
      statGamesDesc: "Gesture experiences",
      proTip: "Pro Tip",
      proTipDesc:
        "Keep your hands inside the camera frame with good lighting and a plain background for the smoothest tracking.",
      abort: "Back",
      cyberConnect: {
        name: "Cyber Connect",
        desc: "Connect the dots START ➜ 2 ➜ 3 … FINISH without crossing your own line.",
        warning: "Warning: Crossing your own line resets your path!",
        winMatch: "WINS THE MATCH!",
        winLevel: "WINS LEVEL",
        targetScore: "First to 5 rounds wins the match. Right hand = Cyan, Left hand = Pink.",
        crossReset: "Line crossed! Try again.",
      },
      neonHockey: {
        name: "Neon Hand Hockey",
        desc: "Deflect the puck with your hand and score inside the opponent's glowing goal.",
        player1: "Player 1 (Right)",
        player2: "Player 2 (Left)",
        aiPlayer: "CPU (Left)",
        targetScore: "First to 7 goals wins. Score through the center goal opening.",
        soloDesc: "Your right hand controls the cyan paddle against the CPU.",
        goal: "GOAL!",
      },
      facePuzzle: {
        name: "Your Face Puzzle",
        desc: "Frame a snapshot, then solve your own 3×3 photo puzzle by pinching pieces.",
        instruction:
          "Frame your face inside the box and capture — then pinch & drag pieces to swap them.",
        calibrateHint:
          "Position two hands around your face & pinch both to capture, or press Capture Box.",
        captureBox: "Capture Box",
        recapture: "New Snapshot",
        createBox: "FRAME YOUR FACE",
        waiting: "Waiting for opponent...",
        solved: "PUZZLE SOLVED!",
        time: "Time",
        holdToCapture: "Hold pinch to capture…",
      },
    },
  },
  ar: {
    translation: {
      title: "ألعاب بتتبع اليد",
      subtitle: "جرّب تلعب بطريقة جديدة بيديك فقط — بلا مانيت",
      devLabel: "تطوير",
      clubLabel: "النادي",
      selectGame: "اختار لعبتك",
      selectEnv: "اختار اللعبة",
      backToMenu: "رجوع للقائمة",
      backToGameMenu: "قائمة اللعبة",
      startGame: "ابدأ اللعب",
      turnOnCamera: "شعل الكاميرا",
      retryCamera: "عاود المحاولة",
      useTouch: "العب بالماوس / اللمس",
      touchMode: "نمط الماوس / اللمس",
      loadingCamera: "رانا نشعلو الكاميرا ومحرك التتبع...",
      cameraActive: "الكاميرا راهي خدامة",
      cameraError: "الكاميرا غير متاحة — تقدر تلعب بالماوس أو اللمس.",
      rules: "كيفاش تلعب",
      singlePlayer: "لاعب واحد",
      singlePlayerVsAi: "ضد الحاسوب",
      multiPlayer: "زوج لاعبين",
      wins: "ربح",
      rematch: "عاود",
      score: "النتيجة",
      moves: "الحركات",
      level: "المرحلة",
      player1: "اللاعب 1",
      player2: "اللاعب 2",
      tactile: "ابتكار تفاعلي",
      futureOf: "مستقبل",
      interaction: "التفاعل",
      enterInterface: "دخل للواجهة",
      initiateSequence: "اكتشف الألعاب",
      launchMode: "ابدأ اللعبة",
      noController: "بلا مانيت",
      justVision: "برك بالرؤية الذكية",
      visionDesc:
        "ألعابنا تستعمل محرك تتبع اليد بـ 21 نقطة مباشرة في متصفحك. ما نبعثو حتى فيديو — برك الكاميرا ومهارتك.",
      statPoints: "نقطة تتبع",
      statPrivate: "محلي 100%",
      statPrivateDesc: "بلا رفع فيديو",
      statGames: "ألعاب",
      statGamesDesc: "تجارب بالإيماءات",
      proTip: "نصيحة",
      proTipDesc:
        "خلي يدك داخل إطار الكاميرا في ضوء مليح وخلفية بسيطة باش يكون التتبع أدق وأسرع.",
      abort: "رجوع",
      cyberConnect: {
        name: "سايبر كونكت",
        desc: "وصل النقاط بالترتيب بخط واحد من غير ما يتقاطع الخط.",
        warning: "رد بالك: إذا تقاطع الخط مع روحو يرجع للبداية!",
        winMatch: "ربح المباراة!",
        winLevel: "كمّل المرحلة",
        targetScore: "أول واحد يجمع 5 مراحل يربح. اليمين = سماوي، اليسار = وردي.",
        crossReset: "الخط تقاطع! عاود من البداية.",
      },
      neonHockey: {
        name: "هوكي نيوني",
        desc: "صد القرص بيدك وسجّل في مرمى صاحبك.",
        player1: "اللاعب 1 (يمين)",
        player2: "اللاعب 2 (يسار)",
        aiPlayer: "الحاسوب (يسار)",
        targetScore: "أول واحد يسجل 7 أهداف يربح. سجّل من الفتحة المضيئة في الوسط.",
        soloDesc: "يدك اليمنى تتحكم في المضرب السماوي ضد الحاسوب.",
        goal: "هدف!",
      },
      facePuzzle: {
        name: "لغز الوجه",
        desc: "صوّر وجهك وركّب بازل 3×3 بالقرص بيديك.",
        instruction: "حط وجهك في الإطار وصوّر، ومن بعد اقرص وحرّك القطع باش تركّب الصورة.",
        calibrateHint: "حط يديك حول وجهك واقرص بزوج باش تصوّر، أو اضغط على زر التصوير.",
        captureBox: "صوّر الإطار",
        recapture: "صورة جديدة",
        createBox: "حط وجهك في الإطار",
        waiting: "نستناو في المنافس...",
        solved: "كمّلت اللغز!",
        time: "الوقت",
        holdToCapture: "اثبت على القرصة للتصوير…",
      },
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: detectInitialLang(),
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export function persistLanguage(lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export default i18n;
