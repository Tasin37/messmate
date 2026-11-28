'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AuthModal from '@/components/auth/AuthModal';

export default function InviteAcceptPage({ params }) {
  const { token } = use(params);
  const router = useRouter();

  const [inviteInfo, setInviteInfo] = useState(null);
  const [inviteError, setInviteError] = useState('');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Join form fields
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [roomLabel, setRoomLabel] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [invRes, sessRes] = await Promise.all([
          fetch(`/api/v1/invites/${encodeURIComponent(token)}`),
          fetch('/api/auth/get-session'),
        ]);

        const invData = await invRes.json();
        if (!invRes.ok) {
          setInviteError(invData.error?.message || 'ইনভাইট লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ');
        } else {
          setInviteInfo(invData.data);
        }

        if (sessRes.ok) {
          const sessData = await sessRes.json();
          if (sessData?.user) {
            setUser(sessData.user);
            setDisplayName(sessData.user.name || '');
          }
        }
      } catch {
        setInviteError('সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [token]);

  const handleJoin = async (e) => {
    e.preventDefault();
    setJoining(true);
    setJoinError('');

    try {
      const res = await fetch(`/api/v1/invites/${encodeURIComponent(token)}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName.trim() || user?.name || 'নতুন সদস্য',
          phone: phone.trim() || undefined,
          roomLabel: roomLabel.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error?.code === 'ALREADY_MEMBER') {
          if (inviteInfo?.messId) {
            localStorage.setItem('activeMessId', inviteInfo.messId);
          }
          setJoined(true);
          return;
        }
        throw new Error(data.error?.message || 'মেসে যুক্ত হতে ব্যর্থ');
      }

      const targetMessId = data.data?.messId || inviteInfo?.messId;
      if (targetMessId) {
        localStorage.setItem('activeMessId', targetMessId);
      }

      setJoined(true);
      setTimeout(() => {
        router.push(targetMessId ? `/?messId=${targetMessId}` : '/');
      }, 1000);
    } catch (err) {
      setJoinError(err.message);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 dark-root">
      <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-5">
        <div className="text-center space-y-1 border-b border-slate-100 pb-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl mx-auto mb-2">
            🏠
          </div>
          <h1 className="text-lg font-extrabold text-slate-900">মেস ইনভাইটেশন (MessMate)</h1>
          <p className="text-xs text-slate-500">ইনভাইট লিংকের মাধ্যমে মেসে যুক্ত হোন</p>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">
            <div className="inline-block w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mb-2"></div>
            <p>ইনভাইট যাচাই করা হচ্ছে...</p>
          </div>
        ) : inviteError ? (
          <div className="space-y-4 text-center">
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {inviteError}
            </div>
            <Link
              href="/"
              className="inline-block w-full py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-black transition"
            >
              হোম পেজে ফিরে যান
            </Link>
          </div>
        ) : joined ? (
          <div className="space-y-4 text-center">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              ✓ আপনি সফলভাবে <strong>{inviteInfo?.messName}</strong> মেসে যুক্ত হয়েছেন!
            </div>
            <Link
              href={inviteInfo?.messId ? `/?messId=${inviteInfo.messId}` : '/'}
              className="inline-block w-full py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
            >
              মেস ড্যাশবোর্ডে যান →
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Mess Info Card */}
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1 text-center">
              <span className="text-[11px] font-semibold text-emerald-700 block">
                আপনাকে আমন্ত্রণ জানানো হয়েছে
              </span>
              <h2 className="text-base font-extrabold text-emerald-950">{inviteInfo?.messName}</h2>
              {inviteInfo?.messAddress && (
                <p className="text-[11px] text-emerald-800">{inviteInfo.messAddress}</p>
              )}
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-white text-emerald-700 text-[10px] font-bold border border-emerald-200">
                রোল: {inviteInfo?.roleToAssign === 'manager' ? 'ম্যানেজার (Manager)' : 'সদস্য (Member)'}
              </span>
            </div>

            {!user ? (
              <div className="space-y-3 text-center">
                <p className="text-xs text-slate-600">
                  মেসে যুক্ত হতে প্রথমে আপনার অ্যাকাউন্টে লগইন অথবা সাইন-আপ করুন।
                </p>
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  লগইন / সাইন-আপ করুন 🔑
                </button>
              </div>
            ) : (
              <form onSubmit={handleJoin} className="space-y-3 text-xs">
                {joinError && (
                  <div className="p-2.5 rounded-xl bg-red-50 text-red-700 font-semibold border border-red-200">
                    {joinError}
                  </div>
                )}

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">আপনার নাম (Display Name)</label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="যেমন: তানভীর আহমেদ"
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">মোবাইল নম্বর (ঐচ্ছিক)</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">রুম / সিট নং (ঐচ্ছিক)</label>
                  <input
                    value={roomLabel}
                    onChange={(e) => setRoomLabel(e.target.value)}
                    placeholder="যেমন: ২০২ (সিট ১)"
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={joining}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition shadow-sm disabled:opacity-50"
                >
                  {joining ? 'যুক্ত হচ্ছে...' : 'মেসে জয়েন করুন ✓'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onAuthSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          if (loggedInUser?.name) setDisplayName(loggedInUser.name);
          setShowAuthModal(false);
        }}
      />
    </div>
  );
}
