// Non-ending day-wise Marathi question generator (Maharashtra Board primary level)
// Deterministic per (classId, dayNumber) so all students in a class get the exact same quiz for a given day.

export type DailyMarathiQuestion = {
  id: string;
  category: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};

const MARATHI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

export function toMarathiNum(n: number): string {
  return String(n).replace(/\d/g, (d) => MARATHI_DIGITS[Number(d)] ?? d);
}

// Seeded PRNG (Mulberry32)
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const SYNONYMS: ReadonlyArray<[string, string]> = [
  ["पाणी", "जल"],
  ["सूर्य", "रवी"],
  ["झाड", "वृक्ष"],
  ["घर", "सदन"],
  ["आकाश", "नभ"],
  ["वारा", "पवन"],
  ["फूल", "पुष्प"],
  ["आई", "माता"],
  ["वडील", "पिता"],
  ["नदी", "सरिता"],
  ["चंद्र", "शशी"],
  ["डोंगर", "पर्वत"],
  ["जमीन", "धरती"],
  ["मित्र", "सखा"],
  ["अग्नी", "विस्तव"],
  ["रात्र", "निशा"],
  ["समुद्र", "सागर"],
  ["पाऊस", "पर्जन्य"],
  ["जंगल", "अरण्य"],
  ["डोळे", "नेत्र"],
  ["हात", "हस्त"],
  ["राजा", "नृप"],
  ["शाळा", "विद्यालय"],
  ["पुस्तक", "ग्रंथ"],
];

const ANTONYMS: ReadonlyArray<[string, string]> = [
  ["दिवस", "रात्र"],
  ["मोठा", "छोटा"],
  ["गरम", "थंड"],
  ["सकाळ", "संध्याकाळ"],
  ["आनंद", "दुःख"],
  ["सत्य", "असत्य"],
  ["नवीन", "जुने"],
  ["जड", "हलके"],
  ["उंच", "ठेंगू"],
  ["पुढे", "मागे"],
  ["आत", "बाहेर"],
  ["कमी", "जास्त"],
  ["लांब", "जवळ"],
  ["गोड", "कडू"],
  ["स्वच्छ", "अस्वच्छ"],
  ["खरे", "खोटे"],
  ["मित्र", "शत्रू"],
  ["प्रकाश", "अंधार"],
  ["शूर", "भित्रा"],
  ["सोपे", "अवघड"],
  ["कठीण", "मऊ"],
  ["वर", "खाली"],
  ["पूर्ण", "अपूर्ण"],
  ["हसणे", "रडणे"],
];

const SINGULAR_PLURAL: ReadonlyArray<[string, string]> = [
  ["फूल", "फुले"],
  ["झाड", "झाडे"],
  ["पुस्तक", "पुस्तके"],
  ["घर", "घरे"],
  ["पान", "पाने"],
  ["फळ", "फळे"],
  ["मुलगा", "मुलगे"],
  ["मुलगी", "मुली"],
  ["नदी", "नद्या"],
  ["वही", "वह्या"],
  ["गाय", "गायी"],
  ["शाळा", "शाळा"],
  ["घोडा", "घोडे"],
  ["आंबा", "आंबे"],
  ["केळे", "केळी"],
  ["पक्षी", "पक्षी"],
  ["खोली", "खोल्या"],
  ["दप्तर", "दप्तरे"],
];

const GK_QUESTIONS: ReadonlyArray<{
  q: string;
  options: [string, string, string, string];
  ans: number;
  exp: string;
}> = [
  {
    q: "छत्रपती शिवाजी महाराजांचा जन्म कोणत्या किल्ल्यावर झाला?",
    options: ["शिवनेरी", "रायगड", "तोरणा", "सिंहगड"],
    ans: 0,
    exp: "शिवरायांचा जन्म इ.स. १६३० मध्ये शिवनेरी किल्ल्यावर झाला.",
  },
  {
    q: "छत्रपती शिवाजी महाराजांचा राज्याभिषेक कोठे झाला?",
    options: ["पन्हाळा", "रायगड", "प्रतापगड", "सिंधुदुर्ग"],
    ans: 1,
    exp: "इ.स. १६७४ मध्ये रायगड किल्ल्यावर राज्याभिषेक झाला.",
  },
  {
    q: "सूर्य कोणत्या दिशेला उगवतो?",
    options: ["पश्चिम", "उत्तर", "पूर्व", "दक्षिण"],
    ans: 2,
    exp: "सूर्य पूर्वेला उगवतो आणि पश्चिमेला मावळतो.",
  },
  {
    q: "सूर्याच्या सर्वात जवळचा ग्रह कोणता?",
    options: ["पृथ्वी", "बुध", "मंगळ", "शनी"],
    ans: 1,
    exp: "बुध (Mercury) हा सूर्याच्या सर्वात जवळचा ग्रह आहे.",
  },
  {
    q: "एका आठवड्यात किती दिवस असतात?",
    options: ["५", "६", "७", "८"],
    ans: 2,
    exp: "एका आठवड्यात ७ दिवस (सोमवार ते रविवार) असतात.",
  },
  {
    q: "एका वर्षात किती महिने असतात?",
    options: ["१०", "११", "१२", "१४"],
    ans: 2,
    exp: "एका वर्षात १२ महिने असतात.",
  },
  {
    q: "त्रिकोणाला किती बाजू असतात?",
    options: ["२", "३", "४", "५"],
    ans: 1,
    exp: "त्रिकोणाला ३ बाजू आणि ३ कोपरे असतात.",
  },
  {
    q: "महाराष्ट्राची राजधानी कोणती?",
    options: ["पुणे", "नागपूर", "मुंबई", "नाशिक"],
    ans: 2,
    exp: "मुंबई ही महाराष्ट्राची राजधानी आहे.",
  },
  {
    q: "आपला राष्ट्रीय पक्षी कोणता?",
    options: ["कावळा", "मोर", "पोपट", "गरुड"],
    ans: 1,
    exp: "मोर हा भारताचा राष्ट्रीय पक्षी आहे.",
  },
  {
    q: "आपला राष्ट्रीय प्राणी कोणता?",
    options: ["सिंह", "वाघ", "हत्ती", "हरिण"],
    ans: 1,
    exp: "वाघ हा भारताचा राष्ट्रीय प्राणी आहे.",
  },
  {
    q: "१ मीटर म्हणजे किती सेंटीमीटर?",
    options: ["१०", "५०", "१००", "१०००"],
    ans: 2,
    exp: "१ मीटर बरोबर १०० सेंटीमीटर असतात.",
  },
  {
    q: "काटकोनाचे माप किती अंश असते?",
    options: ["४५°", "६०°", "९०°", "१८०°"],
    ans: 2,
    exp: "९०° मापाच्या कोनाला काटकोन म्हणतात.",
  },
  {
    q: "भारताचा स्वातंत्र्यदिन कधी असतो?",
    options: ["२६ जानेवारी", "१५ ऑगस्ट", "२ ऑक्टोबर", "१ मे"],
    ans: 1,
    exp: "१५ ऑगस्ट हा आपला स्वातंत्र्यदिन आहे.",
  },
  {
    q: "महाराष्ट्र दिन कधी साजरा केला जातो?",
    options: ["१ मे", "१५ ऑगस्ट", "१४ नोव्हेंबर", "५ सप्टेंबर"],
    ans: 0,
    exp: "१ मे हा महाराष्ट्र दिन म्हणून साजरा केला जातो.",
  },
  {
    q: "मराठीतील स्वर कोणता आहे?",
    options: ["क", "म", "आ", "र"],
    ans: 2,
    exp: "'आ' हा मराठीतील स्वर आहे.",
  },
];

function makeOptionSet(correct: string, pool: string[], rng: () => number): {
  options: string[];
  answerIndex: number;
} {
  const distractors = shuffle(
    pool.filter((x) => x !== correct),
    rng
  ).slice(0, 3);
  const options = shuffle([correct, ...distractors], rng);
  return { options, answerIndex: options.indexOf(correct) };
}

function makeSynonymQuestion(idx: number, rng: () => number, dayNumber: number): DailyMarathiQuestion {
  const [word, answer] = SYNONYMS[idx % SYNONYMS.length]!;
  const pool = SYNONYMS.map((p) => p[1]);
  const { options, answerIndex } = makeOptionSet(answer, pool, rng);
  return {
    id: `d${dayNumber}-syn-${idx}`,
    category: "समानार्थी शब्द",
    question: `'${word}' या शब्दाचा समानार्थी शब्द कोणता?`,
    options,
    answerIndex,
    explanation: `'${word}' या शब्दाचा समानार्थी शब्द '${answer}' आहे.`,
  };
}

function makeAntonymQuestion(idx: number, rng: () => number, dayNumber: number): DailyMarathiQuestion {
  const [word, answer] = ANTONYMS[idx % ANTONYMS.length]!;
  const pool = ANTONYMS.map((p) => p[1]);
  const { options, answerIndex } = makeOptionSet(answer, pool, rng);
  return {
    id: `d${dayNumber}-ant-${idx}`,
    category: "विरुद्धार्थी शब्द",
    question: `'${word}' या शब्दाचा विरुद्धार्थी शब्द कोणता?`,
    options,
    answerIndex,
    explanation: `'${word}' या शब्दाचा विरुद्धार्थी शब्द '${answer}' आहे.`,
  };
}

function makePluralQuestion(idx: number, rng: () => number, dayNumber: number): DailyMarathiQuestion {
  const [sing, plur] = SINGULAR_PLURAL[idx % SINGULAR_PLURAL.length]!;
  const pool = SINGULAR_PLURAL.map((p) => p[1]);
  const { options, answerIndex } = makeOptionSet(plur, pool, rng);
  return {
    id: `d${dayNumber}-pl-${idx}`,
    category: "एकवचन – अनेकवचन",
    question: `'${sing}' चे अनेकवचन काय होते?`,
    options,
    answerIndex,
    explanation: `'${sing}' चे अनेकवचन '${plur}' होते.`,
  };
}

function makeGkQuestion(idx: number, dayNumber: number): DailyMarathiQuestion {
  const item = GK_QUESTIONS[idx % GK_QUESTIONS.length]!;
  return {
    id: `d${dayNumber}-gk-${idx}`,
    category: "सामान्य ज्ञान",
    question: item.q,
    options: [...item.options],
    answerIndex: item.ans,
    explanation: item.exp,
  };
}

function makeMathQuestion(
  rng: () => number,
  dayNumber: number,
  gradeLevel: number,
  seq: number
): DailyMarathiQuestion {
  const opPick = seq % 3;
  const maxBase = gradeLevel <= 1 ? 9 : gradeLevel === 2 ? 25 : gradeLevel === 3 ? 60 : 120;

  let a = 1;
  let b = 1;
  let ans = 2;
  let question = "";
  let explanation = "";

  if (opPick === 0) {
    a = Math.floor(rng() * maxBase) + 2;
    b = Math.floor(rng() * maxBase) + 2;
    ans = a + b;
    question = `${toMarathiNum(a)} + ${toMarathiNum(b)} = किती?`;
    explanation = `${toMarathiNum(a)} अधिक ${toMarathiNum(b)} बरोबर ${toMarathiNum(ans)} होतात.`;
  } else if (opPick === 1) {
    a = Math.floor(rng() * maxBase) + 10;
    b = Math.floor(rng() * (a - 1)) + 1;
    ans = a - b;
    question = `${toMarathiNum(a)} − ${toMarathiNum(b)} = किती?`;
    explanation = `${toMarathiNum(a)} मधून ${toMarathiNum(b)} वजा केले तर ${toMarathiNum(ans)} उरतात.`;
  } else {
    const tMax = gradeLevel <= 1 ? 5 : gradeLevel === 2 ? 7 : 12;
    a = Math.floor(rng() * (tMax - 1)) + 2;
    b = Math.floor(rng() * 9) + 2;
    ans = a * b;
    question = `${toMarathiNum(a)} × ${toMarathiNum(b)} = किती?`;
    explanation = `${toMarathiNum(a)} गुणिले ${toMarathiNum(b)} बरोबर ${toMarathiNum(ans)}.`;
  }

  const wrongSet = new Set<number>();
  while (wrongSet.size < 3) {
    const offset = Math.floor(rng() * 9) - 4;
    const candidate = ans + (offset === 0 ? 5 : offset);
    if (candidate >= 0 && candidate !== ans) wrongSet.add(candidate);
  }

  const rawOptions = shuffle([ans, ...Array.from(wrongSet)], rng);
  return {
    id: `d${dayNumber}-math-${seq}`,
    category: "गणित",
    question,
    options: rawOptions.map(toMarathiNum),
    answerIndex: rawOptions.indexOf(ans),
    explanation,
  };
}

/**
 * Generates `count` deterministic, never-ending Marathi quiz questions for any dayNumber (1, 2, 3, ... ∞).
 */
export function generateDailyMarathiQuestions(
  dayNumber: number,
  classId: number,
  count = 5,
  gradeLevel = 3
): DailyMarathiQuestion[] {
  const safeDay = Math.max(1, Math.floor(dayNumber));
  const rng = createRng(safeDay * 7919 + classId * 100003);

  const synIdx = (safeDay * 3 + classId) % SYNONYMS.length;
  const antIdx = (safeDay * 5 + classId) % ANTONYMS.length;
  const plIdx = (safeDay * 2 + classId) % SINGULAR_PLURAL.length;
  const gkIdx = (safeDay + classId * 2) % GK_QUESTIONS.length;

  const questions: DailyMarathiQuestion[] = [
    makeSynonymQuestion(synIdx, rng, safeDay),
    makeAntonymQuestion(antIdx, rng, safeDay),
    makeMathQuestion(rng, safeDay, gradeLevel, 0),
    makePluralQuestion(plIdx, rng, safeDay),
    makeGkQuestion(gkIdx, safeDay),
  ];

  // If teacher/page asks for more than 5 questions, keep generating infinitely
  for (let i = 5; i < count; i++) {
    questions.push(makeMathQuestion(rng, safeDay, gradeLevel, i));
  }

  return questions.slice(0, count);
}
