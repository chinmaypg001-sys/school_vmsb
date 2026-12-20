// Maharashtra State Board (Balbharati) Study Material — Classes 1 to 5
// Bilingual: English (en) & Marathi (mr)

export type StudyQuizQuestion = {
  questionEn: string;
  questionMr: string;
  optionsEn: string[];
  optionsMr: string[];
  answerIndex: number;
  explanationEn: string;
  explanationMr: string;
};

export type StudySubject = {
  id: string;
  emoji: string;
  nameEn: string;
  nameMr: string;
  colorClass: string;
  summaryEn: string;
  summaryMr: string;
  topicsEn: string[];
  topicsMr: string[];
  keyPointsEn: string[];
  keyPointsMr: string[];
  activityEn: string;
  activityMr: string;
  quiz: StudyQuizQuestion[];
};

export type StudyGrade = {
  grade: number;
  labelEn: string;
  labelMr: string;
  taglineEn: string;
  taglineMr: string;
  subjects: StudySubject[];
};

export const EBALBHARATI_URL = "https://books.ebalbharati.in/";

export function detectGradeFromClassName(className: string): number | null {
  if (!className) return null;
  // Handle English digits and Marathi Devanagari digits १-५
  const normalized = className
    .replaceAll("१", "1")
    .replaceAll("२", "2")
    .replaceAll("३", "3")
    .replaceAll("४", "4")
    .replaceAll("५", "5");
  const match = normalized.match(/\b([1-5])(?:st|nd|rd|th)?\b/i) ?? normalized.match(/([1-5])/);
  return match?.[1] ? Number(match[1]) : null;
}

export const MAHARASHTRA_STUDY_DATA: StudyGrade[] = [
  {
    grade: 1,
    labelEn: "Class 1",
    labelMr: "इयत्ता १ ली",
    taglineEn: "Letters, sounds, counting, and joyful discovery",
    taglineMr: "अक्षरे, आवाज, मोजणी आणि आनंददायी शिक्षण",
    subjects: [
      {
        id: "c1-marathi",
        emoji: "अ",
        nameEn: "Marathi (Balbharati)",
        nameMr: "मराठी (बालभारती)",
        colorClass: "subject-writing",
        summaryEn: "Build reading confidence with vowels, consonants, picture words, and simple rhymes.",
        summaryMr: "स्वर, व्यंजने, चित्र-शब्द आणि सोप्या कवितांमधून वाचनाची आवड निर्माण करा.",
        topicsEn: [
          "Swar (Vowels): अ आ इ ई उ ऊ ए ऐ ओ औ अं अः",
          "Vyanjan (Consonants): क ते ज्ञ — ओळख व उच्चार",
          "Two & Three Letter Words (दोन व तीन अक्षरी शब्द)",
          "Rhymes & Picture Stories (बडबडगीते व चित्रकथा)",
        ],
        topicsMr: [
          "स्वर: अ आ इ ई उ ऊ ए ऐ ओ औ अं अः",
          "व्यंजने: क ते ज्ञ — ओळख, लेखन व उच्चार",
          "काना, वेलांटी व उकार ओळख आणि सोपे शब्द",
          "बडबडगीते, चित्रवाचन आणि छोट्या गोष्टी",
        ],
        keyPointsEn: [
          "Swar (Vowels): अ (अननस), आ (आंबा), इ (इमारत), ई (ईडलिंबू), उ (उखळ), ऊ (ऊस).",
          "Simple word blending: क + म + ळ = कमळ, घ + र = घर, म + न = मन.",
          "Say each letter aloud while tracing it in your notebook.",
        ],
        keyPointsMr: [
          "स्वर: अ (अननस), आ (आंबा), इ (इमारत), ई (ईडलिंबू), उ (उखळ), ऊ (ऊस).",
          "सोपे शब्द जोडून वाचा: क + म + ळ = कमळ, घ + र = घर, न + ळ = नळ.",
          "दररोज ५ मिनिटे जोरात अक्षर ओळख व वाचनाचा सराव करा.",
        ],
        activityEn: "Find 5 things at home and say their Marathi names with their starting letter.",
        activityMr: "घरातील कोणतेही ५ वस्तू शोधा आणि त्यांची नावे व पहिले अक्षर मोठ्याने सांगा.",
        quiz: [
          {
            questionEn: "Which word starts with the vowel 'आ'?",
            questionMr: "'आ' या स्वराने सुरू होणारा शब्द कोणता?",
            optionsEn: ["कमळ", "आंबा", "घर", "नळ"],
            optionsMr: ["कमळ", "आंबा", "घर", "नळ"],
            answerIndex: 1,
            explanationEn: "आंबा (Mango) starts with the vowel 'आ'.",
            explanationMr: "'आंबा' हा शब्द 'आ' या स्वराने सुरू होतो.",
          },
          {
            questionEn: "Join the letters: क + म + ळ = ?",
            questionMr: "अक्षरे जोडा: क + म + ळ = ?",
            optionsEn: ["कमळ", "कळस", "मगर", "नळ"],
            optionsMr: ["कमळ", "कळस", "मगर", "नळ"],
            answerIndex: 0,
            explanationEn: "क + म + ळ makes कमळ (Lotus).",
            explanationMr: "क + म + ळ मिळून 'कमळ' हा शब्द तयार होतो.",
          },
        ],
      },
      {
        id: "c1-english",
        emoji: "🔤",
        nameEn: "English (Balbharati)",
        nameMr: "इंग्रजी (बालभारती)",
        colorClass: "subject-reading",
        summaryEn: "Alphabet recognition, phonics sounds, action songs, and everyday speaking.",
        summaryMr: "A ते Z ओळख, ध्वनी (phonics), गाणी आणि दैनंदिन संभाषण.",
        topicsEn: [
          "Capital & Small Letters (A–Z, a–z)",
          "Vowels (a, e, i, o, u) & simple CVC words",
          "Greetings & Polite Words (Please, Thank you, Sorry)",
          "Colours, Fruits, Animals & Body Parts",
        ],
        topicsMr: [
          "मोठी व लहान अक्षरे (A–Z, a–z)",
          "स्वर (a, e, i, o, u) आणि ३ अक्षरी सोपे शब्द (cat, bat, sun)",
          "शुभेच्छा व नम्र शब्द (Please, Thank you, Sorry)",
          "रंग, फळे, प्राणी आणि शरीराचे अवयव",
        ],
        keyPointsEn: [
          "There are 26 letters in English: 5 vowels (a, e, i, o, u) and 21 consonants.",
          "Sound blending: c-a-t = cat, d-o-g = dog, p-e-n = pen, s-u-n = sun.",
          "Polite words make us kind: Good morning, Please, Thank you, Excuse me.",
        ],
        keyPointsMr: [
          "इंग्रजीत २६ अक्षरे आहेत: ५ स्वर (a, e, i, o, u) आणि २१ व्यंजने.",
          "उच्चार जोडा: c-a-t = cat (मांजर), d-o-g = dog (कुत्रा), s-u-n = sun (सूर्य).",
          "नम्र शब्द वापरा: Good morning, Please, Thank you, Sorry.",
        ],
        activityEn: "Point to 3 things around you and name them in English.",
        activityMr: "सभोवतालच्या ३ वस्तूंकडे बोट दाखवून त्यांची इंग्रजी नावे सांगा.",
        quiz: [
          {
            questionEn: "Which one is a vowel in English?",
            questionMr: "खालीलपैकी इंग्रजी स्वर (vowel) कोणता?",
            optionsEn: ["b", "e", "k", "t"],
            optionsMr: ["b", "e", "k", "t"],
            answerIndex: 1,
            explanationEn: "The 5 English vowels are a, e, i, o, u.",
            explanationMr: "इंग्रजीतील ५ स्वर a, e, i, o, u हे आहेत.",
          },
          {
            questionEn: "What do you say when someone helps you?",
            questionMr: "कोणी मदत केल्यावर तुम्ही काय म्हणाल?",
            optionsEn: ["Thank you", "Goodbye", "No", "Stop"],
            optionsMr: ["Thank you", "Goodbye", "No", "Stop"],
            answerIndex: 0,
            explanationEn: "Always say 'Thank you' when someone helps you!",
            explanationMr: "कोणी मदत केल्यावर नेहमी 'Thank you' (धन्यवाद) म्हणावे.",
          },
        ],
      },
      {
        id: "c1-math",
        emoji: "🔢",
        nameEn: "Mathematics",
        nameMr: "गणित",
        colorClass: "subject-maths",
        summaryEn: "Numbers 1–100, shapes, comparisons, and simple addition & subtraction.",
        summaryMr: "१ ते १०० अंक, आकार, तुलना आणि सोपी बेरीज व वजाबाकी.",
        topicsEn: [
          "Counting & Writing Numbers 1 to 100",
          "Big–Small, Tall–Short, More–Less, Before–After",
          "Basic Shapes: Circle, Square, Triangle, Rectangle",
          "Single-Digit Addition & Subtraction",
        ],
        topicsMr: [
          "१ ते १०० अंक ओळख, मोजणी व लेखन",
          "लहान-मोठे, उंच-ठेंगू, कमी-जास्त, आधीची व नंतरची संख्या",
          "आकार ओळख: गोल, चौरस, त्रिकोण, आयत",
          "एक अंकी बेरीज (+) आणि वजाबाकी (−)",
        ],
        keyPointsEn: [
          "Addition (+) means putting together: 4 + 3 = 7.",
          "Subtraction (−) means taking away: 6 − 2 = 4.",
          "Triangle has 3 sides; Square and Rectangle have 4 sides; Circle is round.",
        ],
        keyPointsMr: [
          "बेरीज (+) म्हणजे एकत्र मोजणे: ४ + ३ = ७.",
          "वजाबाकी (−) म्हणजे कमी करणे: ६ − २ = ४.",
          "त्रिकोणाला ३ बाजू असतात; चौरस व आयताला ४ बाजू असतात.",
        ],
        activityEn: "Count 10 pebbles or spoons and group them into 2 equal groups of 5.",
        activityMr: "१० खडे किंवा चमचे घ्या आणि त्यांचे ५-५ चे २ समान गट करा.",
        quiz: [
          {
            questionEn: "What is 5 + 4?",
            questionMr: "५ + ४ = किती?",
            optionsEn: ["8", "9", "10", "7"],
            optionsMr: ["८", "९", "१०", "७"],
            answerIndex: 1,
            explanationEn: "Counting 4 after 5 gives 6, 7, 8, 9.",
            explanationMr: "५ च्या पुढे ४ मोजले तर ६, ७, ८, ९ येतात.",
          },
          {
            questionEn: "How many sides does a triangle have?",
            questionMr: "त्रिकोणाला किती बाजू असतात?",
            optionsEn: ["2", "3", "4", "5"],
            optionsMr: ["२", "३", "४", "५"],
            answerIndex: 1,
            explanationEn: "A triangle (त्रिकोण) always has 3 sides and 3 corners.",
            explanationMr: "त्रिकोणाला नेहमी ३ बाजू आणि ३ कोपरे असतात.",
          },
        ],
      },
    ],
  },
  {
    grade: 2,
    labelEn: "Class 2",
    labelMr: "इयत्ता २ री",
    taglineEn: "Reading fluency, sentences, place value, and mental math",
    taglineMr: "अस्खलित वाचन, वाक्यरचना, स्थानिक किंमत आणि तोंडी गणित",
    subjects: [
      {
        id: "c2-marathi",
        emoji: "अ",
        nameEn: "Marathi (Balbharati)",
        nameMr: "मराठी (बालभारती)",
        colorClass: "subject-writing",
        summaryEn: "Barakhadi, jodakshar (conjunct letters), reading short stories, and neat sentences.",
        summaryMr: "बाराखडी, जोडाक्षरे, गोष्टींचे वाचन आणि स्वच्छ वाक्यलेखन.",
        topicsEn: [
          "Barakhadi & Matra Mastery (बाराखडी व मात्रा)",
          "Simple Jodakshar (जोडाक्षरे): स्वच्छ, मित्र, सूर्य",
          "Short Poems & Stories (कविता व बोधकथा)",
          "Naming Words & Action Words (नाम व कृतीदर्शक शब्द)",
        ],
        topicsMr: [
          "संपूर्ण बाराखडी व सर्व चिन्हांचा (मात्रा, अनुस्वार) सराव",
          "सोपी जोडाक्षरे: मित्र, पुस्तक, स्वच्छ, सूर्य",
          "कविता, संवाद आणि बोधकथा वाचन",
          "नाम, विरुद्धार्थी शब्द आणि वचन (एकवचन–अनेकवचन)",
        ],
        keyPointsEn: [
          "Opposites (विरुद्धार्थी): दिवस × रात्र, मोठा × छोटा, गरम × थंड.",
          "Singular–Plural (वचन): फूल–फुले, घर–घरे, झाड–झाडे.",
          "Read one short paragraph aloud every evening for fluency.",
        ],
        keyPointsMr: [
          "विरुद्धार्थी शब्द: दिवस × रात्र, मोठा × छोटा, गरम × थंड.",
          "एकवचन–अनेकवचन: फूल–फुले, झाड–झाडे, पुस्तक–पुस्तके.",
          "दररोज संध्याकाळी १ परिच्छेद मोठ्याने वाचा.",
        ],
        activityEn: "Write 5 jodakshar words from your textbook and read them aloud.",
        activityMr: "पाठ्यपुस्तकातून कोणतेही ५ जोडाक्षर शब्द वहीत लिहून मोठ्याने वाचा.",
        quiz: [
          {
            questionEn: "What is the opposite of 'दिवस' (day)?",
            questionMr: "'दिवस' चा विरुद्धार्थी शब्द कोणता?",
            optionsEn: ["सकाळ", "रात्र", "दुपार", "सूर्य"],
            optionsMr: ["सकाळ", "रात्र", "दुपार", "सूर्य"],
            answerIndex: 1,
            explanationEn: "The opposite of दिवस (day) is रात्र (night).",
            explanationMr: "'दिवस' चा विरुद्धार्थी शब्द 'रात्र' आहे.",
          },
        ],
      },
      {
        id: "c2-english",
        emoji: "📖",
        nameEn: "English (Balbharati)",
        nameMr: "इंग्रजी (बालभारती)",
        colorClass: "subject-reading",
        summaryEn: "Short sentences, reading passages, sight words, and simple conversation.",
        summaryMr: "लहान वाक्ये, उतारा वाचन, उपयुक्त शब्दसंग्रह आणि संवाद.",
        topicsEn: [
          "Rhymes, Stories & Picture Composition",
          "Sight Words (the, is, are, have, this, that)",
          "One & Many (cat–cats, book–books, box–boxes)",
          "Days of the Week & Months of the Year",
        ],
        topicsMr: [
          "कविता, गोष्टी आणि चित्र पाहून वाक्ये तयार करणे",
          "नेहमी लागणारे शब्द (the, is, are, have, this, that)",
          "एकवचन व अनेकवचन (cat–cats, box–boxes)",
          "आठवड्याचे वार आणि वर्षाचे महिने",
        ],
        keyPointsEn: [
          "Use 'is' for one (He is happy), and 'are' for many (They are playing).",
          "A sentence starts with a capital letter and ends with a full stop (.).",
          "One week has 7 days; one year has 12 months.",
        ],
        keyPointsMr: [
          "एकासाठी 'is' वापरा (She is reading), अनेकांसाठी 'are' वापरा (We are happy).",
          "वाक्याची सुरुवात Capital अक्षराने आणि शेवट पूर्णविरामाने (.) करा.",
          "एका आठवड्यात ७ दिवस आणि एका वर्षात १२ महिने असतात.",
        ],
        activityEn: "Write 3 short sentences about your family using 'is' and 'are'.",
        activityMr: "'is' आणि 'are' वापरून तुमच्या कुटुंबाबद्दल ३ छोटी इंग्रजी वाक्ये लिहा.",
        quiz: [
          {
            questionEn: "Fill in the blank: The birds ___ flying.",
            questionMr: "रिकामी जागा भरा: The birds ___ flying.",
            optionsEn: ["is", "are", "am", "was"],
            optionsMr: ["is", "are", "am", "was"],
            answerIndex: 1,
            explanationEn: "'Birds' is plural (more than one), so we use 'are'.",
            explanationMr: "'Birds' अनेकवचन आहे, म्हणून 'are' वापरतात.",
          },
        ],
      },
      {
        id: "c2-math",
        emoji: "➕",
        nameEn: "Mathematics",
        nameMr: "गणित",
        colorClass: "subject-maths",
        summaryEn: "Place value (tens & ones), 2-digit carry/borrow math, tables 2–5, coins & notes.",
        summaryMr: "दशक–एकक स्थानिक किंमत, हातच्याची बेरीज-वजाबाकी, पाढे २–५ आणि नाणी–नोटा.",
        topicsEn: [
          "Tens & Ones (दशक व एकक), Expanded Form",
          "2-Digit Addition & Subtraction with Carry/Borrow",
          "Multiplication Tables of 2, 3, 4, and 5",
          "Indian Coins, Notes, Days & Telling Time",
        ],
        topicsMr: [
          "दशक व एकक ओळख आणि विस्तारित रूप",
          "दोन अंकी हातच्याची बेरीज व उसनवारीची वजाबाकी",
          "२, ३, ४ व ५ चे पाढे (पुनरावृत्ती बेरीज)",
          "नाणी व नोटा, वार आणि घड्याळ वाचन",
        ],
        keyPointsEn: [
          "In 47: 4 is in the tens place (40) and 7 is in the ones place (7).",
          "Multiplication is repeated addition: 3 × 4 = 4 + 4 + 4 = 12.",
          "₹10 = two ₹5 coins = ten ₹1 coins.",
        ],
        keyPointsMr: [
          "४७ मध्ये ४ हा दशक (४०) आणि ७ हा एकक (७) आहे.",
          "गुणाकार म्हणजे पुन्हा-पुन्हा केलेली बेरीज: ३ × ४ = ४ + ४ + ४ = १२.",
          "₹१० म्हणजे ₹५ ची २ नाणी किंवा ₹१ ची १० नाणी.",
        ],
        activityEn: "Recite the tables of 2, 3, 4, and 5 without looking.",
        activityMr: "२, ३, ४ आणि ५ चे पाढे न पाहता मोठ्याने म्हणून दाखवा.",
        quiz: [
          {
            questionEn: "What is the place value of 6 in 63?",
            questionMr: "६३ मध्ये ६ ची स्थानिक किंमत किती?",
            optionsEn: ["6", "30", "60", "63"],
            optionsMr: ["६", "३०", "६०", "६३"],
            answerIndex: 2,
            explanationEn: "6 is in the tens place, so its value is 6 × 10 = 60.",
            explanationMr: "६ दशक स्थानी आहे, म्हणून त्याची स्थानिक किंमत ६० आहे.",
          },
          {
            questionEn: "What is 4 × 3?",
            questionMr: "४ × ३ = किती?",
            optionsEn: ["7", "10", "12", "15"],
            optionsMr: ["७", "१०", "१२", "१५"],
            answerIndex: 2,
            explanationEn: "4 × 3 = 4 + 4 + 4 = 12.",
            explanationMr: "४ × ३ = ४ + ४ + ४ = १२.",
          },
        ],
      },
    ],
  },
  {
    grade: 3,
    labelEn: "Class 3",
    labelMr: "इयत्ता ३ री",
    taglineEn: "Fractions, multiplication, our environment, and grammar",
    taglineMr: "अपूर्णांक, गुणाकार, परिसर अभ्यास आणि व्याकरण",
    subjects: [
      {
        id: "c3-marathi",
        emoji: "अ",
        nameEn: "Marathi (Sulabhbharati)",
        nameMr: "मराठी (सुलभभारती)",
        colorClass: "subject-writing",
        summaryEn: "Comprehension, grammar basics (naam, sarvanam), poems, and paragraph writing.",
        summaryMr: "उतारा आकलन, व्याकरण (नाम, सर्वनाम), कविता आणि परिच्छेद लेखन.",
        topicsEn: [
          "Stories, Dialogues & Poetry Recitation",
          "Grammar: Noun (नाम), Pronoun (सर्वनाम), Verb (क्रियापद)",
          "Synonyms & Antonyms (समानार्थी व विरुद्धार्थी शब्द)",
          "Writing 5–6 Sentences on a Topic",
        ],
        topicsMr: [
          "कविता गायन, पाठ वाचन आणि प्रश्नोत्तरे",
          "व्याकरण: नाम, सर्वनाम, विशेषण आणि क्रियापद ओळख",
          "समानार्थी शब्द, विरुद्धार्थी शब्द आणि वाक्प्रचार",
          "दिलेल्या विषयावर ५–६ ओळींचे लेखन",
        ],
        keyPointsEn: [
          "समानार्थी शब्द: पाणी–जल, सूर्य–रवी, झाड–वृक्ष, घर–सदन.",
          "नाम (Noun) names a person, place, or thing (उदा. शाळा, पुस्तक, नदी).",
          "सर्वनाम (Pronoun) replaces a noun (उदा. मी, तू, तो, ती, आपण).",
        ],
        keyPointsMr: [
          "समानार्थी शब्द: पाणी–जल, सूर्य–रवी, झाड–वृक्ष, आकाश–नभ.",
          "नाम: व्यक्ती, वस्तू किंवा ठिकाणाचे नाव (उदा. शाळा, नदी, पुस्तक).",
          "सर्वनाम: नामाऐवजी वापरला जाणारा शब्द (उदा. मी, तू, तो, ती, आपण).",
        ],
        activityEn: "Write 5 lines on 'माझी शाळा' (My School) in neat handwriting.",
        activityMr: "'माझी शाळा' या विषयावर सुंदर हस्ताक्षरात ५ ओळी लिहा.",
        quiz: [
          {
            questionEn: "Which word is a synonym (समानार्थी) for 'पाणी'?",
            questionMr: "'पाणी' या शब्दाचा समानार्थी शब्द कोणता?",
            optionsEn: ["अग्नी", "जल", "वायू", "पर्वत"],
            optionsMr: ["अग्नी", "जल", "वायू", "पर्वत"],
            answerIndex: 1,
            explanationEn: "जल, नीर, and उदक are synonyms for पाणी (water).",
            explanationMr: "जल व नीर हे 'पाणी' चे समानार्थी शब्द आहेत.",
          },
        ],
      },
      {
        id: "c3-english",
        emoji: "📖",
        nameEn: "English (Balbharati)",
        nameMr: "इंग्रजी (बालभारती)",
        colorClass: "subject-reading",
        summaryEn: "Reading comprehension, nouns, pronouns, describing words, and short letters.",
        summaryMr: "वाचन आकलन, नाम, सर्वनाम, विशेषण आणि छोटी वाक्यरचना.",
        topicsEn: [
          "Story Reading & Answering 'Wh-' Questions",
          "Nouns, Pronouns & Adjectives (Describing Words)",
          "Articles: a, an, the",
          "Punctuation (Capital letters, Full stop, Question mark)",
        ],
        topicsMr: [
          "गोष्टींचे वाचन आणि 'Wh-' प्रश्नांची उत्तरे",
          "Nouns (नाम), Pronouns (सर्वनाम), Adjectives (विशेषणे)",
          "उपपदे (Articles): a, an, the चा वापर",
          "विरामचिन्हे (Capital अक्षरे, पूर्णविराम, प्रश्नचिन्ह)",
        ],
        keyPointsEn: [
          "Use 'an' before vowel sounds (an apple, an umbrella), 'a' before consonant sounds (a book).",
          "Adjectives describe nouns: a tall tree, a sweet mango, a blue sky.",
          "Questions always end with a question mark (?).",
        ],
        keyPointsMr: [
          "स्वर ध्वनीपूर्वी 'an' (an apple, an egg) आणि व्यंजनापूर्वी 'a' (a book) वापरा.",
          "Adjective म्हणजे विशेषण: a tall tree (उंच झाड), a sweet mango (गोड आंबा).",
          "प्रश्नार्थक वाक्याच्या शेवटी नेहमी प्रश्नचिन्ह (?) द्या.",
        ],
        activityEn: "Make 3 sentences using 'a', 'an', and 'the'.",
        activityMr: "'a', 'an' आणि 'the' वापरून ३ इंग्रजी वाक्ये तयार करा.",
        quiz: [
          {
            questionEn: "Choose the correct article: I ate ___ orange.",
            questionMr: "योग्य उपपद निवडा: I ate ___ orange.",
            optionsEn: ["a", "an", "are", "two"],
            optionsMr: ["a", "an", "are", "two"],
            answerIndex: 1,
            explanationEn: "'orange' starts with a vowel sound 'o', so use 'an'.",
            explanationMr: "'orange' ची सुरुवात स्वर ध्वनीने होते, म्हणून 'an' वापरतात.",
          },
        ],
      },
      {
        id: "c3-math",
        emoji: "✖️",
        nameEn: "Mathematics",
        nameMr: "गणित",
        colorClass: "subject-maths",
        summaryEn: "3-digit numbers, multiplication, division, basic fractions, measurement & time.",
        summaryMr: "३ अंकी संख्या, गुणाकार, भागाकार, अपूर्णांक, मोजमाप आणि वेळ.",
        topicsEn: [
          "3-Digit Numbers (Hundreds, Tens, Ones)",
          "Multiplication (Tables 2 to 10) & Division",
          "Fractions: Half (1/2), Quarter (1/4), Three-Quarters (3/4)",
          "Measurement: Length (m/cm), Weight (kg/g), Capacity (l/ml)",
        ],
        topicsMr: [
          "३ अंकी संख्या (शतक, दशक, एकक) व तुलना",
          "गुणाकार (पाढे २ ते १०) आणि भागाकार",
          "अपूर्णांक: अर्धा (१/२), पाव (१/४), पाऊण (३/४)",
          "मोजमाप: लांबी (मीटर/सेमी), वजन (किग्रॅ/ग्रॅम), धारकता (लिटर/मिली)",
        ],
        keyPointsEn: [
          "1 metre = 100 centimetres; 1 kilogram = 1000 grams; 1 litre = 1000 ml.",
          "Half = 1/2, Quarter = 1/4, Three-quarters = 3/4.",
          "Division shares equally: 12 ÷ 3 = 4.",
        ],
        keyPointsMr: [
          "१ मीटर = १०० सेमी; १ किलोग्रॅम = १००० ग्रॅम; १ लिटर = १००० मिली.",
          "अर्धा = १/२, पाव = १/४, पाऊण = ३/४.",
          "भागाकार म्हणजे समान वाटणी: १२ ÷ ३ = ४.",
        ],
        activityEn: "Fold a paper into 4 equal parts and shade 1 part (1/4 — quarter).",
        activityMr: "एका कागदाचे ४ समान भाग करून त्यातील १ भाग (पाव = १/४) रंगवा.",
        quiz: [
          {
            questionEn: "How many centimetres make 1 metre?",
            questionMr: "१ मीटर म्हणजे किती सेंटीमीटर?",
            optionsEn: ["10 cm", "50 cm", "100 cm", "1000 cm"],
            optionsMr: ["१० सेमी", "५० सेमी", "१०० सेमी", "१००० सेमी"],
            answerIndex: 2,
            explanationEn: "1 metre is always equal to 100 centimetres.",
            explanationMr: "१ मीटर बरोबर १०० सेंटीमीटर असतात.",
          },
          {
            questionEn: "What is 20 ÷ 4?",
            questionMr: "२० ÷ ४ = किती?",
            optionsEn: ["4", "5", "6", "8"],
            optionsMr: ["४", "५", "६", "८"],
            answerIndex: 1,
            explanationEn: "4 × 5 = 20, so 20 divided equally by 4 is 5.",
            explanationMr: "४ × ५ = २०, म्हणून २० ÷ ४ = ५.",
          },
        ],
      },
      {
        id: "c3-evs",
        emoji: "🌿",
        nameEn: "EVS (Environmental Studies)",
        nameMr: "परिसर अभ्यास",
        colorClass: "subject-reading",
        summaryEn: "Our surroundings, directions, water, food, plants, animals, and community helpers.",
        summaryMr: "आपला परिसर, दिशा, पाणी, अन्न, वनस्पती, प्राणी आणि स्वच्छता.",
        topicsEn: [
          "Our Environment & Four Main Directions (E, W, N, S)",
          "Water: Sources, Saving Water & Clean Drinking Water",
          "Our Food, Balanced Diet & Keeping Clean",
          "Types of Plants, Animals & Community Life",
        ],
        topicsMr: [
          "आपला परिसर व मुख्य ४ दिशा (पूर्व, पश्चिम, उत्तर, दक्षिण)",
          "पाणी: पाण्याचे स्रोत, पाण्याची बचत आणि शुद्ध पाणी",
          "आपला आहार, संतुलित अन्न आणि वैयक्तिक स्वच्छता",
          "वनस्पतींचे प्रकार, प्राण्यांचे जग आणि आपले गाव",
        ],
        keyPointsEn: [
          "The Sun rises in the East and sets in the West.",
          "If you face East, North is to your left and South is to your right.",
          "Save every drop of water — boil or filter water for safe drinking.",
        ],
        keyPointsMr: [
          "सूर्य पूर्वेला उगवतो आणि पश्चिमेला मावळतो.",
          "पूर्वेकडे तोंड केल्यास डाव्या हाताला उत्तर व उजव्या हाताला दक्षिण दिशा असते.",
          "पाण्याचा प्रत्येक थेंब वाचवा; पिण्याचे पाणी नेहमी स्वच्छ व गाळून प्या.",
        ],
        activityEn: "Stand facing the morning sun and identify East, West, North, and South.",
        activityMr: "सकाळच्या उगवत्या सूर्याकडे तोंड करून पूर्व, पश्चिम, उत्तर व दक्षिण दिशा ओळखा.",
        quiz: [
          {
            questionEn: "Which direction does the Sun rise in?",
            questionMr: "सूर्य कोणत्या दिशेला उगवतो?",
            optionsEn: ["North", "South", "East", "West"],
            optionsMr: ["उत्तर", "दक्षिण", "पूर्व", "पश्चिम"],
            answerIndex: 2,
            explanationEn: "The Sun rises in the East (पूर्व) and sets in the West (पश्चिम).",
            explanationMr: "सूर्य पूर्वेला उगवतो आणि पश्चिमेला मावळतो.",
          },
        ],
      },
    ],
  },
  {
    grade: 4,
    labelEn: "Class 4",
    labelMr: "इयत्ता ४ थी",
    taglineEn: "Chhatrapati Shivaji Maharaj, science, fractions, and writing",
    taglineMr: "छत्रपती शिवाजी महाराज, विज्ञान, अपूर्णांक आणि निबंधलेखन",
    subjects: [
      {
        id: "c4-evs2",
        emoji: "🚩",
        nameEn: "EVS Part 2 (History of Shivaji Maharaj)",
        nameMr: "परिसर अभ्यास भाग २ (शिवछत्रपती)",
        colorClass: "subject-writing",
        summaryEn: "The inspiring life and legacy of Chhatrapati Shivaji Maharaj and Swarajya.",
        summaryMr: "छत्रपती शिवाजी महाराज यांचे प्रेरणादायी चरित्र आणि हिंदवी स्वराज्य.",
        topicsEn: [
          "Maharashtra Before Shivaji Maharaj & Sant Tradition",
          "Shivaji’s Birth at Shivneri Fort & Jijamata’s Guidance",
          "Oath of Swarajya at Raireshwar & Capturing Forts (Torna)",
          "Escape from Agra & Coronation at Raigad Fort (1674)",
        ],
        topicsMr: [
          "शिवजन्मापूर्वीचा महाराष्ट्र व संतांची कामगिरी",
          "शिवनेरी किल्ल्यावर शिवजन्म व राजमाता जिजाऊंचे संस्कार",
          "रायरेश्वराची स्वराज्याची शपथ आणि तोरणा किल्ला विजय",
          "आग्र्याहून सुटका व रायगडावर राज्याभिषेक (इ.स. १६७४)",
        ],
        keyPointsEn: [
          "Chhatrapati Shivaji Maharaj was born on Shivneri Fort (near Junnar) in 1630.",
          "Rajmata Jijamata taught Shivaji bravery, justice, and love for the people.",
          "The coronation (राज्याभिषेक) took place at Raigad Fort in 1674.",
        ],
        keyPointsMr: [
          "छत्रपती शिवाजी महाराजांचा जन्म इ.स. १६३० मध्ये शिवनेरी किल्ल्यावर झाला.",
          "राजमाता जिजाऊंनी शिवरायांना शौर्य, न्याय आणि रयतेवरील प्रेमाचे संस्कार दिले.",
          "इ.स. १६७४ मध्ये रायगड किल्ल्यावर शिवरायांचा राज्याभिषेक झाला.",
        ],
        activityEn: "Draw or mark 3 forts of Maharashtra: Shivneri, Torna, and Raigad.",
        activityMr: "महाराष्ट्रातील ३ किल्ल्यांची नावे व वैशिष्ट्ये वहीत लिहा: शिवनेरी, तोरणा, रायगड.",
        quiz: [
          {
            questionEn: "Where was Chhatrapati Shivaji Maharaj born?",
            questionMr: "छत्रपती शिवाजी महाराजांचा जन्म कोठे झाला?",
            optionsEn: ["Raigad", "Shivneri", "Torna", "Panhala"],
            optionsMr: ["रायगड", "शिवनेरी", "तोरणा", "पन्हाळा"],
            answerIndex: 1,
            explanationEn: "Shivaji Maharaj was born at Shivneri Fort in Pune district.",
            explanationMr: "शिवरायांचा जन्म पुणे जिल्ह्यातील शिवनेरी किल्ल्यावर झाला.",
          },
          {
            questionEn: "At which fort did the coronation (राज्याभिषेक) take place?",
            questionMr: "छत्रपती शिवाजी महाराजांचा राज्याभिषेक कोणत्या किल्ल्यावर झाला?",
            optionsEn: ["Raigad", "Pratapgad", "Sinhagad", "Sindhudurg"],
            optionsMr: ["रायगड", "प्रतापगड", "सिंहगड", "सिंधुदुर्ग"],
            answerIndex: 0,
            explanationEn: "The grand coronation took place at Raigad Fort in 1674.",
            explanationMr: "इ.स. १६७४ मध्ये रायगड किल्ल्यावर राज्याभिषेक झाला.",
          },
        ],
      },
      {
        id: "c4-evs1",
        emoji: "🌍",
        nameEn: "EVS Part 1 (Science & Geography)",
        nameMr: "परिसर अभ्यास भाग १ (विज्ञान व भूगोल)",
        colorClass: "subject-reading",
        summaryEn: "Life cycles, water & air, food nutrition, transport, and Maharashtra maps.",
        summaryMr: "सजीवांचा जीवनक्रम, पाणी व हवा, पोषक अन्न, वाहतूक आणि नकाशावाचन.",
        topicsEn: [
          "Life Cycle of Animals & Living Things",
          "Water Storage, Safe Water & Air",
          "Food Variety, Nutrition & Preservation",
          "Transport, Communication & Day–Night Cycle",
        ],
        topicsMr: [
          "प्राण्यांचा जीवनक्रम आणि सजीवांचे परस्परांशी नाते",
          "पाण्याचे साठे, जलप्रदूषण टाळणे आणि हवा",
          "अन्नातील विविधता, पोषण आणि अन्न साठवणूक",
          "वाहतूक, दळणवळण आणि दिवस–रात्र कसे होतात",
        ],
        keyPointsEn: [
          "Butterfly life cycle: Egg → Caterpillar (Larva) → Chrysalis (Pupa) → Adult Butterfly.",
          "Our Earth rotates on its axis once every 24 hours, causing day and night.",
          "Plants make their own food using sunlight, water, and air.",
        ],
        keyPointsMr: [
          "फुलपाखराचा जीवनक्रम: अंडी → अळी → कोष → प्रौढ फुलपाखरू.",
          "पृथ्वी स्वतःभोवती २४ तासांत एक फेरी पूर्ण करते, म्हणून दिवस व रात्र होतात.",
          "वनस्पती सूर्यप्रकाश, पाणी आणि हवेच्या मदतीने स्वतःचे अन्न तयार करतात.",
        ],
        activityEn: "Draw the 4 stages of a butterfly’s life cycle in your notebook.",
        activityMr: "वहीत फुलपाखराच्या जीवनक्रमाच्या ४ अवस्था काढा व नावे द्या.",
        quiz: [
          {
            questionEn: "What causes day and night on Earth?",
            questionMr: "पृथ्वीवर दिवस व रात्र कशामुळे होतात?",
            optionsEn: ["Earth's rotation", "Clouds", "Wind", "Mountains"],
            optionsMr: ["पृथ्वीचे स्वतःभोवती फिरणे", "ढग", "वारा", "डोंगर"],
            answerIndex: 0,
            explanationEn: "Earth rotates on its axis every 24 hours, creating day and night.",
            explanationMr: "पृथ्वी स्वतःभोवती फिरत असल्यामुळे दिवस व रात्र होतात.",
          },
        ],
      },
      {
        id: "c4-math",
        emoji: "📐",
        nameEn: "Mathematics",
        nameMr: "गणित",
        colorClass: "subject-maths",
        summaryEn: "Large numbers, multi-digit operations, fractions, perimeter, area, and geometry.",
        summaryMr: "मोठ्या संख्या, गुणाकार–भागाकार, अपूर्णांक, परिमिती, क्षेत्रफळ आणि भूमिती.",
        topicsEn: [
          "4 & 5-Digit Numbers, Place Value & Rounding",
          "Multi-digit Multiplication & Division",
          "Equivalent Fractions & Adding Like Fractions",
          "Geometry: Angles, Perimeter & Area of Rectangle/Square",
        ],
        topicsMr: [
          "४ व ५ अंकी संख्या, स्थानिक किंमत आणि विस्तारित रूप",
          "मोठ्या संख्यांचा गुणाकार व भागाकार",
          "सममूल्य अपूर्णांक व समच्छेद अपूर्णांकांची बेरीज",
          "भूमिती: कोन, परिमिती आणि क्षेत्रफळ (चौरस/आयत)",
        ],
        keyPointsEn: [
          "Perimeter of a square = 4 × side; Perimeter of a rectangle = 2 × (length + breadth).",
          "Area of a rectangle = length × breadth.",
          "1/2 = 2/4 = 3/6 are equivalent fractions (same value).",
        ],
        keyPointsMr: [
          "चौरसाची परिमिती = ४ × बाजू; आयताची परिमिती = २ × (लांबी + रुंदी).",
          "आयताचे क्षेत्रफळ = लांबी × रुंदी.",
          "१/२ = २/४ = ३/६ हे सममूल्य अपूर्णांक आहेत.",
        ],
        activityEn: "Measure the length and breadth of your textbook and find its perimeter.",
        activityMr: "तुमच्या पाठ्यपुस्तकाची लांबी व रुंदी मोजून त्याची परिमिती काढा.",
        quiz: [
          {
            questionEn: "What is the perimeter of a square with side 5 cm?",
            questionMr: "५ सेमी बाजू असलेल्या चौरसाची परिमिती किती?",
            optionsEn: ["10 cm", "15 cm", "20 cm", "25 cm"],
            optionsMr: ["१० सेमी", "१५ सेमी", "२० सेमी", "२५ सेमी"],
            answerIndex: 2,
            explanationEn: "Perimeter of a square = 4 × side = 4 × 5 = 20 cm.",
            explanationMr: "चौरसाची परिमिती = ४ × बाजू = ४ × ५ = २० सेमी.",
          },
        ],
      },
      {
        id: "c4-languages",
        emoji: "✍️",
        nameEn: "English & Marathi Writing",
        nameMr: "इंग्रजी व मराठी भाषा",
        colorClass: "subject-writing",
        summaryEn: "Letter writing, essay writing (nibandh), tenses, idioms, and comprehension.",
        summaryMr: "पत्रलेखन, निबंधलेखन, काळ, वाक्प्रचार आणि उतारा आकलन.",
        topicsEn: [
          "Essay Writing (निबंधलेखन) & Short Letters",
          "Tenses: Present, Past & Future (वर्तमानकाळ, भूतकाळ, भविष्यकाळ)",
          "Idioms & Proverbs (वाक्प्रचार व म्हणी)",
          "Active Reading & Vocabulary Building",
        ],
        topicsMr: [
          "निबंधलेखन आणि मित्राला/शिक्षकांना छोटे पत्रलेखन",
          "काळ: वर्तमानकाळ, भूतकाळ व भविष्यकाळ ओळख",
          "मराठी वाक्प्रचार व म्हणींचा वाक्यात उपयोग",
          "अवांतर वाचन आणि शब्दसंग्रह वाढवणे",
        ],
        keyPointsEn: [
          "Simple Present: I read daily. Past: I read yesterday. Future: I will read tomorrow.",
          "Always start a short essay with an introduction, main points, and conclusion.",
        ],
        keyPointsMr: [
          "वर्तमानकाळ: मी अभ्यास करतो. भूतकाळ: मी अभ्यास केला. भविष्यकाळ: मी अभ्यास करेन.",
          "निबंधाची रचना: प्रस्तावना → मुख्य मुद्दे → शेवट.",
        ],
        activityEn: "Write a 6-sentence paragraph on your favourite festival in English and Marathi.",
        activityMr: "तुमच्या आवडत्या सणाबद्दल मराठी व इंग्रजीमध्ये प्रत्येकी ६ वाक्ये लिहा.",
        quiz: [
          {
            questionEn: "Which sentence is in the Future Tense?",
            questionMr: "खालीलपैकी कोणते वाक्य भविष्यकाळातील आहे?",
            optionsEn: ["I play cricket.", "I played cricket.", "I will play cricket.", "I am playing."],
            optionsMr: ["मी खेळतो.", "मी खेळलो.", "मी खेळीन.", "मी खेळत आहे."],
            answerIndex: 2,
            explanationEn: "'will play' / 'खेळीन' shows an action that will happen in the future.",
            explanationMr: "'will play' / 'खेळीन' यावरून क्रिया भविष्यात घडेल हे समजते.",
          },
        ],
      },
    ],
  },
  {
    grade: 5,
    labelEn: "Class 5",
    labelMr: "इयत्ता ५ वी",
    taglineEn: "Solar system, decimals, percentages, and human evolution",
    taglineMr: "सूर्यमाला, दशांश अपूर्णांक, शेकडेवारी आणि मानवाचा इतिहास",
    subjects: [
      {
        id: "c5-evs1",
        emoji: "🪐",
        nameEn: "EVS Part 1 (Science & Civics)",
        nameMr: "परिसर अभ्यास भाग १ (विज्ञान व नागरिकशास्त्र)",
        colorClass: "subject-reading",
        summaryEn: "Our Earth & Solar System, environmental balance, body systems, and maps.",
        summaryMr: "पृथ्वी व सूर्यमाला, पर्यावरणाचे संतुलन, मानवी शरीर आणि नकाशे.",
        topicsEn: [
          "Our Earth & Solar System (8 Planets)",
          "Motions of the Earth: Rotation & Revolution",
          "Water Cycle, Environmental Balance & Pollution",
          "Internal Body Organs, Health & Infectious Diseases",
        ],
        topicsMr: [
          "आपली पृथ्वी व सूर्यमाला (८ ग्रह)",
          "पृथ्वीच्या गती: परिवलन आणि परिभ्रमण",
          "जलचक्र, पर्यावरणाचे संतुलन व प्रदूषण नियंत्रण",
          "अंतर्गत अवयव, आरोग्य आणि संसर्गजन्य रोग",
        ],
        keyPointsEn: [
          "Rotation (24 hrs) causes day & night; Revolution (365¼ days) causes seasons.",
          "8 Planets in order: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune.",
          "Reduce, Reuse, Recycle to protect our environment.",
        ],
        keyPointsMr: [
          "परिवलनामुळे (२४ तास) दिवस-रात्र होतात; परिभ्रमणामुळे (३६५ दिवस) ऋतू बदलतात.",
          "८ ग्रह: बुध, शुक्र, पृथ्वी, मंगळ, गुरू, शनी, युरेनस, नेपच्यून.",
          "पर्यावरण रक्षणासाठी: वापर कमी करा, पुनर्वापर करा, पुनर्चक्रण करा.",
        ],
        activityEn: "Draw the Solar System and label all 8 planets in order from the Sun.",
        activityMr: "सूर्यमालेचे चित्र काढा आणि सूर्यापासून क्रमाने सर्व ८ ग्रहांची नावे लिहा.",
        quiz: [
          {
            questionEn: "Which planet is closest to the Sun?",
            questionMr: "सूर्याच्या सर्वात जवळचा ग्रह कोणता?",
            optionsEn: ["Earth", "Mars", "Mercury", "Venus"],
            optionsMr: ["पृथ्वी", "मंगळ", "बुध", "शुक्र"],
            answerIndex: 2,
            explanationEn: "Mercury (बुध) is the closest planet to the Sun.",
            explanationMr: "'बुध' (Mercury) हा सूर्याच्या सर्वात जवळचा ग्रह आहे.",
          },
          {
            questionEn: "What causes change of seasons on Earth?",
            questionMr: "पृथ्वीवर ऋतू कशामुळे बदलतात?",
            optionsEn: ["Earth's revolution around the Sun", "Tides", "Clouds", "Moonlight"],
            optionsMr: ["पृथ्वीचे सूर्याभोवती परिभ्रमण", "भरती-ओहोटी", "ढग", "चंद्रप्रकाश"],
            answerIndex: 0,
            explanationEn: "Revolution around the Sun on a tilted axis causes seasons.",
            explanationMr: "पृथ्वीच्या सूर्याभोवती परिभ्रमणामुळे ऋतू बदलतात.",
          },
        ],
      },
      {
        id: "c5-evs2",
        emoji: "🏺",
        nameEn: "EVS Part 2 (Evolution of Mankind)",
        nameMr: "परिसर अभ्यास भाग २ (मानवाची वाटचाल)",
        colorClass: "subject-writing",
        summaryEn: "Journey from early humans and Stone Age tools to farming and settled villages.",
        summaryMr: "अश्मयुग, मानवाची उत्क्रांती, शेतीची सुरुवात आणि गाव-वसाहती.",
        topicsEn: [
          "What is History? Sources of History (Material, Written, Oral)",
          "Evolution of Humans & Early Stone Tools",
          "Discovery of Fire & Beginning of Agriculture",
          "Settled Village Life & Early Civilizations",
        ],
        topicsMr: [
          "इतिहास म्हणजे काय? इतिहासाची साधने (भौतिक, लिखित, मौखिक)",
          "मानवाची उत्क्रांती व अश्मयुगीन दगडाची हत्यारे",
          "अग्नीचा शोध आणि शेतीची सुरुवात",
          "स्थिर ग्रामजीवन आणि प्राचीन संस्कृती",
        ],
        keyPointsEn: [
          "Three sources of history: Material (coins, forts), Written (books, inscriptions), Oral (songs, stories).",
          "Agriculture changed humans from wanderers to settled villagers.",
          "Stone Age stages: Old (Palaeolithic), Middle (Mesolithic), New (Neolithic).",
        ],
        keyPointsMr: [
          "इतिहासाची ३ साधने: भौतिक (किल्ले, नाणी), लिखित (ग्रंथ, शिलालेख), मौखिक (ओव्या, लोककथा).",
          "शेतीच्या शोधामुळे मानव भटक्या जीवनातून स्थिर गाव-वसाहतीत राहू लागला.",
          "अश्मयुगाचे ३ टप्पे: पुराश्मयुग, मध्याश्मयुग आणि नवाश्मयुग.",
        ],
        activityEn: "List 1 example each of material, written, and oral history from your village.",
        activityMr: "तुमच्या गावातील भौतिक, लिखित आणि मौखिक इतिहासाचे प्रत्येकी १ उदाहरण लिहा.",
        quiz: [
          {
            questionEn: "Which of these is a material source (भौतिक साधन) of history?",
            questionMr: "खालीलपैकी इतिहासाचे भौतिक साधन कोणते?",
            optionsEn: ["Folk song", "Fort", "Story", "Poem"],
            optionsMr: ["लोकगीत", "किल्ला", "गोष्ट", "कविता"],
            answerIndex: 1,
            explanationEn: "Forts, coins, and tools are physical/material sources of history.",
            explanationMr: "किल्ले, नाणी व वस्तू ही इतिहासाची भौतिक साधने आहेत.",
          },
        ],
      },
      {
        id: "c5-math",
        emoji: "💯",
        nameEn: "Mathematics",
        nameMr: "गणित",
        colorClass: "subject-maths",
        summaryEn: "Decimals, percentage, profit & loss, angles, perimeter, area, and volume.",
        summaryMr: "दशांश अपूर्णांक, शेकडेवारी, नफा–तोटा, कोन, क्षेत्रफळ आणि घनफळ.",
        topicsEn: [
          "Roman Numerals & Large Numbers (Lakhs, Crores)",
          "Decimal Fractions (Addition, Subtraction, Multiplication)",
          "Percentage (%) & Simple Profit / Loss",
          "Angles (Acute, Right, Obtuse), Circle & Volume",
        ],
        topicsMr: [
          "रोमन संख्याचिन्हे व मोठ्या संख्या (लक्ष, कोटी)",
          "दशांश अपूर्णांक (बेरीज, वजाबाकी, गुणाकार)",
          "शेकडेवारी (%) आणि साधा नफा–तोटा",
          "कोनांचे प्रकार (लघुकोन, काटकोन, विशालकोन), वर्तुळ व घनफळ",
        ],
        keyPointsEn: [
          "Profit = Selling Price − Cost Price; Loss = Cost Price − Selling Price.",
          "Percent means 'out of 100': 50% = 1/2, 25% = 1/4, 75% = 3/4.",
          "Right angle = 90°; Acute < 90°; Obtuse > 90° and < 180°.",
        ],
        keyPointsMr: [
          "नफा = विक्री किंमत − खरेदी किंमत; तोटा = खरेदी किंमत − विक्री किंमत.",
          "शेकडा म्हणजे १०० पैकी: ५०% = १/२, २५% = १/४, ७५% = ३/४.",
          "काटकोन = ९०°; लघुकोन < ९०°; विशालकोन > ९०° व < १८०°.",
        ],
        activityEn: "If a notebook costs ₹20 and sells for ₹25, calculate the profit.",
        activityMr: "जर एका वहीची खरेदी किंमत ₹२० व विक्री किंमत ₹२५ असेल, तर नफा काढा.",
        quiz: [
          {
            questionEn: "What is 25% expressed as a simple fraction?",
            questionMr: "२५% म्हणजे कोणता अपूर्णांक?",
            optionsEn: ["1/2", "1/3", "1/4", "3/4"],
            optionsMr: ["१/२", "१/३", "१/४", "३/४"],
            answerIndex: 2,
            explanationEn: "25% = 25/100 = 1/4 (a quarter).",
            explanationMr: "२५% = २५/१०० = १/४ (पाव भाग).",
          },
          {
            questionEn: "An angle measuring 90° is called a ___ angle.",
            questionMr: "९०° मापाच्या कोनाला काय म्हणतात?",
            optionsEn: ["Acute (लघुकोन)", "Right (काटकोन)", "Obtuse (विशालकोन)", "Straight (सरळकोन)"],
            optionsMr: ["लघुकोन", "काटकोन", "विशालकोन", "सरळकोन"],
            answerIndex: 1,
            explanationEn: "A 90° angle is a Right angle (काटकोन).",
            explanationMr: "९०° मापाच्या कोनाला 'काटकोन' म्हणतात.",
          },
        ],
      },
      {
        id: "c5-languages",
        emoji: "📚",
        nameEn: "English, Marathi & Hindi Intro",
        nameMr: "इंग्रजी, मराठी व हिंदी ओळख",
        colorClass: "subject-reading",
        summaryEn: "Comprehension, structured essays, formal/informal letters, and active grammar.",
        summaryMr: "उतारा आकलन, निबंधलेखन, पत्रलेखन, व्याकरण आणि हिंदी ओळख.",
        topicsEn: [
          "English: Tenses, Prepositions, Conjunctions & Story Writing",
          "Marathi: Vibhakti, Prayog basics, Letters & Essays",
          "Hindi (Sulabhbharati): Reading, Simple Sentences & Poems",
        ],
        topicsMr: [
          "इंग्रजी: काळ, शब्दयोगी अव्यये, उभयान्वयी अव्यये व गोष्टलेखन",
          "मराठी: विभक्ती ओळख, पत्रलेखन व निबंधलेखन",
          "हिंदी (सुलभभारती): वाचन, सोपी वाक्ये आणि कविता",
        ],
        keyPointsEn: [
          "Prepositions show position: in, on, under, beside, between, behind.",
          "Conjunctions join words/sentences: and, but, because, or.",
        ],
        keyPointsMr: [
          "Prepositions (शब्दयोगी अव्यये): in (मध्ये), on (वर), under (खाली), behind (मागे).",
          "Conjunctions (जोडशब्द): and (आणि), but (पण), because (कारण), or (किंवा).",
        ],
        activityEn: "Write 5 English sentences using: in, on, under, behind, between.",
        activityMr: "in, on, under, behind, between हे शब्द वापरून ५ इंग्रजी वाक्ये लिहा.",
        quiz: [
          {
            questionEn: "Fill in the blank: The book is ___ the table.",
            questionMr: "योग्य शब्द निवडा: The book is ___ the table.",
            optionsEn: ["on", "between", "and", "but"],
            optionsMr: ["on", "between", "and", "but"],
            answerIndex: 0,
            explanationEn: "When something rests on a surface, we use 'on'.",
            explanationMr: "एखादी वस्तू पृष्ठभागावर असेल तर 'on' वापरतात.",
          },
        ],
      },
    ],
  },
];
