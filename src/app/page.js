'use client';

import { useState, useEffect, useCallback } from 'react';
import Header from '@/components/navigation/Header';
import BottomNav from '@/components/navigation/BottomNav';
import MealSheet from '@/components/meals/MealSheet';
import BazaarExpenses from '@/components/expenses/BazaarExpenses';
import HisabPanel from '@/components/billing/HisabPanel';
import MoreMenu from '@/components/navigation/MoreMenu';
import TrendsChart from '@/components/dashboard/TrendsChart';
import AuthModal from '@/components/auth/AuthModal';
import CreateMessModal from '@/components/messes/CreateMessModal';
import { formatBDT } from '@/lib/money/paisa';
import { signOut } from '@/lib/auth/auth-client';

export default function Home() {
  const [activeTab, setActiveTab] = useState('home');
  const [user, setUser] = useState(null);
  const [messes, setMesses] = useState([]);
  const [activeMess, setActiveMess] = useState(null);
  const [period, setPeriod] = useState(null);
  const [periods, setPeriods] = useState([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState(null);
  const [summaryData, setSummaryData] = useState(null);

  // Modals & triggers
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showCreateMessModal, setShowCreateMessModal] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);

  // 1. Check Auth Session
  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/get-session');
      if (res.ok) {
        const data = await res.json();
        if (data?.user) {
          setUser(data.user);
          return data.user;
        }
      }
    } catch {
      // Session not available yet
    }
    return null;
  }, []);

  // 2. Fetch User Messes
  const fetchMesses = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/messes');
      if (res.ok) {
        const data = await res.json();
        const list = data.data || [];
        setMesses(list);
        if (list.length > 0) {
          const urlMessId =
            typeof window !== 'undefined'
              ? new URLSearchParams(window.location.search).get('messId') || localStorage.getItem('activeMessId')
              : null;
          setActiveMess((prev) => {
            if (urlMessId) {
              const matched = list.find((m) => m.id === urlMessId);
              if (matched) return matched;
            }
            return prev ? list.find((m) => m.id === prev.id) || list[0] : list[0];
          });
        } else {
          // If logged in but no mess, prompt creation
          setShowCreateMessModal(true);
        }
      }
    } catch (err) {
      console.error('Failed to fetch messes:', err);
    }
  }, []);

  // 3. Fetch Mess Summary
  const activeMessId = activeMess?.id;
  const fetchSummary = useCallback(async () => {
    if (!activeMessId) return;
    try {
      const periodQuery = selectedPeriodId
        ? `?periodId=${encodeURIComponent(selectedPeriodId)}`
        : '';
      const res = await fetch(
        `/api/v1/messes/${activeMessId}/summary${periodQuery}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.data) {
          setSummaryData(data.data);
          setPeriod(data.data.period);
          setPeriods(data.data.periods || []);
        }
      }
    } catch (err) {
      console.error('Failed to fetch mess summary:', err);
    }
  }, [activeMessId, selectedPeriodId]);

  // Initial load
  useEffect(() => {
    async function init() {
      setLoading(true);
      const currentUser = await checkSession();
      if (currentUser) {
        await fetchMesses();
      } else {
        // Automatically prompt quick login if not logged in
        setShowAuthModal(true);
      }
      setLoading(false);
    }
    init();
  }, [checkSession, fetchMesses]);

  // Summary refetch on activeMess change or refreshKey increment
  useEffect(() => {
    if (!activeMessId) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchSummary();
    });
    return () => {
      cancelled = true;
    };
  }, [activeMessId, refreshKey, fetchSummary]);

  // Handle successful login
  const handleAuthSuccess = async (loggedInUser) => {
    setUser(loggedInUser);
    setShowAuthModal(false);
    await fetchMesses();
  };

  // Handle sign out
  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
    }
    setUser(null);
    setMesses([]);
    setActiveMess(null);
    setPeriod(null);
    setPeriods([]);
    setSelectedPeriodId(null);
    setSummaryData(null);
    setShowAuthModal(true);
  };

  // Handle newly created mess
  const handleMessCreated = (newMess) => {
    setMesses((prev) => [newMess, ...prev]);
    setActiveMess(newMess);
    setPeriod(null);
    setPeriods([]);
    setSelectedPeriodId(null);
    setSummaryData(null);
    setShowCreateMessModal(false);
    setRefreshKey((k) => k + 1);
  };

  // Derived state values with fallback
  const myAccount = summaryData?.myAccount || {
    displayName: user?.name || 'সদস্য',
    myMeals: 0,
    mealCharge: '0.00',
    sharedBillCharge: '0.00',
    expenseCredit: '0.00',
    totalDeposit: '0.00',
    balance: '0.00',
    status: 'settled',
    statusTextBn: 'পরিশোধিত',
    statusTextEn: 'Settled',
  };

  const messSummary = summaryData?.summary || {
    totalBazaar: '0.00',
    totalMeals: 0,
    mealRate: '0.00',
    sharedBills: '0.00',
  };

  const todayData = summaryData?.today || {
    date: new Date().toISOString().slice(0, 10),
    meals: { breakfast: 0, lunch: 0, dinner: 0 },
    roster: null,
    manager: null,
  };

  const recentExpenses = summaryData?.recentActivities?.expenses || [];
  const recentPayments = summaryData?.recentActivities?.payments || [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col pb-20 dark-root">
      {/* Top Header */}
      <Header
        messes={messes}
        activeMess={activeMess}
        period={period}
        periods={periods}
        selectedPeriodId={selectedPeriodId}
        onSelectMess={(m) => {
          setPeriod(null);
          setPeriods([]);
          setSelectedPeriodId(null);
          setSummaryData(null);
          setActiveMess(m);
          if (typeof window !== 'undefined' && m?.id) {
            localStorage.setItem('activeMessId', m.id);
          }
        }}
        onSelectPeriod={setSelectedPeriodId}
        onOpenCreateMess={() => setShowCreateMessModal(true)}
        user={user}
        onOpenAuth={() => setShowAuthModal(true)}
        onSignOut={handleSignOut}
        periodLabel={period ? `${period.year} সালের ${period.month} নং মাস` : 'চলতি মাস'}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 py-5 pb-28 sm:px-6 sm:py-6">
        {/* If user not logged in or no mess selected yet */}
        {loading ? (
          <div className="p-16 text-center text-xs text-slate-400">
            <div className="inline-block w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mb-2"></div>
            <p>লোড হচ্ছে... / Loading MessMate...</p>
          </div>
        ) : !activeMess ? (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <svg aria-hidden="true" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4 10.5 12 4l8 6.5M6.5 9v10h11V9M9.5 19v-5h5v5" />
              </svg>
            </span>
            <h3 className="text-sm font-bold text-slate-900">কোনো মেস নির্বাচন করা হয়নি</h3>
            <p className="text-xs text-slate-500">শুরু করতে লগইন করুন অথবা নতুন একটি মেস তৈরি করুন।</p>
            <div className="flex justify-center gap-2 pt-2">
              <button
                onClick={() => setShowAuthModal(true)}
                className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700"
              >
                লগইন / সাইন-আপ
              </button>
              <button
                onClick={() => setShowCreateMessModal(true)}
                className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-black"
              >
                + নতুন মেস তৈরি
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Active Tab Router */}
            {activeTab === 'meals' && (
              <MealSheet
                key={`${activeMess.id}:${period?.id || 'current'}`}
                activeMess={activeMess}
                period={period}
                lastMealDate={summaryData?.lastMealDate}
                onMealUpdated={() => setRefreshKey((k) => k + 1)}
              />
            )}

            {activeTab === 'bazaar' && (
              <BazaarExpenses
                activeMess={activeMess}
                period={period}
                onExpenseAdded={() => setRefreshKey((k) => k + 1)}
              />
            )}

            {activeTab === 'hisab' && (
              <HisabPanel
                activeMess={activeMess}
                period={period}
                user={user}
                onRefresh={() => setRefreshKey((k) => k + 1)}
              />
            )}

            {activeTab === 'more' && (
              <MoreMenu
                activeMess={activeMess}
                period={period}
                user={user}
                onSignOut={handleSignOut}
                onRefresh={() => {
                  fetchMesses();
                  setRefreshKey((k) => k + 1);
                }}
              />
            )}

            {activeTab === 'home' && (
              <>
                {/* User Balance Banner */}
                <section className="relative overflow-hidden rounded-2xl border border-emerald-800/20 bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-800 p-5 text-white shadow-lg shadow-emerald-950/10 sm:p-6">
                  <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-20 h-56 w-56 rounded-full border-[28px] border-white/[0.06]" />
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-emerald-100 font-semibold">
                        আপনার বর্তমান হিসাব ({myAccount.displayName})
                      </p>
                      <h2 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                        {formatBDT(Math.abs(Number(myAccount.balance || 0)))}
                      </h2>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold shadow-sm ${
                        myAccount.status === 'due'
                          ? 'bg-amber-400 text-amber-950'
                          : myAccount.status === 'advance'
                          ? 'bg-emerald-300 text-emerald-950'
                          : 'bg-white/20 text-white'
                      }`}
                    >
                      {myAccount.statusTextBn} ({myAccount.statusTextEn})
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-4 text-center sm:grid-cols-4">
                    <div>
                      <p className="text-[11px] text-emerald-200">মোট মিল</p>
                      <p className="text-sm font-bold">{myAccount.myMeals} টি</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-emerald-200">মিল খরচ</p>
                      <p className="text-sm font-bold">৳{myAccount.mealCharge}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-emerald-200">বাজার ক্রেডিট</p>
                      <p className="text-sm font-bold">৳{myAccount.expenseCredit || '0.00'}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-emerald-200">মোট জমা</p>
                      <p className="text-sm font-bold">৳{myAccount.totalDeposit}</p>
                    </div>
                  </div>
                </section>

                {/* Quick Actions (Switch Tabs) */}
                <section className="grid grid-cols-3 gap-2.5">
                  <button
                    onClick={() => setActiveTab('meals')}
                    className="group flex min-h-28 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md active:scale-[0.98]"
                  >
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-100">
                      <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4 4v6a3 3 0 0 0 6 0V4M7 4v16m9-16v16m0-16c2 2 3 4 3 7h-3" />
                      </svg>
                    </div>
                    <span className="text-xs font-semibold text-slate-800">মিল এন্ট্রি</span>
                    <span className="text-[10px] text-slate-400">Add Meal</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('bazaar')}
                    className="group flex min-h-28 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md active:scale-[0.98]"
                  >
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 transition group-hover:bg-blue-100">
                      <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.6L21 8H6M10 20h.01M18 20h.01" />
                      </svg>
                    </div>
                    <span className="text-xs font-semibold text-slate-800">বাজার খরচ</span>
                    <span className="text-[10px] text-slate-400">Add Bazaar</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('hisab')}
                    className="group flex min-h-28 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md active:scale-[0.98]"
                  >
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 transition group-hover:bg-violet-100">
                      <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4 7h16v12H4zM4 10h16M8 15h3" />
                      </svg>
                    </div>
                    <span className="text-xs font-semibold text-slate-800">জমা দিন</span>
                    <span className="text-[10px] text-slate-400">Deposit</span>
                  </button>
                </section>

                {/* Mess Summary Grid */}
                <section>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      মেস সামগ্রিক সারসংক্ষেপ (Mess Overview)
                    </h3>
                    <span
                      onClick={() => setActiveTab('hisab')}
                      className="text-xs text-emerald-600 font-semibold cursor-pointer hover:underline"
                    >
                      বিস্তারিত দেখুন →
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 block">বর্তমান মিল রেট</span>
                      <p className="text-lg font-bold text-slate-900 mt-0.5">৳{messSummary.mealRate}</p>
                      <span className="text-[10px] text-emerald-600 font-medium">প্রতি মিল</span>
                    </div>

                    <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 block">মোট বাজার খরচ</span>
                      <p className="text-lg font-bold text-slate-900 mt-0.5">৳{messSummary.totalBazaar}</p>
                      <span className="text-[10px] text-slate-400 font-medium">চলতি মাস</span>
                    </div>

                    <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 block">মোট খাওয়া মিল</span>
                      <p className="text-lg font-bold text-slate-900 mt-0.5">{messSummary.totalMeals} টি</p>
                      <span className="text-[10px] text-slate-400 font-medium">সব সদস্য</span>
                    </div>

                    <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                      <span className="text-[11px] text-slate-500 block">অন্যান্য বিলসমূহ</span>
                      <p className="text-lg font-bold text-slate-900 mt-0.5">৳{messSummary.sharedBills}</p>
                      <span className="text-[10px] text-slate-400 font-medium">ভাড়া ও ইউটিলিটি</span>
                    </div>
                  </div>
                </section>

                {/* Daily Expense & Meal Trends (Feature 7) */}
                <TrendsChart />

                {/* Today's Schedule & Meal Log */}
                <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                      <h3 className="text-sm font-bold text-slate-900">আজকের দায়িত্ব ও খাবার (Today)</h3>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">{todayData.date}</span>
                  </div>

                  <div className="flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-slate-600">আজকের ম্যানেজার:</span>
                    <span className="font-bold text-slate-900">
                      {todayData.manager
                        ? `${todayData.manager.display_name} ${todayData.manager.room_label ? `(${todayData.manager.room_label})` : ''}`
                        : 'নির্ধারিত হয়নি'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-slate-600">আজকের বাজার দায়িত্ব:</span>
                    <span className="font-bold text-slate-900">
                      {todayData.roster ? `${todayData.roster.member_name}` : 'রোটেশন অনুযায়ী'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 border border-slate-150 rounded-lg">
                      <span className="text-[11px] text-slate-500 block">সকাল (Breakfast)</span>
                      <span className="font-bold text-emerald-700 text-sm">
                        {todayData.meals?.breakfast || 0} টি
                      </span>
                    </div>
                    <div className="p-2 border border-slate-150 rounded-lg">
                      <span className="text-[11px] text-slate-500 block">দুপুর (Lunch)</span>
                      <span className="font-bold text-emerald-700 text-sm">
                        {todayData.meals?.lunch || 0} টি
                      </span>
                    </div>
                    <div className="p-2 border border-slate-150 rounded-lg">
                      <span className="text-[11px] text-slate-500 block">রাত (Dinner)</span>
                      <span className="font-bold text-emerald-700 text-sm">
                        {todayData.meals?.dinner || 0} টি
                      </span>
                    </div>
                  </div>
                </section>

                {/* Recent Activity List */}
                <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                    সাম্প্রতিক কার্যক্রম (Recent Activity)
                  </h3>

                  <div className="space-y-2.5 text-xs">
                    {recentExpenses.length === 0 && recentPayments.length === 0 ? (
                      <p className="text-slate-400 py-3 text-center">এখনো কোন কার্যক্রম রেকর্ড হয়নি।</p>
                    ) : (
                      <>
                        {recentExpenses.map((exp) => (
                          <div key={exp.id} className="flex items-center justify-between py-1 border-b border-slate-50">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-[10px]">
                                বা
                              </span>
                              <div>
                                <p className="font-semibold text-slate-800">বাজার: {exp.title}</p>
                                <p className="text-[10px] text-slate-400">
                                  ক্রেতা: {exp.paid_by_name} • {exp.expense_date}
                                </p>
                              </div>
                            </div>
                            <span className="font-bold text-slate-900">৳{exp.amount}</span>
                          </div>
                        ))}

                        {recentPayments.map((pay) => (
                          <div key={pay.id} className="flex items-center justify-between py-1 border-b border-slate-50">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[10px]">
                                জ
                              </span>
                              <div>
                                <p className="font-semibold text-slate-800">জমা: {pay.member_name} ({pay.method})</p>
                                <p className="text-[10px] text-slate-400">
                                  তারিখ: {pay.payment_date}
                                </p>
                              </div>
                            </div>
                            <span className="font-bold text-emerald-600">+৳{pay.amount}</span>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>

      {/* Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      {/* Create / Join Mess Modal */}
      <CreateMessModal
        isOpen={showCreateMessModal}
        onClose={() => setShowCreateMessModal(false)}
        onMessCreated={handleMessCreated}
      />

      {/* Mobile Bottom Navigation */}
      <BottomNav activeTab={activeTab} onTabChange={(tab) => setActiveTab(tab)} />
    </div>
  );
}
