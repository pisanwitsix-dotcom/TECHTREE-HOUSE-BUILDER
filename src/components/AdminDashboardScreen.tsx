import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shield,
  Plus,
  Search,
  Edit3,
  Trash2,
  Download,
  Upload,
  CloudUpload,
  Settings as SettingsIcon,
  History,
  Database,
  LogOut,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Users,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AdminUser,
  GameSettings,
  GradeLevel,
  LEVEL_SHORT_LABELS,
  MatchHistoryRecord,
  P1_3_CATEGORIES,
  P4_6_CATEGORIES,
  QuestionDifficulty,
  QuestionIconType,
  QuizQuestion,
  THAI_OPTION_LABELS,
} from '../types/quiz';
import {
  createQuestionAdmin,
  deleteQuestionAdmin,
  importQuestionsBatchAdmin,
  listAdmins,
  loadAllQuestionsAdmin,
  loadMatchHistoryAdmin,
  saveGameSettings,
  seedMissingDefaultQuestions,
  updateQuestionAdmin,
} from '../services/firestoreService';
import {
  exportQuestionsToCsv,
  exportQuestionsToJson,
  exportScoresToCsv,
  parseImportedQuestionsFile,
} from '../utils/csvHelpers';
import { doc, serverTimestamp, setDoc, deleteDoc } from 'firebase/firestore';
import { BOOTSTRAPPED_ADMIN_EMAIL, db } from '../lib/firebase';

interface AdminDashboardScreenProps {
  currentUser: User;
  settings: GameSettings;
  onSettingsUpdated: (next: GameSettings) => void;
  onQuestionsChanged: () => void;
  onBackToHome: () => void;
  onLogout: () => Promise<void>;
}

type AdminTab = 'questions' | 'scores' | 'settings' | 'admins';

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  currentUser,
  settings,
  onSettingsUpdated,
  onQuestionsChanged,
  onBackToHome,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('questions');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [matchRecords, setMatchRecords] = useState<MatchHistoryRecord[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | GradeLevel>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [scoreLevelFilter, setScoreLevelFilter] = useState<'all' | GradeLevel>('all');
  const [scoreSearch, setScoreSearch] = useState('');

  // Seeding & Import
  const [seedingProgress, setSeedingProgress] = useState<{ written: number; total: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Toast Notification
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Question Modal (Create / Edit)
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(null);
  const [isNewQuestion, setIsNewQuestion] = useState(false);
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<QuizQuestion | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Settings form state
  const [timerEnabled, setTimerEnabled] = useState(settings.timerEnabled);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(settings.secondsPerQuestion);
  const [questionsPerRound, setQuestionsPerRound] = useState(settings.questionsPerRound);
  const [savingSettings, setSavingSettings] = useState(false);

  // Add Admin form state
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const refreshAllAdminData = async () => {
    setLoadingData(true);
    try {
      const [qs, history, adminList] = await Promise.all([
        loadAllQuestionsAdmin(),
        loadMatchHistoryAdmin(),
        listAdmins(),
      ]);
      setQuestions(qs);
      setMatchRecords(history);
      setAdmins(adminList);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'โหลดข้อมูลแอดมินไม่สำเร็จ');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    refreshAllAdminData();
  }, []);

  useEffect(() => {
    setTimerEnabled(settings.timerEnabled);
    setSecondsPerQuestion(settings.secondsPerQuestion);
    setQuestionsPerRound(settings.questionsPerRound);
  }, [settings]);

  const counts = useMemo(() => {
    const p13 = questions.filter((q) => q.level === 'p1_3').length;
    const p46 = questions.filter((q) => q.level === 'p4_6').length;
    return { total: questions.length, p13, p46 };
  }, [questions]);

  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    const list = levelFilter === 'all' ? questions : questions.filter((q) => q.level === levelFilter);
    list.forEach((q) => cats.add(q.category));
    if (levelFilter === 'p1_3') P1_3_CATEGORIES.forEach((c) => cats.add(c.name));
    if (levelFilter === 'p4_6') P4_6_CATEGORIES.forEach((c) => cats.add(c.name));
    return Array.from(cats);
  }, [questions, levelFilter]);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((q) => {
      if (levelFilter !== 'all' && q.level !== levelFilter) return false;
      if (categoryFilter !== 'all' && q.category !== categoryFilter) return false;
      if (qLower) {
        const hay = `${q.id} ${q.questionText} ${q.category} ${q.options.join(' ')}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [questions, levelFilter, categoryFilter, searchQuery]);

  const filteredScores = useMemo(() => {
    const qLower = scoreSearch.trim().toLowerCase();
    return matchRecords.filter((r) => {
      if (scoreLevelFilter !== 'all' && r.level !== scoreLevelFilter) return false;
      if (qLower) {
        const hay = `${r.playerName} ${r.classroom || ''} ${r.evaluationLabel}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [matchRecords, scoreLevelFilter, scoreSearch]);

  const handleSeed500 = async () => {
    setSeedingProgress({ written: 0, total: 500 });
    try {
      const res = await seedMissingDefaultQuestions(currentUser.uid, (written, total) => {
        setSeedingProgress({ written, total });
      });
      await refreshAllAdminData();
      onQuestionsChanged();
      if (res.added === 0) {
        showToast('success', 'คลังข้อสอบมาตรฐานทั้ง 500 ข้ออยู่ในฐานข้อมูลครบถ้วนแล้ว');
      } else {
        showToast(
          'success',
          `ซิงค์ข้อสอบมาตรฐานเพิ่มเข้าฐานข้อมูลสำเร็จ ${res.added} ข้อ (คงข้อมูลเดิม ${res.skipped} ข้อ)`
        );
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'ซิงค์ข้อสอบไม่สำเร็จ');
    } finally {
      setSeedingProgress(null);
    }
  };

  const openNewQuestionModal = () => {
    const defaultLevel: GradeLevel = levelFilter === 'p4_6' ? 'p4_6' : 'p1_3';
    const defaultCat =
      defaultLevel === 'p1_3' ? P1_3_CATEGORIES[0].name : P4_6_CATEGORIES[0].name;
    setIsNewQuestion(true);
    setEditingQuestion({
      id: `custom_${defaultLevel}_${Date.now()}`,
      level: defaultLevel,
      category: defaultCat,
      questionText: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
      iconType: defaultLevel === 'p1_3' ? 'logic' : 'code',
      difficulty: 'medium',
      active: true,
    });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuestion) return;
    if (!editingQuestion.questionText.trim()) {
      showToast('error', 'กรุณากรอกโจทย์คำถาม');
      return;
    }
    if (editingQuestion.options.some((o) => !o.trim())) {
      showToast('error', 'กรุณากรอกตัวเลือกให้ครบทั้ง 4 ข้อ (ก ข ค ง)');
      return;
    }
    if (!editingQuestion.explanation.trim()) {
      showToast('error', 'กรุณากรอกคำอธิบายเฉลย');
      return;
    }

    setSavingQuestion(true);
    try {
      if (isNewQuestion) {
        const saved = await createQuestionAdmin(editingQuestion, currentUser.uid);
        setQuestions((prev) => [saved, ...prev]);
        showToast('success', 'เพิ่มข้อสอบใหม่ลงฐานข้อมูลเรียบร้อยแล้ว');
      } else {
        const updated = await updateQuestionAdmin(editingQuestion, currentUser.uid);
        setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
        showToast('success', 'บันทึกการแก้ไขข้อสอบเรียบร้อยแล้ว');
      }
      setEditingQuestion(null);
      onQuestionsChanged();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'บันทึกข้อสอบไม่สำเร็จ');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteQuestionAdmin(deleteTarget.id);
      setQuestions((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      setDeleteTarget(null);
      onQuestionsChanged();
      showToast('success', 'ลบข้อสอบออกจากฐานข้อมูลเรียบร้อยแล้ว');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'ลบข้อสอบไม่สำเร็จ');
    } finally {
      setDeleting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedQuestionsFile(file.name, text);
      const count = await importQuestionsBatchAdmin(parsed, currentUser.uid);
      await refreshAllAdminData();
      onQuestionsChanged();
      showToast('success', `นำเข้าและบันทึกข้อสอบจำนวน ${count} ข้อลง Firestore สำเร็จ`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'นำเข้าไฟล์ไม่สำเร็จ');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const next: GameSettings = {
        timerEnabled,
        secondsPerQuestion: Math.min(300, Math.max(5, Number(secondsPerQuestion) || 30)),
        questionsPerRound: Math.min(50, Math.max(1, Number(questionsPerRound) || 50)),
      };
      await saveGameSettings(next, currentUser.uid);
      onSettingsUpdated(next);
      showToast('success', 'บันทึกการตั้งค่าเกมและการจับเวลาเรียบร้อยแล้ว');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'บันทึกการตั้งค่าไม่สำเร็จ');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminEmail.trim() || !newAdminName.trim()) {
      showToast('error', 'กรุณากรอก UID, อีเมล และชื่อผู้ดูแลระบบให้ครบ');
      return;
    }
    try {
      const uid = newAdminUid.trim();
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email: newAdminEmail.trim(),
        displayName: newAdminName.trim(),
        role: 'admin',
        createdAt: serverTimestamp(),
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      await refreshAllAdminData();
      showToast('success', 'เพิ่มสิทธิ์ผู้ดูแลระบบเรียบร้อยแล้ว');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'ไม่สามารถเพิ่มแอดมินได้');
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    try {
      await deleteDoc(doc(db, 'admins', uid));
      setAdmins((prev) => prev.filter((a) => a.uid !== uid));
      showToast('success', 'ลบสิทธิ์ผู้ดูแลระบบแล้ว');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'ไม่สามารถลบสิทธิ์แอดมินได้');
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      {/* Admin Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display font-bold text-lg">
                ระบบจัดการแอดมิน · CODING QUIZ CHAMPIONSHIP
              </h1>
              <p className="text-xs text-slate-300">
                ผู้ดูแล: {currentUser.displayName || currentUser.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              หน้าหลักเกม
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md">
          <div
            className={`px-5 py-3.5 rounded-2xl shadow-xl border flex items-center gap-2.5 text-sm font-semibold ${
              toast.type === 'success'
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-red-600 border-red-500 text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Top KPI Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-xs font-medium text-slate-500">ข้อสอบในฐานข้อมูล (Cloud)</p>
            <p className="font-display font-extrabold text-3xl text-blue-700 mt-1">
              {counts.total} <span className="text-sm font-medium text-slate-500">ข้อ</span>
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-xs font-medium text-slate-500">ระดับ ป.1–ป.3</p>
            <p className="font-display font-extrabold text-3xl text-sky-600 mt-1">
              {counts.p13} <span className="text-sm font-medium text-slate-500">ข้อ</span>
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-xs font-medium text-slate-500">ระดับ ป.4–ป.6</p>
            <p className="font-display font-extrabold text-3xl text-violet-600 mt-1">
              {counts.p46} <span className="text-sm font-medium text-slate-500">ข้อ</span>
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-xs font-medium text-slate-500">ประวัติการแข่งขันที่บันทึก</p>
            <p className="font-display font-extrabold text-3xl text-amber-600 mt-1">
              {matchRecords.length} <span className="text-sm font-medium text-slate-500">รอบ</span>
            </p>
          </div>
        </div>

        {/* Cloud Seed & Backup Utility Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900">
              ฐานข้อมูลคลังข้อสอบ 500 ข้อและระบบสำรองข้อมูล (Firebase Firestore)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {counts.total < 500
                ? 'กดปุ่มซิงค์เพื่อนำเข้าคลังข้อสอบมาตรฐาน 500 ข้อลงฐานข้อมูลจริง (ไม่เขียนทับข้อสอบที่คุณแก้ไขไว้)'
                : 'คลังข้อสอบในฐานข้อมูลพร้อมใช้งานครบถ้วน สามารถส่งออกสำรองหรือนำเข้าเพิ่มเติมได้ตลอดเวลา'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={seedingProgress !== null}
              onClick={handleSeed500}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              <CloudUpload className="w-4 h-4" />
              {seedingProgress
                ? `กำลังซิงค์ (${seedingProgress.written}/${seedingProgress.total})...`
                : 'ซิงค์คลัง 500 ข้อลง Cloud'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.csv"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              นำเข้า JSON/CSV
            </button>

            <button
              type="button"
              onClick={() => exportQuestionsToJson(questions)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              ส่งออก JSON
            </button>

            <button
              type="button"
              onClick={() => exportQuestionsToCsv(questions)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              ส่งออก CSV
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
              activeTab === 'questions' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Database className="w-4 h-4" />
            จัดการคลังข้อสอบ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('scores')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
              activeTab === 'scores' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="w-4 h-4" />
            ประวัติการแข่งขันและคะแนน
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
              activeTab === 'settings' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <SettingsIcon className="w-4 h-4" />
            ตั้งค่าเวลาและเกม
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('admins')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
              activeTab === 'admins' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            บัญชีผู้ดูแลระบบ
          </button>
        </div>

        {/* TAB 1: QUESTION BANK CRUD */}
        {activeTab === 'questions' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาคำถาม ตัวเลือก หรือรหัสข้อสอบ..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-sm"
                  />
                </div>

                <select
                  value={levelFilter}
                  onChange={(e) => {
                    setLevelFilter(e.target.value as 'all' | GradeLevel);
                    setCategoryFilter('all');
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm font-medium"
                >
                  <option value="all">ทุกระดับชั้น</option>
                  <option value="p1_3">ระดับ ป.1–ป.3</option>
                  <option value="p4_6">ระดับ ป.4–ป.6</option>
                </select>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm font-medium max-w-xs"
                >
                  <option value="all">ทุกหมวดหมู่</option>
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={openNewQuestionModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                เพิ่มข้อสอบใหม่
              </button>
            </div>

            <div className="text-xs text-slate-500 tabular-nums">
              แสดงผล {filteredQuestions.length} จาก {questions.length} ข้อในฐานข้อมูล
            </div>

            {loadingData ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                กำลังโหลดข้อมูลข้อสอบจาก Firestore...
              </div>
            ) : filteredQuestions.length === 0 ? (
              <div className="py-12 text-center text-slate-500 space-y-2">
                <p className="font-semibold text-slate-700">
                  ไม่พบข้อสอบที่ตรงกับเงื่อนไข หรือยังไม่ได้ซิงค์คลัง 500 ข้อลง Cloud
                </p>
                <p className="text-xs">
                  กดปุ่ม "ซิงค์คลัง 500 ข้อลง Cloud" ด้านบนเพื่อนำเข้าข้อสอบทั้งหมดลงฐานข้อมูล
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[650px] overflow-y-auto pr-1">
                {filteredQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="text-xs text-slate-500 font-medium">
                        {LEVEL_SHORT_LABELS[q.level]} · {q.category} · รหัส {q.id}
                        {!q.active ? ' · (ปิดใช้งาน)' : ''}
                      </div>
                      <p className="font-semibold text-slate-900 text-sm sm:text-base whitespace-pre-line">
                        {q.questionText}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-xs text-slate-600">
                        {q.options.map((opt, idx) => (
                          <div
                            key={idx}
                            className={`px-2.5 py-1 rounded-lg ${
                              idx === q.correctIndex
                                ? 'bg-emerald-100 text-emerald-900 font-semibold'
                                : 'bg-white border border-slate-200'
                            }`}
                          >
                            {THAI_OPTION_LABELS[idx]}. {opt}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewQuestion(false);
                          setEditingQuestion({ ...q, options: [...q.options] as [string, string, string, string] });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(q)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        ลบ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MATCH HISTORY & PLAYER SCORES */}
        {activeTab === 'scores' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={scoreSearch}
                    onChange={(e) => setScoreSearch(e.target.value)}
                    placeholder="ค้นหาชื่อผู้เล่นหรือห้องเรียน..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm"
                  />
                </div>
                <select
                  value={scoreLevelFilter}
                  onChange={(e) => setScoreLevelFilter(e.target.value as 'all' | GradeLevel)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm font-medium"
                >
                  <option value="all">ทุกระดับการแข่งขัน</option>
                  <option value="p1_3">ระดับ ป.1–ป.3</option>
                  <option value="p4_6">ระดับ ป.4–ป.6</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => exportScoresToCsv(filteredScores)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                ส่งออกคะแนน CSV
              </button>
            </div>

            {filteredScores.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                ยังไม่มีประวัติการแข่งขันที่บันทึกบน Firestore
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-xs">
                      <th className="py-3 pr-4">ผู้เข้าแข่งขัน</th>
                      <th className="py-3 pr-4">ระดับ</th>
                      <th className="py-3 pr-4">คะแนน</th>
                      <th className="py-3 pr-4">ถูก / ผิด</th>
                      <th className="py-3 pr-4">ความแม่นยำ</th>
                      <th className="py-3 pr-4">ผลการประเมิน</th>
                      <th className="py-3">วันที่แข่งขัน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredScores.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-4 font-semibold text-slate-900">
                          {r.playerName}
                          {r.classroom ? (
                            <span className="text-xs text-slate-500 font-normal ml-1.5">
                              ({r.classroom})
                            </span>
                          ) : null}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">{LEVEL_SHORT_LABELS[r.level]}</td>
                        <td className="py-3 pr-4 font-bold text-blue-700">
                          {r.score}/{r.totalQuestions}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {r.correctCount} / {r.wrongCount}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">{r.accuracyPercent.toFixed(1)}%</td>
                        <td className="py-3 pr-4 font-medium text-slate-800">{r.evaluationLabel}</td>
                        <td className="py-3 text-xs text-slate-500">
                          {new Date(r.createdAtIso).toLocaleString('th-TH')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TIMER & GAME SETTINGS */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettingsSubmit}
            className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 max-w-2xl space-y-6"
          >
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                ตั้งค่าระบบจับเวลาและรอบการแข่งขัน
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                การเปลี่ยนแปลงจะมีผลกับการแข่งขันรอบใหม่ทันทีสำหรับผู้เล่นทุกคน
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900 text-sm">เปิดใช้งานระบบจับเวลาต่อข้อ</p>
                <p className="text-xs text-slate-500">
                  เมื่อปิดระบบจับเวลา นักเรียนจะสามารถคิดวิเคราะห์ได้โดยไม่ถูกบังคับข้ามข้ออัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={timerEnabled}
                onClick={() => setTimerEnabled((v) => !v)}
                className={`w-14 h-8 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                  timerEnabled ? 'bg-blue-700' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${
                    timerEnabled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="secPerQ" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  เวลาต่อข้อ (วินาที)
                </label>
                <input
                  id="secPerQ"
                  type="number"
                  min={5}
                  max={300}
                  value={secondsPerQuestion}
                  onChange={(e) => setSecondsPerQuestion(Number(e.target.value))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-semibold tabular-nums"
                />
                <p className="text-xs text-slate-500 mt-1">ค่ามาตรฐานแนะนำ: 30 วินาที (กำหนดได้ 5–300 วินาที)</p>
              </div>

              <div>
                <label htmlFor="qPerRound" className="block text-sm font-semibold text-slate-800 mb-1.5">
                  จำนวนข้อสอบต่อรอบ
                </label>
                <input
                  id="qPerRound"
                  type="number"
                  min={1}
                  max={50}
                  value={questionsPerRound}
                  onChange={(e) => setQuestionsPerRound(Number(e.target.value))}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-900 font-semibold tabular-nums"
                />
                <p className="text-xs text-slate-500 mt-1">ค่ามาตรฐานการแข่งขัน: 50 ข้อ (เต็ม 50 คะแนน)</p>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-3 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {savingSettings ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
            </button>
          </form>
        )}

        {/* TAB 4: ADMINS */}
        {activeTab === 'admins' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-3xl">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                จัดการรายชื่อผู้ดูแลระบบ (Admins)
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                สิทธิ์ผู้ดูแลระบบควบคุมผ่าน Firebase Authentication และ Firestore Security Rules โดยไม่เก็บรหัสผ่านในฐานข้อมูล
              </p>
            </div>

            <div className="space-y-2.5">
              {admins.map((a) => (
                <div
                  key={a.uid}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-slate-900 text-sm">
                      {a.displayName} · <span className="text-blue-700">{a.role}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {a.email} · UID: {a.uid}
                    </p>
                  </div>
                  {currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL && a.uid !== currentUser.uid && (
                    <button
                      type="button"
                      onClick={() => handleRemoveAdmin(a.uid)}
                      className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      ถอนสิทธิ์
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAdmin} className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="font-semibold text-sm text-slate-800">เพิ่มบัญชีผู้ดูแลเพิ่มเติม (ระบุ Firebase Auth UID)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Firebase UID"
                  value={newAdminUid}
                  onChange={(e) => setNewAdminUid(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="email"
                  placeholder="อีเมล"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  placeholder="ชื่อ-นามสกุลครู/ผู้ดูแล"
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
              >
                บันทึกสิทธิ์ผู้ดูแล
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Create / Edit Question Modal */}
      {editingQuestion && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveQuestion}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl space-y-4 my-8"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display font-bold text-lg text-slate-900">
                {isNewQuestion ? 'เพิ่มข้อสอบใหม่' : `แก้ไขข้อสอบ (${editingQuestion.id})`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ระดับชั้น</label>
                <select
                  value={editingQuestion.level}
                  onChange={(e) => {
                    const lvl = e.target.value as GradeLevel;
                    const cats = lvl === 'p1_3' ? P1_3_CATEGORIES : P4_6_CATEGORIES;
                    setEditingQuestion({
                      ...editingQuestion,
                      level: lvl,
                      category: cats[0].name,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="p1_3">ระดับ ป.1–ป.3</option>
                  <option value="p4_6">ระดับ ป.4–ป.6</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">หมวดหมู่</label>
                <select
                  value={editingQuestion.category}
                  onChange={(e) =>
                    setEditingQuestion({ ...editingQuestion, category: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  {(editingQuestion.level === 'p1_3' ? P1_3_CATEGORIES : P4_6_CATEGORIES).map(
                    (c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ความยาก</label>
                <select
                  value={editingQuestion.difficulty}
                  onChange={(e) =>
                    setEditingQuestion({
                      ...editingQuestion,
                      difficulty: e.target.value as QuestionDifficulty,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="easy">พื้นฐาน (Easy)</option>
                  <option value="medium">เข้าใจ (Medium)</option>
                  <option value="hard">วิเคราะห์ (Hard)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ไอคอนประกอบ</label>
                <select
                  value={editingQuestion.iconType}
                  onChange={(e) =>
                    setEditingQuestion({
                      ...editingQuestion,
                      iconType: e.target.value as QuestionIconType,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                >
                  <option value="logic">ตรรกะ</option>
                  <option value="sequence">ลำดับขั้นตอน</option>
                  <option value="path">เส้นทางและคำสั่ง</option>
                  <option value="algorithm">อัลกอริทึม</option>
                  <option value="flowchart">ผังงาน</option>
                  <option value="code">เขียนโปรแกรม</option>
                  <option value="loop">เงื่อนไขและวนซ้ำ</option>
                  <option value="debug">ตัวแปรและดีบัก</option>
                  <option value="data">ข้อมูลและสารสนเทศ</option>
                  <option value="computer">คอมพิวเตอร์</option>
                  <option value="security">ความปลอดภัยดิจิทัล</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">โจทย์คำถาม *</label>
              <textarea
                rows={3}
                value={editingQuestion.questionText}
                onChange={(e) =>
                  setEditingQuestion({ ...editingQuestion, questionText: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                placeholder="พิมพ์โจทย์คำถามภาษาไทย..."
              />
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                ตัวเลือก ก–ง (เลือกปุ่มวงกลมหน้าข้อที่เป็นคำตอบที่ถูกต้อง) *
              </label>
              {editingQuestion.options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="correctOption"
                    checked={editingQuestion.correctIndex === idx}
                    onChange={() =>
                      setEditingQuestion({ ...editingQuestion, correctIndex: idx })
                    }
                    className="w-4 h-4 text-blue-700 cursor-pointer"
                  />
                  <span className="w-6 font-bold text-sm text-slate-700">
                    {THAI_OPTION_LABELS[idx]}.
                  </span>
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const nextOpts = [...editingQuestion.options] as [
                        string,
                        string,
                        string,
                        string
                      ];
                      nextOpts[idx] = e.target.value;
                      setEditingQuestion({ ...editingQuestion, options: nextOpts });
                    }}
                    placeholder={`ตัวเลือก ${THAI_OPTION_LABELS[idx]}`}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                คำอธิบายเฉลย *
              </label>
              <textarea
                rows={2}
                value={editingQuestion.explanation}
                onChange={(e) =>
                  setEditingQuestion({ ...editingQuestion, explanation: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                placeholder="อธิบายเหตุผลที่คำตอบนี้ถูกต้อง..."
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={savingQuestion}
                className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {savingQuestion ? 'กำลังบันทึก...' : 'บันทึกข้อสอบ'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="font-display font-bold text-lg">ยืนยันการลบข้อสอบ?</h3>
            </div>
            <p className="text-sm text-slate-600 line-clamp-3">
              คุณต้องการลบข้อสอบ "{deleteTarget.questionText}" ออกจากฐานข้อมูลหรือไม่ การลบไม่สามารถกู้คืนได้
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'กำลังลบ...' : 'ยืนยันลบข้อสอบ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
