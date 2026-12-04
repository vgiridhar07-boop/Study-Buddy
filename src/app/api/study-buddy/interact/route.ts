import { NextRequest, NextResponse } from 'next/server';
import { isGeminiAvailable, generateGeminiContent, stripEmojis } from '@/services/geminiClient';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      name = 'Student',
      studentAge = 16,
      selectedState = 'Andhra Pradesh',
      boardCategory = 'STATE_BOARD',
      classGrade = 'Class 10',
      intermediateGroup = 'MPC',
      studyTrack = 'REGULAR_BOARD_MASTER',
      activeSubject = 'Physics',
      action = 'tap',
      chip = null,
      customPrompt = null,
    } = body;

    const cleanName = name || 'Student';
    const isInter =
      classGrade.toLowerCase().includes('inter') ||
      classGrade.toLowerCase().includes('puc') ||
      classGrade.toLowerCase().includes('11') ||
      classGrade.toLowerCase().includes('12');

    let responseText = '';
    let sound: 'happy_arpeggio' | 'antenna_wiggle' | 'giggle_chord' | 'cheer' = 'happy_arpeggio';
    let emotion: string = 'CELEBRATE_DANCE';

    if (chip === 'memory_trick') {
      emotion = 'SPEAKING_STREAMING';
      sound = 'happy_arpeggio';
      if (activeSubject === 'Physics') {
        responseText = `Mnemonic for ${cleanName}: "Very Easily Remember Formulas" — Voltage = Energy / Charge! Practice the sign conventions for lens & mirror formulas today!`;
      } else if (activeSubject === 'Mathematics') {
        responseText = `Math Super-Trick: In algebra & calculus, write the formula identity in a margin box first! Step marks are guaranteed even if arithmetic slips!`;
      } else if (activeSubject === 'Chemistry') {
        responseText = `Chemistry Secret: "OIL RIG" — Oxidation Is Loss of electrons, Reduction Is Gain! Keep your redox and organic mechanisms crystal clear!`;
      } else if (activeSubject === 'Biology' || activeSubject === 'Botany' || activeSubject === 'Zoology') {
        responseText = `Biology Tip: Remember PMAT for mitosis — Prophase, Metaphase, Anaphase, Telophase! Always rule clean right-side diagram pointers in pencil!`;
      } else if (activeSubject === 'Economics') {
        responseText = `Economics Mnemonic: Micro looks at the individual trees, Macro looks at the entire forest! Remember the Law of Demand curve slopes downward!`;
      } else {
        responseText = `Study Hack for ${activeSubject}: Teach this concept to me in Voice Chat for 2 minutes—explaining aloud locks 90% into long-term recall!`;
      }
    } else if (chip === 'quick_quiz') {
      emotion = 'HOVER_CURIOUS_PEEK';
      sound = 'cheer';
      if (activeSubject === 'Physics') {
        responseText = `Quick ${activeSubject} Question: What is the S.I. unit of Electric Flux? (Hint: Newton-meter squared per Coulomb!). Jump into Quiz Arena to practice!`;
      } else if (activeSubject === 'Mathematics') {
        responseText = `Quick Math Challenge: What is the derivative of sin(2x)? Think chain rule: 2cos(2x)! Test your step speed in Quiz Arena!`;
      } else if (activeSubject === 'Chemistry') {
        responseText = `Quick Chem Check: Why are noble gases mono-atomic? Because their valence electron shells are completely filled and stable!`;
      } else {
        responseText = `Quick Quiz Alert: Tap the Quiz Arena storybook on the right to test yourself on 1M, 2M, 4M, and 8M board questions!`;
      }
    } else if (chip === 'summarize_chapter') {
      emotion = 'SPEAKING_STREAMING';
      sound = 'happy_arpeggio';
      if (isGeminiAvailable()) {
        try {
          const aiSpeech = await generateGeminiContent(
            `In 2 short sentences, give high-yield study advice for ${activeSubject} in ${selectedState} ${boardCategory} ${classGrade} [${intermediateGroup}]. Focus on repeated board exams and high-weight formulas. Strictly zero emojis.`,
            { temperature: 0.3, maxOutputTokens: 120 }
          );
          if (aiSpeech && aiSpeech.trim()) responseText = stripEmojis(aiSpeech.trim());
        } catch {
          // Fallback to procedural
        }
      }
      if (!responseText) {
        responseText = `Summarizing ${activeSubject} for ${selectedState} (${boardCategory}) ${classGrade} [${intermediateGroup}]: Focus on core theorems, high-yield definitions, and past 5-year repeated board models!`;
      }
    } else if (customPrompt && typeof customPrompt === 'string' && isGeminiAvailable()) {
      emotion = 'SPEAKING_STREAMING';
      sound = 'happy_arpeggio';
      try {
        const aiResponse = await generateGeminiContent(
          `You are Study Buddy, a helpful academic tutor kid for ${cleanName}. Provide a direct, encouraging 2-sentence response to: "${customPrompt}". Strictly zero emojis.`,
          { temperature: 0.3, maxOutputTokens: 120 }
        );
        responseText = stripEmojis(aiResponse.trim());
      } catch {
        responseText = `Let us conquer ${activeSubject} step by step! Ask me any specific formula or doubt.`;
      }
    } else if (chip === 'boop_antennas' || action === 'antenna_boop') {
      emotion = 'ANTENNA_BOOP_TICKLE';
      sound = 'antenna_wiggle';
      responseText = `Boing! Twin antenna frequency pulse! Wiggling my antennas because ${cleanName} is putting in solid study effort today! High five!`;
    } else {
      // General tap or interactive click
      if (isInter) {
        emotion = 'CELEBRATE_DANCE';
        sound = 'giggle_chord';
        responseText = `Hello ${cleanName}! We're powering through ${selectedState} (${boardCategory}) ${classGrade} in ${intermediateGroup} stream for ${studyTrack.replace(/_/g, ' ')}! Let's conquer ${activeSubject}!`;
      } else if (studentAge <= 10) {
        emotion = 'HEAD_TAP_HAPPY_SPIN';
        sound = 'cheer';
        responseText = `Yay! Hello ${cleanName}! Learning ${activeSubject} is an adventure! Ask me any question or pick an open book around me!`;
      } else {
        emotion = 'HEAD_TAP_HAPPY_SPIN';
        sound = 'happy_arpeggio';
        responseText = `Ready to crush ${activeSubject}, ${cleanName}? Every single concept you review right now builds unstoppable board exam confidence!`;
      }
    }

    return NextResponse.json({
      success: true,
      speech: responseText,
      emotion,
      sound,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || String(err),
        speech: 'Hello! I am your AI Study Kid! Pick any open book around me to learn together!',
        emotion: 'IDLE_ALIVE',
        sound: 'happy_arpeggio',
      },
      { status: 200 }
    );
  }
}
