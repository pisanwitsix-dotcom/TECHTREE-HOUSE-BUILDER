import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Check,
  Volume2,
  VolumeX,
  Home,
  Award,
} from 'lucide-react';
import {
  GameSettings,
  GradeLevel,
  LEVEL_SHORT_LABELS,
  ShuffledQuizItem,
  THAI_OPTION_LABELS,
} from '../types/quiz';
import { QuestionIcon } from './QuestionIcon';
import { soundFX } from '../utils/sound';

interface QuizPlayScreenProps {
  level: GradeLevel;
  playerName: string;
  items: ShuffledQuizItem[];
  currentIndex: number;
  settings: GameSettings;
  muted: boolean;
  onToggleMute: () => void;
  onConfirmAnswer: (index: number, selectedOption: number, timeSpent: number) => void;
  onTimeoutQuestion: (index: number, timeSpent: number) => void;
  onNextQuestion: () => void;
  onAbortToHome: () => void;
}

export const QuizPlayScreen: React.FC<QuizPlayScreenProps> = ({
  level,
  playerName,
  items,
  currentIndex,
  settings,
  muted,
  onToggleMute,
  onConfirmAnswer,
  onTimeoutQuestion,
  onNextQuestion,
  onAbortToHome,
}) => {
  const currentItem = items[currentIndex];
  const [pendingOption, setPendingOption] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(settings.secondsPerQuestion);
  const [shakeWrong, setShakeWrong] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);

  const timeoutHandledRef = useRef(false);
  const questionStartRef = useRef<number>(Date.now());

  const totalQuestions = items.length;
  const currentScore = items.reduce((acc, item) => {
    if (item.confirmed && item.selectedShuffledIndex === item.shuffledCorrectIndex) {
      return acc + 1;
    }
    return acc;
  }, 0);

  // Reset per-question state cleanly on question transition
  useEffect(() => {
    setPendingOption(null);
    setSecondsLeft(settings.secondsPerQuestion);
    setShakeWrong(false);
    timeoutHandledRef.current = false;
    questionStartRef.current = Date.now();
  }, [currentIndex, settings.secondsPerQuestion]);

  // Per-question countdown timer (only active while unconfirmed and timerEnabled)
  useEffect(() => {
    if (!settings.timerEnabled || !currentItem || currentItem.confirmed) {
      return;
    }

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          if (!timeoutHandledRef.current) {
            timeoutHandledRef.current = true;
            soundFX.playWrong();
            const spent = Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000));
            onTimeoutQuestion(currentIndex, spent);
          }
          return 0;
        }
        if (prev <= 6) {
          soundFX.playTickWarn();
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [currentIndex, currentItem, settings.timerEnabled, onTimeoutQuestion]);

  if (!currentItem) return null;

  const isConfirmed = currentItem.confirmed;
  const isCorrect =
    isConfirmed && currentItem.selectedShuffledIndex === currentItem.shuffledCorrectIndex;
  const progressPct = ((currentIndex + (isConfirmed ? 1 : 0)) / totalQuestions) * 100;
  const timerPct = settings.timerEnabled
    ? Math.max(0, (secondsLeft / settings.secondsPerQuestion) * 100)
    : 100;

  const handleSelectOption = (optIdx: number) => {
    // Locked once confirmed — prevent changing answer or answering same question twice
    if (isConfirmed) return;
    soundFX.playClick();
    setPendingOption(optIdx);
  };

  const handleConfirm = () => {
    if (isConfirmed || pendingOption === null) return;
    const spent = Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000));
    const right = pendingOption === currentItem.shuffledCorrectIndex;
    if (right) {
      soundFX.playCorrect();
    } else {
      soundFX.playWrong();
      setShakeWrong(true);
      window.setTimeout(() => setShakeWrong(false), 450);
    }
    onConfirmAnswer(currentIndex, pendingOption, spent);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Competition HUD */}
      <header className="bg-gradient-to-r from-blue-800 via-blue-700 to-violet-700 text-white shadow-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setConfirmExit(true)}
              aria-label="กลับหน้าหลัก"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors cursor-pointer shrink-0"
            >
              <Home className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-base tracking-tight truncate">
                CODING QUIZ CHAMPIONSHIP
              </div>
              <div className="text-xs text-sky-200 truncate">
                {LEVEL_SHORT_LABELS[level]} · ผู้แข่งขัน: {playerName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5 tabular-nums shrink-0">
            <div className="text-right">
              <div className="text-[11px] text-sky-200">ข้อที่</div>
              <div className="font-display font-bold text-base sm:text-lg">
                ข้อ {currentIndex + 1}/{totalQuestions}
              </div>
            </div>

            <div className="h-7 w-px bg-white/20" aria-hidden="true" />

            <div className="text-right">
              <div className="text-[11px] text-sky-200">คะแนนสะสม</div>
              <div className="font-display font-bold text-base sm:text-lg text-amber-300 flex items-center gap-1">
                <Award className="w-4 h-4" />
                {currentScore}
              </div>
            </div>

            {settings.timerEnabled && (
              <>
                <div className="h-7 w-px bg-white/20" aria-hidden="true" />
                <div
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-display font-bold text-base sm:text-lg ${
                    secondsLeft <= 5 && !isConfirmed
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'bg-white/15 text-white'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>{secondsLeft} วินาที</span>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-amber-300" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Overall Quiz Progress Bar */}
        <div className="w-full h-2 bg-blue-950/60">
          <div
            className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Main Question Stage */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col justify-center">
        {/* Per-question Timer Bar */}
        {settings.timerEnabled && (
          <div className="mb-4">
            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  secondsLeft <= 5
                    ? 'bg-red-500'
                    : secondsLeft <= 12
                    ? 'bg-amber-500'
                    : 'bg-sky-500'
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>
          </div>
        )}

        <div
          className={`bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8 space-y-6 ${
            shakeWrong ? 'animate-shake-x' : ''
          }`}
        >
          {/* Question Category Kicker */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center shrink-0">
                <QuestionIcon type={currentItem.question.iconType} className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 font-medium">หมวดหมู่คำถาม</p>
                <p className="text-sm sm:text-base font-bold text-slate-800 truncate">
                  {currentItem.question.category}
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
              {currentItem.question.difficulty === 'hard'
                ? 'ระดับวิเคราะห์'
                : currentItem.question.difficulty === 'medium'
                ? 'ระดับเข้าใจ'
                : 'ระดับพื้นฐาน'}
            </span>
          </div>

          {/* Large Readable Question Text */}
          <div className="space-y-2">
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 leading-relaxed whitespace-pre-line">
              {currentItem.question.questionText}
            </h2>
          </div>

          {/* 4 Option Buttons (ก ข ค ง) */}
          <div className="grid grid-cols-1 gap-3.5">
            {currentItem.shuffledOptions.map((optionText, idx) => {
              const label = THAI_OPTION_LABELS[idx];
              const isSelectedPending = !isConfirmed && pendingOption === idx;
              const isUserChoice = isConfirmed && currentItem.selectedShuffledIndex === idx;
              const isRightOption = isConfirmed && currentItem.shuffledCorrectIndex === idx;

              let buttonStyle =
                'border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-400 text-slate-900';
              let badgeStyle = 'bg-white border border-slate-300 text-slate-700';

              if (isSelectedPending) {
                buttonStyle = 'border-blue-600 bg-blue-50 text-blue-950 shadow-sm';
                badgeStyle = 'bg-blue-600 border-blue-600 text-white';
              } else if (isConfirmed) {
                if (isRightOption) {
                  buttonStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                  badgeStyle = 'bg-emerald-600 border-emerald-600 text-white';
                } else if (isUserChoice && !isRightOption) {
                  buttonStyle = 'border-red-500 bg-red-50 text-red-950';
                  badgeStyle = 'bg-red-600 border-red-600 text-white';
                } else {
                  buttonStyle = 'border-slate-200 bg-slate-50/70 text-slate-500 opacity-75';
                  badgeStyle = 'bg-slate-200 border-slate-300 text-slate-500';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isConfirmed}
                  onClick={() => handleSelectOption(idx)}
                  className={`w-full min-h-[56px] p-4 rounded-2xl border-2 text-left flex items-center gap-4 transition-all ${
                    isConfirmed ? 'cursor-default' : 'cursor-pointer active:scale-[0.995]'
                  } ${buttonStyle}`}
                >
                  <span
                    className={`w-10 h-10 rounded-xl font-display font-bold text-lg flex items-center justify-center shrink-0 transition-colors ${badgeStyle}`}
                  >
                    {label}
                  </span>
                  <span className="flex-1 text-base sm:text-lg font-medium leading-snug">
                    {optionText}
                  </span>
                  {isConfirmed && isRightOption && (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                  )}
                  {isConfirmed && isUserChoice && !isRightOption && (
                    <XCircle className="w-6 h-6 text-red-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant Answer Feedback & Explanation after Confirm */}
          {isConfirmed && (
            <div
              className={`p-4 sm:p-5 rounded-2xl border ${
                isCorrect
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-center gap-2 font-display font-bold text-base mb-1">
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>ถูกต้อง! +1 คะแนน</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-red-600" />
                    <span>
                      คำตอบที่ถูกต้องคือข้อ {THAI_OPTION_LABELS[currentItem.shuffledCorrectIndex]}
                    </span>
                  </>
                )}
              </div>
              <p className="text-sm leading-relaxed text-slate-700">
                {currentItem.question.explanation}
              </p>
            </div>
          )}

          {/* Action Bar: Confirm Answer & Next Question */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
            <p className="text-xs sm:text-sm text-slate-500">
              {!isConfirmed
                ? 'เลือกตัวเลือก ก–ง แล้วกดปุ่ม "ยืนยันคำตอบ" (เมื่อยืนยันแล้วจะเปลี่ยนคำตอบไม่ได้)'
                : 'คำตอบถูกบันทึกแล้ว กด "ข้อต่อไป" เพื่อดำเนินการต่อ'}
            </p>

            <div className="flex items-center gap-3 ml-auto">
              <button
                type="button"
                disabled={isConfirmed || pendingOption === null}
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shadow-sm"
              >
                <Check className="w-5 h-5" />
                ยืนยันคำตอบ
              </button>

              <button
                type="button"
                disabled={!isConfirmed}
                onClick={() => {
                  soundFX.playClick();
                  onNextQuestion();
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-display font-bold text-base transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shadow-sm"
              >
                <span>
                  {currentIndex + 1 >= totalQuestions ? 'ดูสรุปผลการแข่งขัน' : 'ข้อต่อไป'}
                </span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Confirm Exit Modal */}
      {confirmExit && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-display font-bold text-lg text-slate-900">
              ยืนยันการออกจากรอบการแข่งขัน?
            </h3>
            <p className="text-sm text-slate-600">
              หากกลับหน้าหลักตอนนี้ คะแนนของรอบปัจจุบันจะไม่ถูกบันทึก
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm cursor-pointer"
              >
                แข่งขันต่อ
              </button>
              <button
                type="button"
                onClick={onAbortToHome}
                className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm cursor-pointer"
              >
                กลับหน้าหลัก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
