import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Home,
} from 'lucide-react';
import {
  GradeLevel,
  LEVEL_SHORT_LABELS,
  ShuffledQuizItem,
  THAI_OPTION_LABELS,
} from '../types/quiz';

interface ReviewScreenProps {
  level: GradeLevel;
  items: ShuffledQuizItem[];
  onBackToSummary: () => void;
  onRestartNewGame: () => void;
  onGoHome: () => void;
}

type ReviewFilter = 'all' | 'correct' | 'wrong';

export const ReviewScreen: React.FC<ReviewScreenProps> = ({
  level,
  items,
  onBackToSummary,
  onRestartNewGame,
  onGoHome,
}) => {
  const [filter, setFilter] = useState<ReviewFilter>('all');

  const correctTotal = items.filter(
    (item) => item.selectedShuffledIndex === item.shuffledCorrectIndex
  ).length;
  const wrongTotal = items.length - correctTotal;

  const filtered = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      const isRight = item.selectedShuffledIndex === item.shuffledCorrectIndex;
      if (filter === 'correct') return isRight;
      if (filter === 'wrong') return !isRight;
      return true;
    });

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToSummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              กลับหน้าสรุปผล
            </button>
            <div>
              <h1 className="font-display font-bold text-lg text-slate-900">
                เฉลยข้อสอบทั้ง {items.length} ข้อ
              </h1>
              <p className="text-xs text-slate-500">{LEVEL_SHORT_LABELS[level]}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRestartNewGame}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              เริ่มเกมใหม่
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
            >
              <Home className="w-4 h-4" />
              หน้าหลัก
            </button>
          </div>
        </div>
      </header>

      {/* Filter Tabs & Question List */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 w-fit">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer tabular-nums ${
              filter === 'all' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            ทั้งหมด ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('correct')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer tabular-nums ${
              filter === 'correct'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            ตอบถูก ({correctTotal})
          </button>
          <button
            type="button"
            onClick={() => setFilter('wrong')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer tabular-nums ${
              filter === 'wrong' ? 'bg-red-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            ตอบผิด/หมดเวลา ({wrongTotal})
          </button>
        </div>

        <div className="space-y-4">
          {filtered.map(({ item, idx }) => {
            const isRight = item.selectedShuffledIndex === item.shuffledCorrectIndex;
            const userOptText =
              item.selectedShuffledIndex !== null
                ? `${THAI_OPTION_LABELS[item.selectedShuffledIndex]}. ${
                    item.shuffledOptions[item.selectedShuffledIndex]
                  }`
                : item.timedOut
                ? 'หมดเวลา (ไม่ได้เลือกคำตอบ)'
                : 'ไม่ได้เลือกคำตอบ';

            const correctOptText = `${THAI_OPTION_LABELS[item.shuffledCorrectIndex]}. ${
              item.shuffledOptions[item.shuffledCorrectIndex]
            }`;

            return (
              <article
                key={item.question.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="text-xs sm:text-sm text-slate-500 font-medium tabular-nums">
                    ข้อที่ {idx + 1} · {item.question.category}
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${
                      isRight ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {isRight ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        ตอบถูก (+1 คะแนน)
                      </>
                    ) : item.timedOut ? (
                      <>
                        <Clock className="w-4 h-4" />
                        หมดเวลา (0 คะแนน)
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4" />
                        ตอบผิด (0 คะแนน)
                      </>
                    )}
                  </div>
                </div>

                <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 whitespace-pre-line">
                  {item.question.questionText}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div
                    className={`p-3.5 rounded-xl border ${
                      isRight
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-red-50 border-red-200 text-red-950'
                    }`}
                  >
                    <p className="text-xs font-semibold opacity-75 mb-0.5">คำตอบที่คุณเลือก</p>
                    <p className="font-medium">{userOptText}</p>
                  </div>

                  <div className="p-3.5 rounded-xl border bg-blue-50 border-blue-200 text-blue-950">
                    <p className="text-xs font-semibold opacity-75 mb-0.5">คำตอบที่ถูกต้อง</p>
                    <p className="font-semibold">{correctOptText}</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 leading-relaxed">
                  <span className="font-semibold text-slate-900">คำอธิบายเหตุผล: </span>
                  {item.question.explanation}
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
};
