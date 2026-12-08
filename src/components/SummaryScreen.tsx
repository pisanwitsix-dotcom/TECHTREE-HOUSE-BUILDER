import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Trophy,
  CheckCircle2,
  XCircle,
  Clock,
  BookOpen,
  RotateCcw,
  Home,
  CloudUpload,
  Check,
  Award,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { LEVEL_LABELS, MatchHistoryRecord } from '../types/quiz';
import { getEvaluationLabel } from '../data/questionBank';
import { soundFX } from '../utils/sound';

interface SummaryScreenProps {
  matchRecord: MatchHistoryRecord;
  currentUser: User | null;
  onSyncMatchToCloud: () => Promise<void>;
  onOpenReview: () => void;
  onRestartNewGame: () => void;
  onGoHome: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins} นาที ${secs} วินาที`;
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  matchRecord,
  currentUser,
  onSyncMatchToCloud,
  onOpenReview,
  onRestartNewGame,
  onGoHome,
}) => {
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const evalInfo = getEvaluationLabel(matchRecord.score, matchRecord.totalQuestions);

  useEffect(() => {
    soundFX.playFinish();
    try {
      confetti({
        particleCount: 85,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#2563EB', '#0EA5E9', '#FACC15', '#7C3AED'],
      });
    } catch {
      // ignore if reduced motion or headless
    }
  }, []);

  const handleCloudSync = async () => {
    setSyncing(true);
    setSyncError('');
    try {
      await onSyncMatchToCloud();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกขึ้นคลาวด์ได้');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-indigo-900 to-violet-900 py-8 px-4 sm:px-6 flex items-center justify-center">
      <div className="max-w-4xl w-full bg-white rounded-3xl shadow-2xl border border-white/20 overflow-hidden">
        {/* Top Championship Banner */}
        <div className="bg-gradient-to-r from-blue-700 via-sky-600 to-violet-600 px-6 sm:px-10 py-6 text-white flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center sm:text-left">
            <p className="text-sky-100 text-xs sm:text-sm font-medium">
              CODING QUIZ CHAMPIONSHIP · สรุปผลการแข่งขัน
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-white">
              ผลการประเมิน: <span className="text-amber-300">{evalInfo.label}</span>
            </h1>
            <p className="text-sky-100 text-sm max-w-xl">{evalInfo.subtitle}</p>
          </div>

          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-white border-4 border-amber-300 shrink-0 shadow-lg">
            {!imgFailed ? (
              <img
                src="/src/assets/images/robot_mascot_celebrate_1796703720203.jpg"
                alt="หุ่นยนต์เฉลิมฉลองผลการแข่งขัน"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-blue-50 text-blue-700">
                <Trophy className="w-12 h-12" />
              </div>
            )}
          </div>
        </div>

        {/* Main Score & Metrics */}
        <div className="p-6 sm:p-10 space-y-6">
          {/* Competitor Info Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 text-sm text-slate-600">
            <div>
              <span className="font-semibold text-slate-900">{matchRecord.playerName}</span>
              {matchRecord.classroom ? ` (${matchRecord.classroom})` : ''} ·{' '}
              {LEVEL_LABELS[matchRecord.level]}
            </div>
            <div className="tabular-nums">
              วันที่แข่งขัน: {new Date(matchRecord.createdAtIso).toLocaleString('th-TH')}
            </div>
          </div>

          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="p-4 sm:p-5 rounded-2xl bg-blue-50 border border-blue-100">
              <div className="flex items-center gap-2 text-blue-700 text-xs sm:text-sm font-semibold mb-1">
                <Award className="w-4 h-4" />
                คะแนนที่ได้รับ
              </div>
              <div className="font-display font-extrabold text-3xl text-blue-900">
                {matchRecord.score}
                <span className="text-base font-semibold text-blue-600">
                  /{matchRecord.totalQuestions}
                </span>
              </div>
              <div className="text-xs text-blue-700 mt-1">
                ความถูกต้อง {matchRecord.accuracyPercent.toFixed(1)}%
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50 border border-emerald-100">
              <div className="flex items-center gap-2 text-emerald-700 text-xs sm:text-sm font-semibold mb-1">
                <CheckCircle2 className="w-4 h-4" />
                ตอบถูก
              </div>
              <div className="font-display font-extrabold text-3xl text-emerald-900">
                {matchRecord.correctCount}
                <span className="text-base font-semibold text-emerald-700"> ข้อ</span>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-red-50 border border-red-100">
              <div className="flex items-center gap-2 text-red-700 text-xs sm:text-sm font-semibold mb-1">
                <XCircle className="w-4 h-4" />
                ตอบผิด / หมดเวลา
              </div>
              <div className="font-display font-extrabold text-3xl text-red-900">
                {matchRecord.wrongCount}
                <span className="text-base font-semibold text-red-700"> ข้อ</span>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-violet-50 border border-violet-100">
              <div className="flex items-center gap-2 text-violet-700 text-xs sm:text-sm font-semibold mb-1">
                <Clock className="w-4 h-4" />
                เวลาที่ใช้ทั้งหมด
              </div>
              <div className="font-display font-bold text-lg sm:text-xl text-violet-900 mt-1">
                {formatDuration(matchRecord.elapsedSeconds)}
              </div>
            </div>
          </div>

          {/* Cloud Sync Banner */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            {matchRecord.syncedToCloud ? (
              <div className="flex items-center gap-2 text-emerald-700 text-sm font-semibold">
                <Check className="w-5 h-5" />
                บันทึกผลการแข่งขันและคะแนนลงฐานข้อมูล Firebase Firestore เรียบร้อยแล้ว
              </div>
            ) : (
              <>
                <div className="text-sm text-slate-700">
                  {currentUser
                    ? 'ยังไม่ได้อัปโหลดรอบนี้ขึ้นฐานข้อมูลคลาวด์'
                    : 'คะแนนถูกบันทึกในเครื่องแล้ว เข้าสู่ระบบ Google เพื่อบันทึกคะแนนขึ้นฐานข้อมูลโรงเรียน'}
                </div>
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleCloudSync}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  <CloudUpload className="w-4 h-4" />
                  {syncing
                    ? 'กำลังบันทึก...'
                    : currentUser
                    ? 'บันทึกคะแนนขึ้นคลาวด์'
                    : 'เข้าสู่ระบบและบันทึกคะแนน'}
                </button>
              </>
            )}
            {syncError && <p className="w-full text-xs text-red-600">{syncError}</p>}
          </div>

          {/* Required Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
            <button
              type="button"
              onClick={onOpenReview}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-display font-bold text-base transition-colors cursor-pointer shadow-sm"
            >
              <BookOpen className="w-5 h-5" />
              ดูเฉลยทั้งหมด
            </button>

            <button
              type="button"
              onClick={onRestartNewGame}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer shadow-sm"
            >
              <RotateCcw className="w-5 h-5" />
              เริ่มเกมใหม่
            </button>

            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-display font-bold text-base transition-colors cursor-pointer"
            >
              <Home className="w-5 h-5" />
              กลับหน้าหลัก
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
