import { isGeminiAvailable, generateStructuredGeminiJSON, generateGeminiContent } from './geminiClient';

/**
 * Structured AI Notes & Question Bank Generation Service
 * Supports:
 * - Structured study notes: headings, key concepts, definitions, formulas, worked examples, quick revision points, and recap.
 * - Modes: 'CONCISE_REVISION' vs 'DETAILED_LEARNING'.
 * - Question Bank Generation: MCQ, TRUE_FALSE, FILL_BLANK, SHORT_ANSWER.
 * - High-Yield procedural fallback when offline or without API key.
 * - Explicit labelling as AI Practice Content.
 */

export interface StudyNotesPayload {
  title: string;
  subject: string;
  chapterTitle: string;
  topic: string;
  board: string;
  classGrade: string;
  mode: 'CONCISE_REVISION' | 'DETAILED_LEARNING';
  summaryMarkdown: string;
  keyConcepts: Array<{ term: string; definition: string; examWeight?: string }>;
  formulasAndLaws: Array<{ name: string; formulaOrStatement: string; units?: string }>;
  workedExamples: Array<{ problem: string; stepByStepSolution: string; shortcutTip?: string }>;
  quickRevisionPoints: string[];
  recapSummary: string;
  practiceQuestions: Array<{
    type: 'MCQ' | 'TRUE_FALSE' | 'FILL_BLANK' | 'SHORT_ANSWER';
    marks: 1 | 2 | 4 | 8;
    question: string;
    options?: string[];
    correctAnswer: string;
    explanation: string;
    sourceCitation: string;
  }>;
  aiPracticeDisclaimer: string;
  generatedAt: string;
}

export interface QuestionBankItem {
  id: string;
  question: string;
  type: 'MCQ' | 'TRUE_FALSE' | 'FILL_BLANK' | 'SHORT_ANSWER';
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  tierMarks: 1 | 2 | 4 | 8;
  options?: string[];
  expectedAnswer: string;
  detailedExplanation: string;
  topic: string;
  chapter: string;
  subject: string;
  sourceReference: string;
  isAiGenerated: boolean;
}

export class AiNotesService {
  /**
   * Generates structured notes for a given chapter and topic.
   */
  public static async generateStudyNotes(params: {
    subject: string;
    chapterTitle: string;
    topic: string;
    board: string;
    state?: string;
    classGrade: string;
    mode?: 'CONCISE_REVISION' | 'DETAILED_LEARNING';
    sourceTextbookRef?: string;
  }): Promise<StudyNotesPayload> {
    const mode = params.mode || 'DETAILED_LEARNING';
    const isConcise = mode === 'CONCISE_REVISION';

    if (isGeminiAvailable()) {
      try {
        const prompt = `You are a Master Indian Academic Curriculum Subject Expert & AI Tutor.
Generate structured ${isConcise ? 'concise revision' : 'comprehensive detailed learning'} study notes for:
- Student Board: ${params.board} (${params.state || 'National'})
- Grade: ${params.classGrade}
- Subject: ${params.subject}
- Chapter: ${params.chapterTitle}
- Topic: ${params.topic}
- Source Reference: ${params.sourceTextbookRef || 'Official NCERT / SCERT Syllabus 2026-2027'}

Return ONLY a valid JSON object matching this schema:
{
  "title": "Clear Chapter Title and Topic",
  "summaryMarkdown": "High yield markdown explanation (with LaTeX formulas if applicable)",
  "keyConcepts": [{"term": "...", "definition": "...", "examWeight": "1M or 2M or 4M"}],
  "formulasAndLaws": [{"name": "...", "formulaOrStatement": "...", "units": "..."}],
  "workedExamples": [{"problem": "...", "stepByStepSolution": "...", "shortcutTip": "..."}],
  "quickRevisionPoints": ["Bullet point 1", "Bullet point 2"],
  "recapSummary": "2-3 sentence wrap-up recap",
  "practiceQuestions": [
    {
      "type": "MCQ",
      "marks": 1,
      "question": "...",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": "A",
      "explanation": "...",
      "sourceCitation": "Official Board Pattern"
    },
    {
      "type": "SHORT_ANSWER",
      "marks": 2,
      "question": "...",
      "correctAnswer": "...",
      "explanation": "...",
      "sourceCitation": "NCERT/SCERT Exemplar"
    }
  ]
}
Strictly zero emojis. Keep explanations mathematically accurate and clear.`;

        const result = await generateStructuredGeminiJSON<any>(prompt);
        return {
          title: result.title || `${params.topic} — ${params.chapterTitle}`,
          subject: params.subject,
          chapterTitle: params.chapterTitle,
          topic: params.topic,
          board: params.board,
          classGrade: params.classGrade,
          mode,
          summaryMarkdown: result.summaryMarkdown || '',
          keyConcepts: result.keyConcepts || [],
          formulasAndLaws: result.formulasAndLaws || [],
          workedExamples: result.workedExamples || [],
          quickRevisionPoints: result.quickRevisionPoints || [],
          recapSummary: result.recapSummary || '',
          practiceQuestions: (result.practiceQuestions || []).map((q: any) => ({
            type: q.type || 'MCQ',
            marks: q.marks || 1,
            question: q.question,
            options: q.options || [],
            correctAnswer: q.correctAnswer,
            explanation: q.explanation,
            sourceCitation: q.sourceCitation || `${params.board} Official Pattern`,
          })),
          aiPracticeDisclaimer: 'AI-generated study & practice content for learning purposes. Not an official exam question paper.',
          generatedAt: new Date().toISOString(),
        };
      } catch (err: any) {
        console.warn('[AiNotesService] Gemini failed, falling back to procedural engine:', err?.message);
      }
    }

    // Procedural Fallback Engine
    return this.generateProceduralNotes(params);
  }

  /**
   * Generates a multi-item practice question bank.
   */
  public static async generateQuestionBank(params: {
    subject: string;
    chapterTitle: string;
    topic: string;
    board: string;
    count?: number;
    difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
  }): Promise<QuestionBankItem[]> {
    const count = params.count || 5;

    if (isGeminiAvailable()) {
      try {
        const prompt = `Generate a bank of ${count} high-quality academic practice questions for:
Board: ${params.board}
Subject: ${params.subject}
Chapter: ${params.chapterTitle}
Topic: ${params.topic}
Target Difficulty: ${params.difficulty || 'MEDIUM'}

Return a JSON array of objects with schema:
[
  {
    "question": "Question text",
    "type": "MCQ" | "TRUE_FALSE" | "FILL_BLANK" | "SHORT_ANSWER",
    "difficulty": "EASY" | "MEDIUM" | "HARD",
    "tierMarks": 1 | 2 | 4 | 8,
    "options": ["Option A", "Option B", "Option C", "Option D"], // only for MCQ
    "expectedAnswer": "Correct answer string",
    "detailedExplanation": "Step by step reasoning",
    "sourceReference": "NCERT/State Board Exemplar"
  }
]
Zero emojis. Mathematically precise.`;

        const items = await generateStructuredGeminiJSON<any[]>(prompt);
        return items.map((item, idx) => ({
          id: `qb_${Date.now()}_${idx}`,
          question: item.question,
          type: item.type || 'MCQ',
          difficulty: item.difficulty || 'MEDIUM',
          tierMarks: item.tierMarks || 1,
          options: item.options || [],
          expectedAnswer: item.expectedAnswer,
          detailedExplanation: item.detailedExplanation,
          topic: params.topic,
          chapter: params.chapterTitle,
          subject: params.subject,
          sourceReference: item.sourceReference || `${params.board} Syllabus Standard`,
          isAiGenerated: true,
        }));
      } catch (err: any) {
        console.warn('[AiNotesService] Question bank fallback:', err?.message);
      }
    }

    // Procedural Question Bank
    return [
      {
        id: `qb_proc_${Date.now()}_1`,
        question: `State the fundamental principle governing ${params.topic} in ${params.subject}.`,
        type: 'SHORT_ANSWER',
        difficulty: 'MEDIUM',
        tierMarks: 2,
        expectedAnswer: `The governing principle outlines the conservation and interaction laws applicable to ${params.topic}.`,
        detailedExplanation: `In standard ${params.board} curriculum, definitions require stating physical constants, boundary conditions, and direct mathematical expressions.`,
        topic: params.topic,
        chapter: params.chapterTitle,
        subject: params.subject,
        sourceReference: `${params.board} Textbook Reference`,
        isAiGenerated: true,
      },
      {
        id: `qb_proc_${Date.now()}_2`,
        question: `Which of the following statements is mathematically consistent with ${params.topic}?`,
        type: 'MCQ',
        difficulty: 'EASY',
        tierMarks: 1,
        options: [
          'Direct proportionality to the square of distance',
          'Inverse proportionality to the square of distance (Inverse Square Law)',
          'Independent of the medium permittivity',
          'Linear variation with temperature only',
        ],
        expectedAnswer: 'Inverse proportionality to the square of distance (Inverse Square Law)',
        detailedExplanation: `Central force fields and radiation intensities in ${params.subject} obey the inverse square law under isotropic spherical propagation.`,
        topic: params.topic,
        chapter: params.chapterTitle,
        subject: params.subject,
        sourceReference: 'NCERT / SCERT Exemplar',
        isAiGenerated: true,
      },
    ];
  }

  /**
   * Procedural notes generator fallback.
   */
  private static generateProceduralNotes(params: {
    subject: string;
    chapterTitle: string;
    topic: string;
    board: string;
    state?: string;
    classGrade: string;
    mode?: 'CONCISE_REVISION' | 'DETAILED_LEARNING';
  }): StudyNotesPayload {
    const isConcise = params.mode === 'CONCISE_REVISION';
    return {
      title: `${params.topic} — High-Yield Study Notes`,
      subject: params.subject,
      chapterTitle: params.chapterTitle,
      topic: params.topic,
      board: params.board,
      classGrade: params.classGrade,
      mode: params.mode || 'DETAILED_LEARNING',
      summaryMarkdown: `### ${params.topic} Overview\n\n${params.topic} is an essential foundational concept in **${params.chapterTitle}** for **${params.board} ${params.classGrade}**.\n\n${
        isConcise
          ? '- Quick review: Core definitions, formula applications, and high-frequency exam traps.'
          : '- Detailed study: Comprehensive conceptual analysis, physical interpretations, boundary equations, and real-world engineering examples.'
      }\n\nUnderstanding this topic requires mastering the governing laws, units of measurement, and mathematical relations tested in both 1-mark objective questions and multi-step derivations.`,
      keyConcepts: [
        {
          term: 'Fundamental Definition',
          definition: `Formal definition according to ${params.board} academic specifications for ${params.topic}.`,
          examWeight: '1M / 2M',
        },
        {
          term: 'Governing Law',
          definition: `Systemic law establishing quantitative relations for ${params.topic} under standard laboratory conditions.`,
          examWeight: '4M Derivation',
        },
      ],
      formulasAndLaws: [
        {
          name: 'Primary Equation',
          formulaOrStatement: 'E = F / q_0  (or  F = G * (m1 * m2) / r^2)',
          units: 'SI Units (N/C or N)',
        },
        {
          name: 'Conservation Theorem',
          formulaOrStatement: 'Total flux or energy across a closed boundary remains invariant over time.',
        },
      ],
      workedExamples: [
        {
          problem: `Calculate the resultant quantity for a standard test charge placed in a uniform field relevant to ${params.topic}.`,
          stepByStepSolution: `1. Identify given parameters.\n2. Apply the primary relation.\n3. Substitute SI units.\n4. State final answer with proper unit dimensions.`,
          shortcutTip: 'Check dimensional homogeneity before performing numerical multiplication.',
        },
      ],
      quickRevisionPoints: [
        `Always verify sign conventions before starting numerical calculations in ${params.chapterTitle}.`,
        'Remember that vector quantities require both magnitude and direction vectors (unit vectors).',
        'In board examinations, state assumptions and draw a labeled diagram to secure full marks.',
      ],
      recapSummary: `${params.topic} establishes the framework for understanding subsequent advanced sections in ${params.chapterTitle}. Focus on solving standard textbook numericals.`,
      practiceQuestions: [
        {
          type: 'MCQ',
          marks: 1,
          question: `What is the SI unit of measurement for ${params.topic}?`,
          options: ['Newton (N)', 'Joule (J)', 'Volt per meter (V/m)', 'Watt (W)'],
          correctAnswer: 'Volt per meter (V/m)',
          explanation: 'SI units are derived from the foundational electrostatic and thermodynamic relations.',
          sourceCitation: `${params.board} Official Syllabus Reference`,
        },
      ],
      aiPracticeDisclaimer: 'AI-generated study & practice content for learning purposes. Not an official exam question paper.',
      generatedAt: new Date().toISOString(),
    };
  }
}
