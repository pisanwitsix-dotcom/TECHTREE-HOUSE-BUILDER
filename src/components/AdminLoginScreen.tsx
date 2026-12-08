import React, { useState } from 'react';
import {
  Shield,
  ArrowLeft,
  LogIn,
  Mail,
  Lock,
  AlertCircle,
  CheckCircle2,
  LogOut,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  resendVerification,
  signInAdminWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
} from '../lib/firebase';

interface AdminLoginScreenProps {
  currentUser: User | null;
  isAdmin: boolean;
  onAdminVerified: () => void;
  onBackToHome: () => void;
}

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({
  currentUser,
  isAdmin,
  onAdminVerified,
  onBackToHome,
}) => {
  const [authTab, setAuthTab] = useState<'google' | 'password'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleGoogleAdminLogin = async () => {
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await signInWithGooglePopup();
      onAdminVerified();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `ไม่สามารถเข้าสู่ระบบ Google ได้: ${err.message}`
          : 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ'
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('กรุณากรอกอีเมลและรหัสผ่านแอดมินให้ครบถ้วน');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const user = await signInAdminWithEmail(email, password);
      if (!user.emailVerified) {
        setErrorMsg(
          'บัญชีนี้ยังไม่ได้ยืนยันอีเมล กรุณายืนยันอีเมลก่อนเข้าใช้งานระบบแอดมิน'
        );
      } else {
        onAdminVerified();
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        setErrorMsg(
          'โปรเจกต์ Firebase ยังไม่ได้เปิดใช้งานการเข้าสู่ระบบแบบ Email/Password ใน Firebase Console (Authentication -> Sign-in method -> Email/Password) กรุณาเปิดใช้งานในคอนโซล หรือใช้แท็บ "เข้าสู่ระบบด้วยบัญชี Google" ได้ทันที'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg('อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบได้'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendVerify = async () => {
    if (!currentUser) return;
    try {
      await resendVerification(currentUser);
      setInfoMsg('ส่งลิงก์ยืนยันอีเมลเรียบร้อยแล้ว กรุณาตรวจสอบกล่องจดหมายของคุณ');
    } catch {
      setErrorMsg('ไม่สามารถส่งอีเมลยืนยันซ้ำในขณะนี้ กรุณารอสักครู่');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="max-w-md w-full space-y-4">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-sky-200 hover:text-white text-sm font-medium cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          กลับสู่หน้าหลักเกมการแข่งขัน
        </button>

        <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-800 to-violet-700 p-6 text-white">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display font-bold text-xl">
                  เข้าสู่ระบบผู้ดูแล (Admin)
                </h1>
                <p className="text-xs text-sky-100">
                  CODING QUIZ CHAMPIONSHIP · แยกสิทธิ์จากผู้เล่นทั่วไป
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Signed in but unauthorized notice */}
            {currentUser && !isAdmin && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-sm space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      บัญชีปัจจุบัน ({currentUser.email}) ยังไม่มีสิทธิ์ผู้ดูแลระบบ
                    </p>
                    <p className="text-xs text-amber-800 mt-1">
                      {!currentUser.emailVerified
                        ? 'บัญชียังไม่ผ่านการยืนยันอีเมล'
                        : `กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลหลัก (${BOOTSTRAPPED_ADMIN_EMAIL}) หรือบัญชีที่ได้รับสิทธิ์ในระบบ`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {!currentUser.emailVerified && (
                    <button
                      type="button"
                      onClick={handleSendVerify}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      ส่งอีเมลยืนยันตัวตน
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => signOutFirebase()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-semibold cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    สลับบัญชี
                  </button>
                </div>
              </div>
            )}

            {/* Auth Method Tabs */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('google');
                  setErrorMsg('');
                }}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  authTab === 'google'
                    ? 'bg-white text-blue-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                บัญชี Google (แนะนำ)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('password');
                  setErrorMsg('');
                }}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  authTab === 'password'
                    ? 'bg-white text-blue-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                บัญชีและรหัสผ่าน
              </button>
            </div>

            {authTab === 'google' ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  ยืนยันตัวตนผู้ดูแลระบบอย่างปลอดภัยผ่าน Firebase Authentication (Google) โดยไม่มีการเก็บรหัสผ่านแบบข้อความธรรมดา
                </p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleAdminLogin}
                  className="w-full py-3.5 px-5 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-5 h-5" />
                  {loading ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่ระบบแอดมินด้วย Google'}
                </button>
              </div>
            ) : (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div>
                  <label htmlFor="adminEmail" className="block text-sm font-semibold text-slate-800 mb-1">
                    อีเมลบัญชีแอดมิน
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      id="adminEmail"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@school.ac.th"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="adminPass" className="block text-sm font-semibold text-slate-800 mb-1">
                    รหัสผ่าน
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      id="adminPass"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="กรอกรหัสผ่านของบัญชี Firebase Auth"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-blue-600 outline-none text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-5 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-display font-bold text-base flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Shield className="w-5 h-5" />
                  {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบแอดมิน'}
                </button>
              </form>
            )}

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
