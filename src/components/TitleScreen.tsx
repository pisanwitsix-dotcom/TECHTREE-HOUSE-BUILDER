import React, { useState } from 'react';
import {
  Play,
  Shield,
  Volume2,
  VolumeX,
  Trophy,
  History,
  LogIn,
  LogOut,
  Clock,
  Layers,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  GameSettings,
  GradeLevel,
  LEVEL_LABELS,
  MatchHistoryRecord,
  PlayerProfile,
} from '../types/quiz';

interface TitleScreenProps {
  selectedLevel: GradeLevel;
  onSelectLevel: (level: GradeLevel) => void;
  playerName: string;
  onChangePlayerName: (val: string) => void;
  classroom: string;
  onChangeClassroom: (val: string) => void;
  onStartGame: () => void;
  onOpenAdmin: () => void;
  settings: GameSettings;
  muted: boolean;
  onToggleMute: () => void;
  currentUser: User | null;
  playerProfile: PlayerProfile | null;
  onGoogleLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  recentMatches: MatchHistoryRecord[];
  isLoadingQuestions: boolean;
  questionCounts: { p1_3: number; p4_6: number };
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedLevel,
  onSelectLevel,
  playerName,
  onChangePlayerName,
  classroom,
  onChangeClassroom,
  onStartGame,
  onOpenAdmin,
  settings,
  muted,
  onToggleMute,
  currentUser,
  playerProfile,
  onGoogleLogin,
  onLogout,
  recentMatches,
  isLoadingQuestions,
  questionCounts,
}) => {
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [nameError, setNameError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [imgError, setImgError] = useState<{ hero?: boolean; bg?: boolean }>({});

  const handleStart = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!playerName.trim()) {
      setNameError('กรุณากรอกชื่อผู้เข้าแข่งขันก่อนเริ่มเกม');
      return;
    }
    setNameError('');
    onStartGame();
  };

  const handlePlayerSignIn = async () => {
    setAuthBusy(true);
    try {
      await onGoogleLogin();
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-slate-950 text-slate-900 flex flex-col">
      {/* Stage Backdrop Image with Controlled Scrim */}
      {!imgError.bg ? (
        <img
          src="/src/assets/images/arena_backdrop_1796703720385.jpg"
          alt="เวทีการแข่งขัน Coding Quiz Championship"
          referrerPolicy="no-referrer"
          onError={() => setImgError((p) => ({ ...p, bg: true }))}
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
        />
      ) : null}
      <div
        className="absolute inset-0 bg-gradient-to-br from-blue-950/90 via-indigo-950/85 to-violet-950/90 pointer-events-none"
        aria-hidden="true"
      />

      {/* Minimal Game Shell Header (3 Clean Zones) */}
      <header className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <svg
            viewBox="0 0 40 40"
            className="w-9 h-9 shrink-0"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="crestGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="55%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#7C3AED" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="36" height="36" rx="10" fill="url(#crestGrad)" />
            <path
              d="M14 14L9 20L14 26M26 14L31 20L26 26M22 12L18 28"
              stroke="#FACC15"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
          <span className="font-display font-bold text-white text-base sm:text-lg tracking-tight whitespace-nowrap">
            CODING QUIZ CHAMPIONSHIP
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            {muted ? <VolumeX className="w-4 h-4 text-amber-300" /> : <Volume2 className="w-4 h-4 text-sky-300" />}
            <span className="hidden sm:inline">{muted ? 'ปิดเสียง' : 'เสียงเกม'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <History className="w-4 h-4 text-sky-300" />
            <span className="hidden sm:inline">ประวัติคะแนน</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <Shield className="w-4 h-4" />
            <span>ระบบแอดมิน</span>
          </button>
        </div>
      </header>

      {/* Main Arena Content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-4 sm:py-8 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left 7 Cols: Title, Level Selector, Competitor Setup */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <p className="text-sky-300 text-sm font-medium tracking-wide">
                การแข่งขันตอบคำถามวิชาวิทยาการคำนวณระดับประถมศึกษา · ป.1–ป.6
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white leading-tight text-balance">
                เวทีประลองทักษะ <span className="text-amber-300">Coding</span> แห่งปี
              </h1>
              <p className="text-slate-200 text-base sm:text-lg max-w-2xl leading-relaxed">
                ท้าทายความรู้ด้านตรรกะ อัลกอริทึม ผังงาน และการเขียนโปรแกรม คลังข้อสอบมาตรฐาน 500 ข้อ สุ่มชุดแข่งขันรอบละ 50 ข้อ พร้อมเฉลยละเอียดทุกข้อ
              </p>
            </div>

            {/* Player Account Strip */}
            <div className="bg-white/10 border border-white/15 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-white">
              {currentUser ? (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-sky-500/30 border border-sky-300/40 flex items-center justify-center shrink-0">
                      <UserCheck className="w-5 h-5 text-sky-200" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        บัญชีผู้เล่น: {playerProfile?.displayName || currentUser.displayName || currentUser.email}
                      </p>
                      <p className="text-xs text-sky-200 tabular-nums">
                        เล่นแล้ว {playerProfile?.totalGames ?? 0} รอบ · คะแนนสูงสุด {playerProfile?.bestScore ?? 0}/50
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    ออกจากระบบ
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-violet-500/30 border border-violet-300/40 flex items-center justify-center shrink-0">
                      <Trophy className="w-5 h-5 text-amber-300" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">บันทึกสถิติคะแนนขึ้นระบบคลาวด์</p>
                      <p className="text-xs text-slate-300">
                        เข้าสู่ระบบด้วยบัญชี Google หรือกรอกชื่อเพื่อแข่งแบบผู้เข้าแข่งขันทันที
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handlePlayerSignIn}
                    disabled={authBusy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-slate-900 hover:bg-sky-50 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4 text-blue-700" />
                    {authBusy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบผู้เล่น'}
                  </button>
                </>
              )}
            </div>

            {/* Competition Registration & Level Card */}
            <form
              onSubmit={handleStart}
              className="bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5"
            >
              {/* Competitor Name & Class */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="playerName" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    ชื่อ-นามสกุล หรือชื่อเล่นผู้เข้าแข่งขัน *
                  </label>
                  <input
                    id="playerName"
                    type="text"
                    maxLength={80}
                    value={playerName}
                    onChange={(e) => {
                      onChangePlayerName(e.target.value);
                      if (nameError) setNameError('');
                    }}
                    placeholder="เช่น ด.ช. ต้นกล้า รักโค้ดดิ้ง"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none text-slate-900 font-medium transition-colors"
                  />
                  {nameError && (
                    <p className="text-xs text-red-600 font-medium mt-1">{nameError}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="classroom" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    ชั้น / ห้องเรียน
                  </label>
                  <input
                    id="classroom"
                    type="text"
                    maxLength={40}
                    value={classroom}
                    onChange={(e) => onChangeClassroom(e.target.value)}
                    placeholder="เช่น ป.3/1"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 outline-none text-slate-900 font-medium transition-colors"
                  />
                </div>
              </div>

              {/* 2 Level Selector Cards ONLY */}
              <div>
                <p className="text-sm font-semibold text-slate-800 mb-2.5">
                  เลือกระดับการแข่งขัน (แบ่งเป็น 2 ระดับเท่านั้น)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {(['p1_3', 'p4_6'] as GradeLevel[]).map((lvl) => {
                    const isSelected = selectedLevel === lvl;
                    const isJunior = lvl === 'p1_3';
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => onSelectLevel(lvl)}
                        className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                          isSelected
                            ? isJunior
                              ? 'border-sky-600 bg-sky-50 shadow-sm'
                              : 'border-violet-600 bg-violet-50 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span
                            className={`text-xs font-bold ${
                              isJunior ? 'text-sky-700' : 'text-violet-700'
                            }`}
                          >
                            {isJunior ? 'ระดับที่ 1' : 'ระดับที่ 2'}
                          </span>
                          <span className="text-xs text-slate-500 tabular-nums">
                            คลัง {isJunior ? questionCounts.p1_3 : questionCounts.p4_6} ข้อ
                          </span>
                        </div>
                        <div className="font-display font-bold text-lg text-slate-900">
                          {LEVEL_LABELS[lvl]}
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          {isJunior
                            ? 'ตรรกะ แบบรูป ลำดับขั้นตอน คำสั่งเส้นทาง อัลกอริทึมเบื้องต้น'
                            : 'ผังงาน การเขียนโปรแกรม เงื่อนไข วนซ้ำ ตัวแปร ดีบัก และความปลอดภัย'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rules Metadata Row + Primary CTA */}
              <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-blue-600" />
                    สุ่ม {settings.questionsPerRound} ข้อ/รอบ
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600" />
                    {settings.timerEnabled
                      ? `จับเวลาข้อละ ${settings.secondsPerQuestion} วินาที`
                      : 'ไม่จำกัดเวลา'}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={isLoadingQuestions}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-blue-700 via-blue-600 to-violet-600 hover:from-blue-800 hover:to-violet-700 text-white font-display font-bold text-base sm:text-lg shadow-lg shadow-blue-700/25 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Play className="w-5 h-5 fill-current" />
                  {isLoadingQuestions ? 'กำลังจัดเตรียมข้อสอบ...' : 'เริ่มการแข่งขัน'}
                </button>
              </div>
            </form>
          </div>

          {/* Right 5 Cols: 3D Coding Robot Mascot Showcase */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="relative w-full max-w-md">
              <div className="relative rounded-3xl overflow-hidden bg-gradient-to-b from-sky-100 to-blue-50 border-4 border-white/25 shadow-2xl">
                {!imgError.hero ? (
                  <img
                    src="/src/assets/images/robot_mascot_hero_1796703720917.jpg"
                    alt="มาสคอตหุ่นยนต์ Coding 3D"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError((p) => ({ ...p, hero: true }))}
                    className="w-full aspect-square object-cover animate-float-slow"
                  />
                ) : (
                  <div className="w-full aspect-square flex flex-col items-center justify-center bg-gradient-to-br from-blue-600 via-sky-500 to-violet-600 text-white p-8 text-center">
                    <Sparkles className="w-16 h-16 text-amber-300 mb-3" />
                    <p className="font-display font-bold text-2xl">น้องบอทโค้ดดิ้ง</p>
                  </div>
                )}
              </div>

              <div className="mt-4 bg-white/10 border border-white/15 rounded-2xl px-5 py-3.5 text-center text-white">
                <p className="font-display font-semibold text-sm sm:text-base text-amber-300">
                  น้องคิวบอท (Q-Bot) ชวนประลองปัญญา!
                </p>
                <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                  กด Enter เพื่อเริ่มแข่ง · เลือกคำตอบ ก ข ค ง และกดยืนยันคำตอบ
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Match History Modal */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-modal-title"
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="history-modal-title" className="font-display font-bold text-lg text-slate-900">
                ประวัติผลการแข่งขันล่าสุด
              </h2>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-3">
              {recentMatches.length === 0 ? (
                <div className="text-center py-10 text-slate-500">
                  <Trophy className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  <p className="font-medium">ยังไม่มีประวัติการแข่งขันในเครื่องนี้</p>
                  <p className="text-xs mt-1">ลองเริ่มแข่งขันรอบแรก 50 ข้อได้เลย!</p>
                </div>
              ) : (
                recentMatches.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {m.playerName} {m.classroom ? `(${m.classroom})` : ''}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {LEVEL_LABELS[m.level]} · {m.evaluationLabel} ·{' '}
                        {new Date(m.createdAtIso).toLocaleString('th-TH')}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-display font-bold text-lg text-blue-700">
                        {m.score}/{m.totalQuestions}
                      </p>
                      <p className="text-xs text-slate-500">
                        แม่นยำ {m.accuracyPercent.toFixed(0)}% · {m.syncedToCloud ? 'บันทึกบนคลาวด์แล้ว' : 'บันทึกในเครื่อง'}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
