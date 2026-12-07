import React, { useState } from 'react';
import { Lock, Sparkles, User as UserIcon } from 'lucide-react';
import { clinicApi, setStoredToken } from '../lib/api';
import type { User } from '../types/clinic';
import { DoctorLogoMark } from './IosUI';

export function LoginView({ onSuccess }: { onSuccess: (user: User) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await clinicApi.login(username.trim(), password);
      setStoredToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ورود ناموفق بود');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-[100dvh] overflow-hidden flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md lux-liquid-glass rounded-[34px] p-6 sm:p-9 space-y-6">
        <div className="text-center space-y-3">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl mj-brand-squircle">
            <DoctorLogoMark className="h-13 w-13" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#f5f5f7]">
              کلینیک جراحی زیبایی دکتر جانی‌پور
            </h1>
            <p className="mt-1.5 text-xs font-medium text-[#98989d]">
              برای ورود، نام کاربری و رمز عبور حساب خود را وارد کنید
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-username" className="block text-xs font-semibold text-[#d1d1d6]">
              نام کاربری
            </label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#98989d]" />
              <input
                id="login-username"
                type="text"
                dir="ltr"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="ios-input pr-10 text-left"
                placeholder="doctor"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[#d1d1d6]">
              رمز عبور
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#98989d]" />
              <input
                id="login-password"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="ios-input pr-10 text-left"
                placeholder="••••••••"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-[#ff453a]/15 border border-[#ff453a]/35 px-4 py-2.5 text-xs font-medium text-[#ff6961]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full clinic-btn-primary !py-3 !text-sm !bg-[linear-gradient(180deg,#e2c05a_0%,#c99a2c_100%)] !border-white/30 !shadow-[0_8px_22px_-8px_rgba(201,154,44,0.65)]"
          >
            <Sparkles className="h-4 w-4" />
            <span>{loading ? 'در حال ورود...' : 'ورود به سامانه مطب'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
