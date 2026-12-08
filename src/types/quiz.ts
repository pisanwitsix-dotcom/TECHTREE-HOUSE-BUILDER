export type GradeLevel = 'p1_3' | 'p4_6';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';

export type QuestionIconType =
  | 'logic'
  | 'sequence'
  | 'path'
  | 'algorithm'
  | 'problem'
  | 'data'
  | 'computer'
  | 'flowchart'
  | 'code'
  | 'loop'
  | 'debug'
  | 'security';

export interface QuizQuestion {
  id: string;
  level: GradeLevel;
  category: string;
  questionText: string;
  options: [string, string, string, string];
  correctIndex: number; // 0..3
  explanation: string;
  iconType: QuestionIconType;
  difficulty: QuestionDifficulty;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface ShuffledQuizItem {
  question: QuizQuestion;
  shuffledOptions: [string, string, string, string];
  shuffledCorrectIndex: number;
  selectedShuffledIndex: number | null;
  confirmed: boolean;
  timedOut: boolean;
  timeSpentSeconds: number;
}

export interface GameSettings {
  timerEnabled: boolean;
  secondsPerQuestion: number;
  questionsPerRound: number;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface PlayerProfile {
  uid: string;
  displayName: string;
  gradeLevel: GradeLevel;
  classroom?: string;
  school?: string;
  totalGames: number;
  bestScore: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'admin';
  createdAt?: unknown;
}

export interface MatchHistoryRecord {
  id: string;
  playerUid: string;
  playerName: string;
  classroom?: string;
  level: GradeLevel;
  score: number;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  accuracyPercent: number;
  elapsedSeconds: number;
  evaluationLabel: string;
  createdAtIso: string;
  syncedToCloud?: boolean;
}

export type AppScreen =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'SUMMARY'
  | 'REVIEW'
  | 'ADMIN_LOGIN'
  | 'ADMIN_DASHBOARD';

export const THAI_OPTION_LABELS = ['ก', 'ข', 'ค', 'ง'] as const;

export const LEVEL_LABELS: Record<GradeLevel, string> = {
  p1_3: 'ประถมศึกษาปีที่ 1–3',
  p4_6: 'ประถมศึกษาปีที่ 4–6',
};

export const LEVEL_SHORT_LABELS: Record<GradeLevel, string> = {
  p1_3: 'ระดับ ป.1–ป.3',
  p4_6: 'ระดับ ป.4–ป.6',
};

export const P1_3_CATEGORIES: { name: string; targetCount: number; iconType: QuestionIconType }[] = [
  { name: 'การคิดเชิงตรรกะและแบบรูป', targetCount: 50, iconType: 'logic' },
  { name: 'การเรียงลำดับขั้นตอน', targetCount: 40, iconType: 'sequence' },
  { name: 'การเขียนคำสั่งและเส้นทาง', targetCount: 50, iconType: 'path' },
  { name: 'อัลกอริทึมเบื้องต้น', targetCount: 35, iconType: 'algorithm' },
  { name: 'การแก้ปัญหา', targetCount: 30, iconType: 'problem' },
  { name: 'ข้อมูลและสารสนเทศ', targetCount: 25, iconType: 'data' },
  { name: 'ความรู้พื้นฐานคอมพิวเตอร์', targetCount: 20, iconType: 'computer' },
];

export const P4_6_CATEGORIES: { name: string; targetCount: number; iconType: QuestionIconType }[] = [
  { name: 'การคิดเชิงตรรกะและการแก้ปัญหา', targetCount: 40, iconType: 'logic' },
  { name: 'อัลกอริทึมและผังงาน', targetCount: 40, iconType: 'flowchart' },
  { name: 'การเขียนโปรแกรม', targetCount: 55, iconType: 'code' },
  { name: 'เงื่อนไขและการวนซ้ำ', targetCount: 40, iconType: 'loop' },
  { name: 'ตัวแปรและการตรวจสอบข้อผิดพลาด', targetCount: 25, iconType: 'debug' },
  { name: 'ข้อมูลและสารสนเทศ', targetCount: 20, iconType: 'data' },
  { name: 'เทคโนโลยีดิจิทัลและความปลอดภัย', targetCount: 30, iconType: 'security' },
];
