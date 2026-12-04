'use client';

import { useCallback, useEffect, useState } from 'react';

export default function Header({
  messes = [],
  activeMess = null,
  period = null,
  periods = [],
  selectedPeriodId = null,
  onSelectMess = () => {},
  onSelectPeriod = () => {},
  onOpenCreateMess = () => {},
  user = null,
  onOpenAuth = () => {},
  onSignOut = () => {},
  periodLabel = 'নভেম্বর ২০২৬',
}) {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState('');
  const [markingNotificationId, setMarkingNotificationId] = useState('');
  const messId = activeMess?.id;

  const fetchNotifications = useCallback(async () => {
    if (!user || !messId) {
      setNotifications([]);
      setNotificationError('');
      return;
    }

    try {
      const res = await fetch(`/api/v1/messes/${messId}/notifications`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'নোটিফিকেশন লোড করা যায়নি');
      }
      setNotifications(data.data || []);
      setNotificationError('');
    } catch (err) {
      setNotificationError(err.message || 'নোটিফিকেশন লোড করা যায়নি');
    }
  }, [messId, user]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchNotifications();
    });
    if (!user || !messId) {
      return () => {
        cancelled = true;
      };
    }

    const intervalId = setInterval(() => {
      if (!cancelled) fetchNotifications();
    }, 30000);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [fetchNotifications, messId, user]);

  const handleMarkNotificationRead = async (notification) => {
    if (notification.read_at || !messId) return;
    setMarkingNotificationId(notification.id);
    setNotificationError('');
    try {
      const res = await fetch(
        `/api/v1/messes/${messId}/notifications/${notification.id}`,
        { method: 'PATCH' }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'নোটিফিকেশন পড়া হিসেবে চিহ্নিত করা যায়নি');
      }
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id ? data.data : item
        )
      );
    } catch (err) {
      setNotificationError(err.message || 'নোটিফিকেশন আপডেট করা যায়নি');
    } finally {
      setMarkingNotificationId('');
    }
  };

  const unreadNotifications = notifications.filter((item) => !item.read_at);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-gray-200 px-4 py-3">
      <div className="max-w-4xl mx-auto flex items-center justify-between">
        {/* Mess Selector */}
        <div className="relative">
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            className="flex items-center gap-2 text-left group"
          >
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <div>
              <div className="flex items-center gap-1">
                <h1 className="text-base font-extrabold text-gray-900 tracking-tight leading-tight group-hover:text-emerald-700 transition">
                  {activeMess?.name || 'মেস মেট (MessMate)'}
                </h1>
                <span className="text-xs text-gray-400">▼</span>
              </div>
              <p className="text-[11px] text-gray-500 font-medium">
                হিসাব: <span className="text-gray-700 font-bold">{periodLabel}</span>
              </p>
            </div>
          </button>

          {periods.length > 1 && (
            <select
              aria-label="হিসাবের মাস নির্বাচন"
              value={selectedPeriodId || period?.id || ''}
              onChange={(event) => onSelectPeriod(event.target.value)}
              className="mt-1 ml-5 max-w-48 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
            >
              {periods.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.year} সালের {item.month} নং মাস
                  {item.status === 'closed' ? ' (বন্ধ)' : ''}
                </option>
              ))}
            </select>
          )}

          {/* Mess Dropdown Menu */}
          {showDropdown && (
            <div className="absolute left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 text-xs">
              <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                আপনার মেসসমূহ
              </div>
              {messes.length === 0 ? (
                <div className="px-3 py-2 text-slate-500 italic">কোনো মেস পাওয়া যায়নি</div>
              ) : (
                messes.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      onSelectMess(m);
                      setShowDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between ${
                      m.id === activeMess?.id ? 'bg-emerald-50 text-emerald-800 font-bold' : 'text-slate-700 font-medium'
                    }`}
                  >
                    <span>{m.name}</span>
                    {m.id === activeMess?.id && <span className="text-emerald-600 font-bold">✓</span>}
                  </button>
                ))
              )}
              <div className="border-t border-slate-100 mt-1 pt-1">
                <button
                  onClick={() => {
                    setShowDropdown(false);
                    onOpenCreateMess();
                  }}
                  className="w-full text-left px-3 py-2 font-bold text-emerald-700 hover:bg-emerald-50 flex items-center gap-1.5"
                >
                  <span>+</span> নতুন মেস খুলুন বা যুক্ত হোন
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Account / Login Button */}
        <div className="relative flex items-center gap-2">
          {user ? (
            <>
              <button
                type="button"
                aria-label={`নোটিফিকেশন${unreadNotifications.length ? `, ${unreadNotifications.length}টি অপঠিত` : ''}`}
                aria-expanded={showNotifications}
                onClick={() => {
                  setShowNotifications((shown) => !shown);
                  setShowUserMenu(false);
                  setShowDropdown(false);
                  fetchNotifications();
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-full text-lg hover:bg-slate-100"
              >
                🔔
                {unreadNotifications.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-red-600 px-1 text-[9px] font-bold leading-4 text-white">
                    {unreadNotifications.length > 9 ? '9+' : unreadNotifications.length}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div
                  role="dialog"
                  aria-label="নোটিফিকেশন"
                  className="absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white text-xs shadow-xl z-50"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
                    <p className="font-bold text-slate-900">নোটিফিকেশন</p>
                    <span className="text-[10px] text-slate-500">
                      অপঠিত {unreadNotifications.length}
                    </span>
                  </div>
                  {notificationError && (
                    <p role="alert" className="m-2 rounded-lg bg-red-50 px-3 py-2 text-red-700">
                      {notificationError}
                    </p>
                  )}
                  {notifications.length === 0 ? (
                    <p className="p-4 text-center text-slate-500">
                      কোনো নোটিফিকেশন নেই।
                    </p>
                  ) : (
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.map((notification) => (
                        <button
                          key={notification.id}
                          type="button"
                          onClick={() => handleMarkNotificationRead(notification)}
                          disabled={markingNotificationId === notification.id}
                          className={`w-full px-3 py-3 text-left hover:bg-slate-50 disabled:opacity-60 ${
                            notification.read_at ? 'bg-white' : 'bg-emerald-50/60'
                          }`}
                        >
                          <span className="flex items-start justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {notification.title}
                            </span>
                            {!notification.read_at && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                            )}
                          </span>
                          <span className="mt-1 block text-slate-600">
                            {notification.message}
                          </span>
                          <span className="mt-1 block text-[10px] text-slate-400">
                            {new Date(notification.created_at).toLocaleString('bn-BD')}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={() => {
                  setShowUserMenu(!showUserMenu);
                  setShowDropdown(false);
                  setShowNotifications(false);
                }}
                className="flex items-center gap-2 text-right hover:opacity-80 transition"
              >
                <div className="hidden sm:block">
                  <p className="text-xs font-bold text-gray-900">{user.name || 'সদস্য'}</p>
                  <p className="text-[10px] text-emerald-600 font-medium">লগইন অবস্থায় আছেন ▼</p>
                </div>
                <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs ring-2 ring-emerald-200">
                  {(user.name || 'U').charAt(0)}
                </div>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 text-xs">
                  <div className="px-3 py-1.5 border-b border-slate-100">
                    <p className="font-bold text-slate-900 truncate">{user.name || 'সদস্য'}</p>
                    {user.email && (
                      <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      onOpenAuth();
                    }}
                    className="w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 font-medium flex items-center gap-1.5"
                  >
                    <span>🔑</span> অ্যাকাউন্ট পরিবর্তন (Switch)
                  </button>
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      onSignOut();
                    }}
                    className="w-full text-left px-3 py-2 text-red-600 hover:bg-red-50 font-bold flex items-center gap-1.5"
                  >
                    <span>🚪</span> লগ-আউট (Sign Out)
                  </button>
                </div>
              )}
            </>
          ) : (
            <button
              onClick={onOpenAuth}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
            >
              লগইন / সাইন-আপ 🔑
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
