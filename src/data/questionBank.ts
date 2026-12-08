import { P1_3_PART1_QUESTIONS } from './p1_3_logic_sequence';
import { P1_3_PART2_QUESTIONS } from './p1_3_path_algo';
import { P1_3_PART3_QUESTIONS } from './p1_3_problem_data_comp';
import { P4_6_PART1_QUESTIONS } from './p4_6_logic_flow';
import { P4_6_PART2_QUESTIONS } from './p4_6_programming';
import { P4_6_PART3_QUESTIONS } from './p4_6_loops_debug_data_sec';
import { GradeLevel, QuizQuestion, ShuffledQuizItem } from '../types/quiz';

export const P1_3_DEFAULT_QUESTIONS: QuizQuestion[] = [
  ...P1_3_PART1_QUESTIONS,
  ...P1_3_PART2_QUESTIONS,
  ...P1_3_PART3_QUESTIONS,
];

export const P4_6_DEFAULT_QUESTIONS: QuizQuestion[] = [
  ...P4_6_PART1_QUESTIONS,
  ...P4_6_PART2_QUESTIONS,
  ...P4_6_PART3_QUESTIONS,
];

export const ALL_DEFAULT_QUESTIONS: QuizQuestion[] = [
  ...P1_3_DEFAULT_QUESTIONS,
  ...P4_6_DEFAULT_QUESTIONS,
];

/**
 * Fisher-Yates unbiased shuffle
 */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Randomly select `count` unique questions for the chosen level,
 * shuffle the question order, AND shuffle each question's 4 options
 * while strictly preserving the correct answer index.
 */
export function buildShuffledQuizRound(
  bank: QuizQuestion[],
  level: GradeLevel,
  count: number = 50
): ShuffledQuizItem[] {
  const pool = bank.filter((q) => q.level === level && q.active !== false);
  const dedupedMap = new Map<string, QuizQuestion>();
  for (const q of pool) {
    if (!dedupedMap.has(q.id)) {
      dedupedMap.set(q.id, q);
    }
  }
  const uniquePool = Array.from(dedupedMap.values());
  const selected = shuffleArray(uniquePool).slice(0, Math.min(count, uniquePool.length));

  return selected.map((question) => {
    const indexed = question.options.map((text, origIdx) => ({
      text,
      isCorrect: origIdx === question.correctIndex,
    }));
    const shuffled = shuffleArray(indexed);
    const shuffledOptions: [string, string, string, string] = [
      shuffled[0].text,
      shuffled[1].text,
      shuffled[2].text,
      shuffled[3].text,
    ];
    const shuffledCorrectIndex = shuffled.findIndex((item) => item.isCorrect);

    return {
      question,
      shuffledOptions,
      shuffledCorrectIndex: shuffledCorrectIndex >= 0 ? shuffledCorrectIndex : 0,
      selectedShuffledIndex: null,
      confirmed: false,
      timedOut: false,
      timeSpentSeconds: 0,
    };
  });
}

export function getEvaluationLabel(score: number, total: number): {
  label: string;
  subtitle: string;
  tier: 'excellent' | 'very_good' | 'good' | 'practice';
} {
  const pct = total > 0 ? (score / total) * 100 : 0;
  if (pct >= 85) {
    return {
      label: 'ยอดเยี่ยม',
      subtitle: 'ระดับแชมป์เปี้ยน! ทักษะการคิดเชิงคำนวณและการเขียนโปรแกรมโดดเด่นมาก',
      tier: 'excellent',
    };
  }
  if (pct >= 70) {
    return {
      label: 'ดีมาก',
      subtitle: 'ทำได้ดีมาก! มีความเข้าใจหลักการ Coding อย่างแม่นยำ',
      tier: 'very_good',
    };
  }
  if (pct >= 50) {
    return {
      label: 'ดี',
      subtitle: 'ผ่านเกณฑ์มาตรฐาน พัฒนาอีกนิดก็จะก้าวสู่ระดับท็อปได้อย่างแน่นอน',
      tier: 'good',
    };
  }
  return {
    label: 'ควรฝึกฝนเพิ่มเติม',
    subtitle: 'อย่าเพิ่งท้อนะ! ลองทบทวนเฉลยทั้ง 50 ข้อแล้วกลับมาแข่งขันใหม่อีกครั้ง',
    tier: 'practice',
  };
}
