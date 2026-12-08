import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  auth,
  signInWithGooglePopup,
  signOutFirebase,
  testFirestoreConnection,
} from './lib/firebase';
import {
  AppScreen,
  GameSettings,
  GradeLevel,
  MatchHistoryRecord,
  PlayerProfile,
  ShuffledQuizItem,
} from './types/quiz';
import {
  buildShuffledQuizRound,
  getEvaluationLabel,
} from './data/questionBank';
import {
  checkIsAdminUser,
  DEFAULT_GAME_SETTINGS,
  ensureBootstrappedAdminDoc,
  getCloudQuestionCounts,
  getLocalMatchHistory,
  getPlayerProfile,
  loadGameSettings,
  loadPlayerMatchHistory,
  loadQuestionsForLevel,
  saveLocalMatchHistory,
  saveMatchResultToCloud,
  upsertPlayerProfile,
} from './services/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TitleScreen } from './components/TitleScreen';
import { QuizPlayScreen } from './components/QuizPlayScreen';
import { SummaryScreen } from './components/SummaryScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { AdminLoginScreen } from './components/AdminLoginScreen';
import { AdminDashboardScreen } from './components/AdminDashboardScreen';
import { soundFX } from './utils/sound';

const SESSION_LOCK_KEY = 'cqc_active_round_v1';

interface LockedSessionPayload {
  level: GradeLevel;
  playerName: string;
  classroom: string;
  items: ShuffledQuizItem[];
  currentIndex: number;
  startedAtMs: number;
}

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('TITLE_MENU');
  const [selectedLevel, setSelectedLevel] = useState<GradeLevel>('p1_3');
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('cqc_player_name') || '';
    } catch {
      return '';
    }
  });
  const [classroom, setClassroom] = useState<string>(() => {
    try {
      return localStorage.getItem('cqc_player_classroom') || '';
    } catch {
      return '';
    }
  });

  // Auth & User Profile
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null);

  // Settings & Question Bank Stats
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_GAME_SETTINGS);
  const [questionCounts, setQuestionCounts] = useState<{ p1_3: number; p4_6: number }>({
    p1_3: 250,
    p4_6: 250,
  });
  const [recentMatches, setRecentMatches] = useState<MatchHistoryRecord[]>(() =>
    getLocalMatchHistory()
  );

  // Active Game State (Locked per round)
  const [roundItems, setRoundItems] = useState<ShuffledQuizItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [finishedMatch, setFinishedMatch] = useState<MatchHistoryRecord | null>(null);
  const roundStartMsRef = useRef<number>(Date.now());

  // Audio Mute State
  const [muted, setMuted] = useState(false);

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundFX.setMuted(next);
      return next;
    });
  };

  const refreshCountsAndSettings = useCallback(async () => {
    const [loadedSettings, cloudCounts] = await Promise.all([
      loadGameSettings(),
      getCloudQuestionCounts(),
    ]);
    setSettings(loadedSettings);
    setQuestionCounts({
      p1_3: cloudCounts.p1_3 > 0 ? cloudCounts.p1_3 : 250,
      p4_6: cloudCounts.p4_6 > 0 ? cloudCounts.p4_6 : 250,
    });
  }, []);

  // Boot connection check + restore locked active round if refreshed mid-game
  useEffect(() => {
    testFirestoreConnection();
    refreshCountsAndSettings();

    try {
      const raw = sessionStorage.getItem(SESSION_LOCK_KEY);
      if (raw) {
        const parsed: LockedSessionPayload = JSON.parse(raw);
        if (Array.isArray(parsed.items) && parsed.items.length > 0) {
          setSelectedLevel(parsed.level);
          setPlayerName(parsed.playerName);
          setClassroom(parsed.classroom || '');
          setRoundItems(parsed.items);
          setCurrentIndex(
            Math.min(Math.max(0, parsed.currentIndex || 0), parsed.items.length - 1)
          );
          roundStartMsRef.current = parsed.startedAtMs || Date.now();
          setScreen('PLAYING');
        }
      }
    } catch {
      // ignore corrupted sessionStorage
    }
  }, [refreshCountsAndSettings]);

  // Persist active locked round in sessionStorage while PLAYING
  useEffect(() => {
    if (screen === 'PLAYING' && roundItems.length > 0) {
      try {
        const payload: LockedSessionPayload = {
          level: selectedLevel,
          playerName,
          classroom,
          items: roundItems,
          currentIndex,
          startedAtMs: roundStartMsRef.current,
        };
        sessionStorage.setItem(SESSION_LOCK_KEY, JSON.stringify(payload));
      } catch {
        // ignore
      }
    }
  }, [screen, selectedLevel, playerName, classroom, roundItems, currentIndex]);

  // Firebase Auth Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const adminStatus = await checkIsAdminUser(user);
        setIsAdmin(adminStatus);
        if (adminStatus) {
          await ensureBootstrappedAdminDoc(user);
        }
        const profile = await getPlayerProfile(user.uid);
        setPlayerProfile(profile);
        if (profile && !localStorage.getItem('cqc_player_name')) {
          setPlayerName(profile.displayName);
          if (profile.classroom) setClassroom(profile.classroom);
        } else if (user.displayName && !localStorage.getItem('cqc_player_name')) {
          setPlayerName(user.displayName);
        }

        if (user.emailVerified) {
          try {
            const cloudHistory = await loadPlayerMatchHistory(user.uid);
            const localOnly = getLocalMatchHistory().filter(
              (l) => !cloudHistory.some((c) => c.id === l.id)
            );
            setRecentMatches([...cloudHistory, ...localOnly]);
          } catch {
            // fallback to local
          }
        }
      } else {
        setIsAdmin(false);
        setPlayerProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Auto-transition from ADMIN_LOGIN to ADMIN_DASHBOARD once admin verified
  useEffect(() => {
    if (authReady && screen === 'ADMIN_LOGIN' && isAdmin) {
      setScreen('ADMIN_DASHBOARD');
    }
  }, [authReady, screen, isAdmin]);

  const handleChangePlayerName = (val: string) => {
    setPlayerName(val);
    try {
      localStorage.setItem('cqc_player_name', val);
    } catch {
      // ignore
    }
  };

  const handleChangeClassroom = (val: string) => {
    setClassroom(val);
    try {
      localStorage.setItem('cqc_player_classroom', val);
    } catch {
      // ignore
    }
  };

  const handlePlayerGoogleLogin = async () => {
    const user = await signInWithGooglePopup();
    const display = playerName.trim() || user.displayName || 'ผู้เข้าแข่งขัน';
    handleChangePlayerName(display);
    if (user.emailVerified) {
      const prof = await upsertPlayerProfile(user, display, selectedLevel, classroom);
      setPlayerProfile(prof);
    }
  };

  const handleLogout = async () => {
    await signOutFirebase();
    setIsAdmin(false);
    setPlayerProfile(null);
    if (screen === 'ADMIN_DASHBOARD') {
      setScreen('TITLE_MENU');
    }
  };

  const startNewRound = async () => {
    setIsLoadingQuestions(true);
    try {
      const cleanName = playerName.trim() || 'ผู้เข้าแข่งขัน';
      if (currentUser?.emailVerified) {
        upsertPlayerProfile(currentUser, cleanName, selectedLevel, classroom)
          .then(setPlayerProfile)
          .catch(() => {});
      }

      const { questions } = await loadQuestionsForLevel(selectedLevel);
      const count = Math.min(settings.questionsPerRound || 50, questions.length);
      const shuffledRound = buildShuffledQuizRound(questions, selectedLevel, count);

      roundStartMsRef.current = Date.now();
      setRoundItems(shuffledRound);
      setCurrentIndex(0);
      setFinishedMatch(null);
      setScreen('PLAYING');
      soundFX.playClick();
    } finally {
      setIsLoadingQuestions(false);
    }
  };

  const handleConfirmAnswer = useCallback(
    (idx: number, selectedOption: number, timeSpent: number) => {
      setRoundItems((prev) =>
        prev.map((item, i) => {
          // Guard against answering the same question twice
          if (i !== idx || item.confirmed) return item;
          return {
            ...item,
            selectedShuffledIndex: selectedOption,
            confirmed: true,
            timedOut: false,
            timeSpentSeconds: timeSpent,
          };
        })
      );
    },
    []
  );

  const handleTimeoutQuestion = useCallback(
    (idx: number, timeSpent: number) => {
      setRoundItems((prev) => {
        const updated = prev.map((item, i) => {
          if (i !== idx || item.confirmed) return item;
          return {
            ...item,
            selectedShuffledIndex: null,
            confirmed: true,
            timedOut: true,
            timeSpentSeconds: timeSpent,
          };
        });
        return updated;
      });

      // Automatically advance to next question (or finish if last) after timeout
      window.setTimeout(() => {
        setCurrentIndex((prevIdx) => {
          if (prevIdx === idx && prevIdx + 1 < roundItems.length) {
            return prevIdx + 1;
          }
          return prevIdx;
        });
      }, 650);
    },
    [roundItems.length]
  );

  // Trigger round completion if last question timed out
  useEffect(() => {
    if (
      screen === 'PLAYING' &&
      roundItems.length > 0 &&
      currentIndex === roundItems.length - 1 &&
      roundItems[currentIndex]?.confirmed &&
      roundItems[currentIndex]?.timedOut
    ) {
      const t = window.setTimeout(() => {
        finalizeRound(roundItems);
      }, 750);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, currentIndex, roundItems]);

  const finalizeRound = async (itemsSnapshot: ShuffledQuizItem[]) => {
    try {
      sessionStorage.removeItem(SESSION_LOCK_KEY);
    } catch {
      // ignore
    }

    const totalQuestions = itemsSnapshot.length;
    const correctCount = itemsSnapshot.filter(
      (item) => item.selectedShuffledIndex === item.shuffledCorrectIndex
    ).length;
    const wrongCount = totalQuestions - correctCount;
    const score = correctCount;
    const accuracyPercent = totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;
    const elapsedSeconds = Math.max(
      1,
      Math.round((Date.now() - roundStartMsRef.current) / 1000)
    );
    const evalInfo = getEvaluationLabel(score, totalQuestions);

    let record: MatchHistoryRecord = {
      id: `match_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      playerUid: currentUser?.uid || 'guest_local',
      playerName: playerName.trim() || 'ผู้เข้าแข่งขัน',
      classroom: classroom.trim() || undefined,
      level: selectedLevel,
      score,
      totalQuestions,
      correctCount,
      wrongCount,
      accuracyPercent,
      elapsedSeconds,
      evaluationLabel: evalInfo.label,
      createdAtIso: new Date().toISOString(),
      syncedToCloud: false,
    };

    saveLocalMatchHistory(record);

    if (currentUser && currentUser.emailVerified) {
      try {
        record = await saveMatchResultToCloud(record, currentUser);
        const prof = await getPlayerProfile(currentUser.uid);
        if (prof) setPlayerProfile(prof);
      } catch (err) {
        console.warn('Could not save match to cloud:', err);
      }
    }

    setRecentMatches((prev) => [record, ...prev.filter((r) => r.id !== record.id)].slice(0, 50));
    setFinishedMatch(record);
    setScreen('SUMMARY');
  };

  const handleNextQuestion = () => {
    if (currentIndex + 1 < roundItems.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      finalizeRound(roundItems);
    }
  };

  const handleSyncFinishedMatch = async () => {
    if (!finishedMatch) return;
    let user = currentUser;
    if (!user) {
      user = await signInWithGooglePopup();
    }
    if (user && user.emailVerified) {
      const synced = await saveMatchResultToCloud(finishedMatch, user);
      setFinishedMatch(synced);
      setRecentMatches((prev) => prev.map((r) => (r.id === synced.id ? synced : r)));
      const prof = await getPlayerProfile(user.uid);
      if (prof) setPlayerProfile(prof);
    }
  };

  const handleAbortToHome = () => {
    try {
      sessionStorage.removeItem(SESSION_LOCK_KEY);
    } catch {
      // ignore
    }
    setRoundItems([]);
    setCurrentIndex(0);
    setScreen('TITLE_MENU');
  };

  return (
    <ErrorBoundary>
      {screen === 'TITLE_MENU' && (
        <TitleScreen
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
          playerName={playerName}
          onChangePlayerName={handleChangePlayerName}
          classroom={classroom}
          onChangeClassroom={handleChangeClassroom}
          onStartGame={startNewRound}
          onOpenAdmin={() => setScreen(isAdmin ? 'ADMIN_DASHBOARD' : 'ADMIN_LOGIN')}
          settings={settings}
          muted={muted}
          onToggleMute={handleToggleMute}
          currentUser={currentUser}
          playerProfile={playerProfile}
          onGoogleLogin={handlePlayerGoogleLogin}
          onLogout={handleLogout}
          recentMatches={recentMatches}
          isLoadingQuestions={isLoadingQuestions}
          questionCounts={questionCounts}
        />
      )}

      {screen === 'PLAYING' && (
        <QuizPlayScreen
          level={selectedLevel}
          playerName={playerName || 'ผู้เข้าแข่งขัน'}
          items={roundItems}
          currentIndex={currentIndex}
          settings={settings}
          muted={muted}
          onToggleMute={handleToggleMute}
          onConfirmAnswer={handleConfirmAnswer}
          onTimeoutQuestion={handleTimeoutQuestion}
          onNextQuestion={handleNextQuestion}
          onAbortToHome={handleAbortToHome}
        />
      )}

      {screen === 'SUMMARY' && finishedMatch && (
        <SummaryScreen
          matchRecord={finishedMatch}
          currentUser={currentUser}
          onSyncMatchToCloud={handleSyncFinishedMatch}
          onOpenReview={() => setScreen('REVIEW')}
          onRestartNewGame={startNewRound}
          onGoHome={() => setScreen('TITLE_MENU')}
        />
      )}

      {screen === 'REVIEW' && (
        <ReviewScreen
          level={selectedLevel}
          items={roundItems}
          onBackToSummary={() => setScreen('SUMMARY')}
          onRestartNewGame={startNewRound}
          onGoHome={() => setScreen('TITLE_MENU')}
        />
      )}

      {screen === 'ADMIN_LOGIN' && (
        <AdminLoginScreen
          currentUser={currentUser}
          isAdmin={isAdmin}
          onAdminVerified={() => {
            if (isAdmin) setScreen('ADMIN_DASHBOARD');
          }}
          onBackToHome={() => setScreen('TITLE_MENU')}
        />
      )}

      {screen === 'ADMIN_DASHBOARD' && currentUser && isAdmin && (
        <AdminDashboardScreen
          currentUser={currentUser}
          settings={settings}
          onSettingsUpdated={setSettings}
          onQuestionsChanged={refreshCountsAndSettings}
          onBackToHome={() => setScreen('TITLE_MENU')}
          onLogout={handleLogout}
        />
      )}
    </ErrorBoundary>
  );
}
