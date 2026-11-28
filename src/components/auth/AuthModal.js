'use client';

import { useState } from 'react';

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'quick'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleQuickLogin = async (presetName, presetEmail) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/quick-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: presetName, email: presetEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Login failed');
      onAuthSuccess(data.data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const endpoint = mode === 'signup' ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email';
      const payload = mode === 'signup' ? { name, email, password } : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message ||
            data.error?.message ||
            (mode === 'signup'
              ? 'সাইন-আপ ব্যর্থ হয়েছে। তথ্য যাচাই করে আবার চেষ্টা করুন।'
              : 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। নতুন হলে সাইন-আপ করুন।')
        );
      }

      onAuthSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message || 'লগইন করতে সমস্যা হয়েছে');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {mode === 'signup' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'লগইন করুন (Sign In)'}
            </h3>
            <p className="text-xs text-slate-400">মেস মেট - স্মার্ট ব্যাচেলর মেস ম্যানেজমেন্ট</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 font-bold text-lg">✕</button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs font-semibold border border-red-200">
            {error}
          </div>
        )}

        {/* Standard Form */}
        <form onSubmit={handleEmailAuth} className="space-y-3 text-xs">
          {mode === 'signup' && (
            <div>
              <label className="block text-slate-700 font-semibold mb-1">আপনার নাম</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="যেমন: তানভীর আহমেদ"
                className="w-full border rounded-xl p-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-slate-700 font-semibold mb-1">ইমেইল / মোবাইল</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@email.com"
              className="w-full border rounded-xl p-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">পাসওয়ার্ড</label>
            <div className="relative">
              <input
                required
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border rounded-xl p-2.5 pr-14 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500 hover:text-slate-800 px-1.5 py-0.5 rounded"
              >
                {showPassword ? '🙈 Hide' : '👁️ Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-slate-900 hover:bg-black text-white font-bold rounded-xl text-sm transition shadow-sm disabled:opacity-50"
          >
            {loading ? 'প্রসেসিং...' : mode === 'signup' ? 'রেজিস্ট্রেশন করুন' : 'লগইন করুন'}
          </button>
        </form>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            className="text-xs text-emerald-700 font-bold hover:underline"
          >
            {mode === 'signin' ? 'নতুন অ্যাকাউন্ট তৈরি করতে চান? সাইন-আপ' : 'আগে থেকেই অ্যাকাউন্ট আছে? লগইন করুন'}
          </button>
        </div>
      </div>
    </div>
  );
}
