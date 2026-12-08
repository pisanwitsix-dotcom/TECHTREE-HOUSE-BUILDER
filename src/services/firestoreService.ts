import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  serverTimestamp,
  getCountFromServer,
  Timestamp,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  db,
  BOOTSTRAPPED_ADMIN_EMAIL,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AdminUser,
  GameSettings,
  GradeLevel,
  MatchHistoryRecord,
  PlayerProfile,
  QuizQuestion,
} from '../types/quiz';
import { ALL_DEFAULT_QUESTIONS } from '../data/questionBank';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  timerEnabled: true,
  secondsPerQuestion: 30,
  questionsPerRound: 50,
};

const LOCAL_HISTORY_KEY = 'cqc_local_match_history_v1';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length >= 2 ? cleaned : `id_${Date.now()}`;
}

export function validateAndSanitizeQuestion(q: QuizQuestion, updatedBy?: string): QuizQuestion {
  const options: [string, string, string, string] = [
    String(q.options[0] ?? '').trim().slice(0, 300) || 'ตัวเลือก ก',
    String(q.options[1] ?? '').trim().slice(0, 300) || 'ตัวเลือก ข',
    String(q.options[2] ?? '').trim().slice(0, 300) || 'ตัวเลือก ค',
    String(q.options[3] ?? '').trim().slice(0, 300) || 'ตัวเลือก ง',
  ];
  const correctIdx = Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3 ? q.correctIndex : 0;

  return {
    id: sanitizeId(q.id),
    level: q.level === 'p4_6' ? 'p4_6' : 'p1_3',
    category: String(q.category || 'การคิดเชิงตรรกะ').trim().slice(0, 120),
    questionText: String(q.questionText || '').trim().slice(0, 1200),
    options,
    correctIndex: correctIdx,
    explanation: String(q.explanation || 'เฉลยคำตอบที่ถูกต้อง').trim().slice(0, 1500),
    iconType: q.iconType || 'code',
    difficulty: q.difficulty === 'hard' || q.difficulty === 'medium' ? q.difficulty : 'easy',
    active: q.active !== false,
    ...(updatedBy ? { updatedBy: updatedBy.slice(0, 128) } : {}),
  };
}

// --- Settings ---
export async function loadGameSettings(): Promise<GameSettings> {
  const path = 'settings/game';
  try {
    const snap = await getDoc(doc(db, 'settings', 'game'));
    if (snap.exists()) {
      const d = snap.data();
      return {
        timerEnabled: typeof d.timerEnabled === 'boolean' ? d.timerEnabled : true,
        secondsPerQuestion:
          typeof d.secondsPerQuestion === 'number' && d.secondsPerQuestion >= 5 && d.secondsPerQuestion <= 300
            ? d.secondsPerQuestion
            : 30,
        questionsPerRound:
          typeof d.questionsPerRound === 'number' && d.questionsPerRound >= 1 && d.questionsPerRound <= 50
            ? d.questionsPerRound
            : 50,
      };
    }
    return DEFAULT_GAME_SETTINGS;
  } catch (error) {
    console.warn('Using default game settings:', error);
    return DEFAULT_GAME_SETTINGS;
  }
}

export async function saveGameSettings(settings: GameSettings, adminUid: string): Promise<void> {
  const path = 'settings/game';
  try {
    const payload = {
      timerEnabled: Boolean(settings.timerEnabled),
      secondsPerQuestion: Math.min(300, Math.max(5, Math.round(settings.secondsPerQuestion))),
      questionsPerRound: Math.min(50, Math.max(1, Math.round(settings.questionsPerRound))),
      updatedBy: adminUid.slice(0, 128),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'settings', 'game'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Questions ---
export async function loadQuestionsForLevel(
  level: GradeLevel
): Promise<{ questions: QuizQuestion[]; source: 'cloud' | 'builtin_fallback' }> {
  const path = 'questions';
  try {
    const q = query(
      collection(db, 'questions'),
      where('level', '==', level),
      where('active', '==', true),
      limit(500)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const list = snap.docs.map((d) => d.data() as QuizQuestion);
      return { questions: list, source: 'cloud' };
    }
    const fallback = ALL_DEFAULT_QUESTIONS.filter((item) => item.level === level && item.active);
    return { questions: fallback, source: 'builtin_fallback' };
  } catch (error) {
    console.warn('Falling back to built-in question bank:', error);
    const fallback = ALL_DEFAULT_QUESTIONS.filter((item) => item.level === level && item.active);
    return { questions: fallback, source: 'builtin_fallback' };
  }
}

export async function loadAllQuestionsAdmin(): Promise<QuizQuestion[]> {
  const path = 'questions';
  try {
    const q = query(collection(db, 'questions'), limit(1000));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as QuizQuestion);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getCloudQuestionCounts(): Promise<{
  total: number;
  p1_3: number;
  p4_6: number;
}> {
  try {
    const [totalSnap, p13Snap, p46Snap] = await Promise.all([
      getCountFromServer(collection(db, 'questions')),
      getCountFromServer(query(collection(db, 'questions'), where('level', '==', 'p1_3'))),
      getCountFromServer(query(collection(db, 'questions'), where('level', '==', 'p4_6'))),
    ]);
    return {
      total: totalSnap.data().count,
      p1_3: p13Snap.data().count,
      p4_6: p46Snap.data().count,
    };
  } catch {
    return { total: 0, p1_3: 0, p4_6: 0 };
  }
}

export async function seedMissingDefaultQuestions(
  adminUid: string,
  onProgress?: (written: number, total: number) => void
): Promise<{ added: number; skipped: number }> {
  const path = 'questions';
  try {
    const existingSnap = await getDocs(query(collection(db, 'questions'), limit(1000)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const missing = ALL_DEFAULT_QUESTIONS.filter((q) => !existingIds.has(q.id));

    if (missing.length === 0) {
      return { added: 0, skipped: ALL_DEFAULT_QUESTIONS.length };
    }

    const CHUNK_SIZE = 100;
    let written = 0;
    for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
      const chunk = missing.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const clean = validateAndSanitizeQuestion(item, adminUid);
        const ref = doc(db, 'questions', clean.id);
        batch.set(ref, {
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      written += chunk.length;
      if (onProgress) onProgress(written, missing.length);
    }

    return {
      added: missing.length,
      skipped: ALL_DEFAULT_QUESTIONS.length - missing.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createQuestionAdmin(question: QuizQuestion, adminUid: string): Promise<QuizQuestion> {
  const clean = validateAndSanitizeQuestion(question, adminUid);
  const path = `questions/${clean.id}`;
  try {
    await setDoc(doc(db, 'questions', clean.id), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQuestionAdmin(question: QuizQuestion, adminUid: string): Promise<QuizQuestion> {
  const clean = validateAndSanitizeQuestion(question, adminUid);
  const path = `questions/${clean.id}`;
  try {
    await updateDoc(doc(db, 'questions', clean.id), {
      level: clean.level,
      category: clean.category,
      questionText: clean.questionText,
      options: clean.options,
      correctIndex: clean.correctIndex,
      explanation: clean.explanation,
      iconType: clean.iconType,
      difficulty: clean.difficulty,
      active: clean.active,
      updatedBy: adminUid.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuestionAdmin(questionId: string): Promise<void> {
  const path = `questions/${questionId}`;
  try {
    await deleteDoc(doc(db, 'questions', questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function importQuestionsBatchAdmin(
  questions: QuizQuestion[],
  adminUid: string
): Promise<number> {
  const path = 'questions';
  try {
    const existingSnap = await getDocs(query(collection(db, 'questions'), limit(1500)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const CHUNK_SIZE = 100;
    let totalSaved = 0;

    for (let i = 0; i < questions.length; i += CHUNK_SIZE) {
      const chunk = questions.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const raw of chunk) {
        const clean = validateAndSanitizeQuestion(raw, adminUid);
        const ref = doc(db, 'questions', clean.id);
        if (existingIds.has(clean.id)) {
          batch.update(ref, {
            level: clean.level,
            category: clean.category,
            questionText: clean.questionText,
            options: clean.options,
            correctIndex: clean.correctIndex,
            explanation: clean.explanation,
            iconType: clean.iconType,
            difficulty: clean.difficulty,
            active: clean.active,
            updatedBy: adminUid.slice(0, 128),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ...clean,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      totalSaved += chunk.length;
    }
    return totalSaved;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Admin Auth & RBAC ---
export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureBootstrappedAdminDoc(user: User): Promise<void> {
  if (!user.emailVerified || user.email !== BOOTSTRAPPED_ADMIN_EMAIL) return;
  const path = `admins/${user.uid}`;
  try {
    const ref = doc(db, 'admins', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email,
        displayName: (user.displayName || 'ผู้ดูแลระบบหลัก').slice(0, 100),
        role: 'super_admin',
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listAdmins(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => d.data() as AdminUser);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Players & Match History ---
export async function upsertPlayerProfile(
  user: User,
  displayName: string,
  gradeLevel: GradeLevel,
  classroom?: string,
  school?: string
): Promise<PlayerProfile> {
  const path = `players/${user.uid}`;
  try {
    const ref = doc(db, 'players', user.uid);
    const existing = await getDoc(ref);
    const cleanName = displayName.trim().slice(0, 100) || user.displayName || 'นักเรียน';
    const cleanClass = (classroom || '').trim().slice(0, 50);
    const cleanSchool = (school || '').trim().slice(0, 120);

    if (existing.exists()) {
      const prev = existing.data() as PlayerProfile;
      await updateDoc(ref, {
        displayName: cleanName,
        gradeLevel,
        ...(cleanClass ? { classroom: cleanClass } : {}),
        ...(cleanSchool ? { school: cleanSchool } : {}),
        updatedAt: serverTimestamp(),
      });
      if (user.email) {
        await setDoc(
          doc(db, 'players', user.uid, 'private', 'info'),
          {
            uid: user.uid,
            email: user.email.slice(0, 150),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      return {
        ...prev,
        displayName: cleanName,
        gradeLevel,
        classroom: cleanClass || prev.classroom,
        school: cleanSchool || prev.school,
      };
    }

    const newProfile: PlayerProfile = {
      uid: user.uid,
      displayName: cleanName,
      gradeLevel,
      ...(cleanClass ? { classroom: cleanClass } : {}),
      ...(cleanSchool ? { school: cleanSchool } : {}),
      totalGames: 0,
      bestScore: 0,
    };

    await setDoc(ref, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (user.email) {
      await setDoc(doc(db, 'players', user.uid, 'private', 'info'), {
        uid: user.uid,
        email: user.email.slice(0, 150),
        updatedAt: serverTimestamp(),
      });
    }
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getPlayerProfile(uid: string): Promise<PlayerProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    return snap.exists() ? (snap.data() as PlayerProfile) : null;
  } catch {
    return null;
  }
}

export function getLocalMatchHistory(): MatchHistoryRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalMatchHistory(record: MatchHistoryRecord): void {
  try {
    const existing = getLocalMatchHistory().filter((r) => r.id !== record.id);
    const updated = [record, ...existing].slice(0, 50);
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota
  }
}

export async function saveMatchResultToCloud(
  record: MatchHistoryRecord,
  user: User
): Promise<MatchHistoryRecord> {
  if (!user.emailVerified) {
    throw new Error('กรุณายืนยันอีเมลก่อนบันทึกคะแนนขึ้นระบบคลาวด์');
  }
  const matchId = sanitizeId(record.id);
  const path = `matchHistory/${matchId}`;
  try {
    await setDoc(doc(db, 'matchHistory', matchId), {
      id: matchId,
      playerUid: user.uid,
      playerName: record.playerName.trim().slice(0, 100) || 'ผู้เข้าแข่งขัน',
      ...(record.classroom ? { classroom: record.classroom.trim().slice(0, 50) } : {}),
      level: record.level,
      score: Math.min(50, Math.max(0, Math.round(record.score))),
      totalQuestions: Math.min(50, Math.max(1, Math.round(record.totalQuestions))),
      correctCount: Math.min(50, Math.max(0, Math.round(record.correctCount))),
      wrongCount: Math.min(50, Math.max(0, Math.round(record.wrongCount))),
      accuracyPercent: Math.min(100, Math.max(0, Number(record.accuracyPercent.toFixed(1)))),
      elapsedSeconds: Math.min(36000, Math.max(0, Math.round(record.elapsedSeconds))),
      evaluationLabel: record.evaluationLabel.slice(0, 60),
      createdAt: serverTimestamp(),
    });

    // Update player aggregate profile stats
    const playerRef = doc(db, 'players', user.uid);
    const playerSnap = await getDoc(playerRef);
    if (playerSnap.exists()) {
      const prev = playerSnap.data() as PlayerProfile;
      await updateDoc(playerRef, {
        totalGames: (prev.totalGames || 0) + 1,
        bestScore: Math.max(prev.bestScore || 0, record.score),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(playerRef, {
        uid: user.uid,
        displayName: record.playerName.trim().slice(0, 100) || user.displayName || 'นักเรียน',
        gradeLevel: record.level,
        ...(record.classroom ? { classroom: record.classroom.trim().slice(0, 50) } : {}),
        totalGames: 1,
        bestScore: record.score,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const synced = { ...record, playerUid: user.uid, syncedToCloud: true };
    saveLocalMatchHistory(synced);
    return synced;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadMatchHistoryAdmin(): Promise<MatchHistoryRecord[]> {
  const path = 'matchHistory';
  try {
    const q = query(collection(db, 'matchHistory'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp | undefined;
      return {
        id: data.id,
        playerUid: data.playerUid,
        playerName: data.playerName,
        classroom: data.classroom,
        level: data.level,
        score: data.score,
        totalQuestions: data.totalQuestions,
        correctCount: data.correctCount,
        wrongCount: data.wrongCount,
        accuracyPercent: data.accuracyPercent,
        elapsedSeconds: data.elapsedSeconds,
        evaluationLabel: data.evaluationLabel,
        createdAtIso: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
        syncedToCloud: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadPlayerMatchHistory(uid: string): Promise<MatchHistoryRecord[]> {
  const path = 'matchHistory';
  try {
    const q = query(
      collection(db, 'matchHistory'),
      where('playerUid', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp | undefined;
      return {
        id: data.id,
        playerUid: data.playerUid,
        playerName: data.playerName,
        classroom: data.classroom,
        level: data.level,
        score: data.score,
        totalQuestions: data.totalQuestions,
        correctCount: data.correctCount,
        wrongCount: data.wrongCount,
        accuracyPercent: data.accuracyPercent,
        elapsedSeconds: data.elapsedSeconds,
        evaluationLabel: data.evaluationLabel,
        createdAtIso: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
        syncedToCloud: true,
      };
    });
    return rows.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
