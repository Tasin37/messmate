'use client';

import { useState, useEffect, useCallback } from 'react';

export default function MealSheet({ activeMess, period, lastMealDate, onMealUpdated }) {
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    if (
      period &&
      Number(period.year) === now.getUTCFullYear() &&
      Number(period.month) === now.getUTCMonth() + 1
    ) {
      return today;
    }
    if (lastMealDate) return lastMealDate;
    if (period) {
      return `${period.year}-${String(period.month).padStart(2, '0')}-01`;
    }
    return today;
  });
  const [activeSlot, setActiveSlot] = useState('lunch');
  const [showAddMealModal, setShowAddMealModal] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [showMealOffModal, setShowMealOffModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Real Database State
  const [members, setMembers] = useState([]);
  const [mealRecords, setMealRecords] = useState([]);
  const [slots, setSlots] = useState([]);
  const [mealPlanDate, setMealPlanDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [mealPlans, setMealPlans] = useState([]);
  const [mealPlanQuantity, setMealPlanQuantity] = useState('1');
  const [savingMealPlan, setSavingMealPlan] = useState('');
  const [mealPlanError, setMealPlanError] = useState('');
  const [mealPlanNotice, setMealPlanNotice] = useState('');
  const [managerMealPlans, setManagerMealPlans] = useState([]);
  const [managerPlanError, setManagerPlanError] = useState('');
  const [recordingPlanId, setRecordingPlanId] = useState('');

  // Add Meal modal state
  const [addMealMemberId, setAddMealMemberId] = useState('');
  const [addMealDate, setAddMealDate] = useState(new Date().toISOString().slice(0, 10));
  const [addMealSlotCode, setAddMealSlotCode] = useState('lunch');
  const [addMealQuantity, setAddMealQuantity] = useState('1');
  const [addMealNote, setAddMealNote] = useState('');

  // Guest modal state
  const [guestHostId, setGuestHostId] = useState('');
  const [guestSlotCode, setGuestSlotCode] = useState('lunch');
  const [guestCount, setGuestCount] = useState(1);
  const [guestNote, setGuestNote] = useState('');

  // Meal off modal state
  const [mealOffMemberId, setMealOffMemberId] = useState('');
  const [mealOffReason, setMealOffReason] = useState('');
  const [mealOffRequests, setMealOffRequests] = useState([]);
  const [mealOffError, setMealOffError] = useState('');
  const [mealOffSubmitting, setMealOffSubmitting] = useState(false);
  const [reviewingMealOffId, setReviewingMealOffId] = useState('');

  const messId = activeMess?.id;
  const isManager = activeMess?.user_role === 'manager';

  // 1. Fetch slots and members
  const fetchMembersAndSlots = useCallback(async () => {
    if (!messId) return;
    try {
      const res = await fetch(`/api/v1/messes/${messId}/members?status=active`);
      const data = await res.json();
      if (data.data) {
        setMembers(data.data);
        if (data.data[0]) {
          setAddMealMemberId((prev) => prev || data.data[0].id);
          setGuestHostId((prev) => prev || data.data[0].id);
          setMealOffMemberId((prev) => {
            if (isManager) return prev || data.data[0].id;
            return activeMess?.member_id || '';
          });
        }
      }
    } catch (err) {
      console.error('Failed to fetch members:', err);
    }
  }, [messId, isManager, activeMess?.member_id]);

  // 2. Fetch meals for date
  const fetchMealsForDate = useCallback(async () => {
    if (!messId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/messes/${messId}/meals?date=${selectedDate}`);
      const data = await res.json();
      if (data.data) {
        setSlots(data.data.slots || []);
        setMealRecords(data.data.meals || []);
      }
    } catch (err) {
      console.error('Failed to fetch meals:', err);
    } finally {
      setLoading(false);
    }
  }, [messId, selectedDate]);

  const fetchMealPlansForDate = useCallback(async () => {
    if (!messId) return;
    try {
      const res = await fetch(
        `/api/v1/messes/${messId}/meal-plans?date=${mealPlanDate}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'আগাম মিলের তথ্য লোড করা যায়নি');
      }
      setMealPlans(data.data?.plans || []);
      setMealPlanError('');
    } catch (err) {
      setMealPlanError(err.message || 'আগাম মিলের তথ্য লোড করা যায়নি');
    }
  }, [messId, mealPlanDate]);

  const fetchManagerMealPlans = useCallback(async () => {
    if (!messId || !isManager) return;
    try {
      const fromDate = new Date().toISOString().slice(0, 10);
      const res = await fetch(
        `/api/v1/messes/${messId}/meal-plans?fromDate=${fromDate}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'আগাম মিলের তালিকা লোড করা যায়নি');
      }
      setManagerMealPlans(data.data?.plans || []);
      setManagerPlanError('');
    } catch (err) {
      setManagerPlanError(err.message || 'আগাম মিলের তালিকা লোড করা যায়নি');
    }
  }, [messId, isManager]);

  const fetchMealOffRequests = useCallback(async () => {
    if (!messId) return;
    try {
      const query = isManager ? '?status=pending' : '';
      const res = await fetch(
        `/api/v1/messes/${messId}/meal-off-requests${query}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'মিল বন্ধের আবেদনের তালিকা লোড করা যায়নি');
      }
      setMealOffRequests(data.data || []);
      setMealOffError('');
    } catch (err) {
      setMealOffError(err.message || 'মিল বন্ধের আবেদনের তালিকা লোড করা যায়নি');
    }
  }, [messId, isManager]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchMembersAndSlots();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchMembersAndSlots]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchMealsForDate();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchMealsForDate]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchMealPlansForDate();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchMealPlansForDate]);

  useEffect(() => {
    if (!isManager) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchManagerMealPlans();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchManagerMealPlans, isManager]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchMealOffRequests();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchMealOffRequests]);

  // Find slot ID by code
  const currentSlotObj = slots.find((s) => s.code === activeSlot) || slots[0];

  // Helper to get quantity for a member and slot
  const getMemberSlotQuantity = (memberId, slotCode) => {
    const slot = slots.find((s) => s.code === slotCode);
    if (!slot) return 0;
    const entry = mealRecords.find(
      (m) => m.member_id === memberId && m.meal_slot_id === slot.id && m.entry_type === 'self'
    );
    return entry ? Number(entry.quantity) : 0;
  };

  // Stepper quantity update -> writes to database!
  const updateQuantity = async (memberId, delta) => {
    if (!activeMess?.id || !currentSlotObj) return;
    const current = getMemberSlotQuantity(memberId, activeSlot);
    const nextQty = Math.max(0, current + delta);

    try {
      const res = await fetch(`/api/v1/messes/${activeMess.id}/meals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId,
          mealDate: selectedDate,
          mealSlotId: currentSlotObj.id,
          quantity: nextQty,
          entryType: 'self',
        }),
      });

      if (res.ok) {
        fetchMealsForDate();
        if (onMealUpdated) onMealUpdated();
      }
    } catch (err) {
      console.error('Failed to save meal:', err);
    }
  };

  // Add Meal (direct entry for any member) -> writes to database!
  const handleAddMeal = async () => {
    if (!activeMess?.id || !addMealMemberId) return;
    const targetSlot = slots.find((s) => s.code === addMealSlotCode) || currentSlotObj;
    if (!targetSlot) return;

    const qty = parseFloat(addMealQuantity);
    if (isNaN(qty) || qty < 0) {
      setErrorMsg('সঠিক মিল সংখ্যা দিন (Enter a valid quantity)');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/v1/messes/${activeMess.id}/meals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: addMealMemberId,
          mealDate: addMealDate,
          mealSlotId: targetSlot.id,
          quantity: qty,
          entryType: 'self',
          note: addMealNote || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message || 'মিল সংরক্ষণে ত্রুটি হয়েছে');
        return;
      }

      setShowAddMealModal(false);
      setAddMealNote('');
      setAddMealQuantity('1');
      // Sync the main date view to what was just entered
      setSelectedDate(addMealDate);
      fetchMealsForDate();
      if (onMealUpdated) onMealUpdated();
    } catch (err) {
      setErrorMsg('মিল সংরক্ষণে ত্রুটি: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Add Guest Meal -> writes to database!
  const handleAddGuestMeal = async () => {
    if (!activeMess?.id || !guestHostId) return;
    const targetSlot = slots.find((s) => s.code === guestSlotCode) || currentSlotObj;
    if (!targetSlot) return;

    try {
      const res = await fetch(`/api/v1/messes/${activeMess.id}/meals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: guestHostId,
          mealDate: selectedDate,
          mealSlotId: targetSlot.id,
          quantity: Number(guestCount),
          entryType: 'guest',
          hostMemberId: guestHostId,
          note: guestNote || 'মেহমান মিল',
        }),
      });

      if (res.ok) {
        alert('মেহমান মিল ডাটাবেজে সংরক্ষিত হয়েছে!');
        setShowGuestModal(false);
        fetchMealsForDate();
        if (onMealUpdated) onMealUpdated();
      }
    } catch (err) {
      alert('মেহমান মিল সংরক্ষণে ত্রুটি: ' + err.message);
    }
  };

  // Submit Meal Off Request -> writes to database!
  const handleMealOff = async () => {
    if (!activeMess?.id || !mealOffMemberId) return;
    const targetSlot = currentSlotObj;
    if (!targetSlot) return;

    setMealOffSubmitting(true);
    setMealOffError('');
    try {
      const res = await fetch(`/api/v1/messes/${activeMess.id}/meal-off-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: mealOffMemberId,
          mealDate: selectedDate,
          mealSlotId: targetSlot.id,
          reason: mealOffReason || 'ব্যক্তিগত কারণ',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'আবেদন পাঠানো যায়নি');
      }

      alert('মিল বন্ধের আবেদন সফলভাবে পাঠানো হয়েছে!');
      setShowMealOffModal(false);
      setMealOffReason('');
      await fetchMealOffRequests();
      if (onMealUpdated) onMealUpdated();
    } catch (err) {
      setMealOffError(err.message || 'আবেদন পাঠাতে ত্রুটি হয়েছে');
    } finally {
      setMealOffSubmitting(false);
    }
  };

  const reviewMealOff = async (request, status) => {
    if (!messId || !isManager) return;

    setReviewingMealOffId(request.id);
    setMealOffError('');
    try {
      const res = await fetch(
        `/api/v1/messes/${messId}/meal-off-requests/${request.id}/review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'আবেদনটি পর্যালোচনা করা যায়নি');
      }

      await fetchMealOffRequests();
      if (status === 'approved' && String(request.meal_date).slice(0, 10) === selectedDate) {
        await fetchMealsForDate();
      }
      if (onMealUpdated) onMealUpdated();
    } catch (err) {
      setMealOffError(err.message || 'আবেদনটি পর্যালোচনা করা যায়নি');
    } finally {
      setReviewingMealOffId('');
    }
  };

  const saveMealPlan = async (mealSlotCode) => {
    if (!messId) return;
    const quantity = Number(mealPlanQuantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 10) {
      setMealPlanError('মিলের সংখ্যা ০-এর বেশি এবং ১০ বা কম হতে হবে');
      return;
    }

    setSavingMealPlan(mealSlotCode);
    setMealPlanError('');
    setMealPlanNotice('');
    try {
      const res = await fetch(`/api/v1/messes/${messId}/meal-plans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mealDate: mealPlanDate,
          mealSlotCode,
          quantity,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'আগাম মিল জানানো যায়নি');
      }
      await fetchMealPlansForDate();
      setMealPlanNotice('আপনার আগাম মিলের ঘোষণা সংরক্ষণ হয়েছে');
    } catch (err) {
      setMealPlanError(err.message || 'আগাম মিল জানানো যায়নি');
    } finally {
      setSavingMealPlan('');
    }
  };

  const cancelMealPlan = async (mealSlotCode) => {
    if (!messId) return;
    setSavingMealPlan(mealSlotCode);
    setMealPlanError('');
    setMealPlanNotice('');
    try {
      const params = new URLSearchParams({
        date: mealPlanDate,
        slot: mealSlotCode,
      });
      const res = await fetch(
        `/api/v1/messes/${messId}/meal-plans?${params.toString()}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'আগাম মিলের ঘোষণা বাতিল করা যায়নি');
      }
      await fetchMealPlansForDate();
      setMealPlanNotice('আগাম মিলের ঘোষণা বাতিল হয়েছে');
    } catch (err) {
      setMealPlanError(err.message || 'আগাম মিলের ঘোষণা বাতিল করা যায়নি');
    } finally {
      setSavingMealPlan('');
    }
  };

  const recordPlannedMeal = async (plan) => {
    if (!messId || !isManager || plan.actual_entry_id) return;
    const date = String(plan.meal_date).slice(0, 10);
    const confirmed = window.confirm(
      `${plan.member_name} - ${date} - ${plan.slot_label}: ${plan.quantity} মিলকে প্রকৃত billable meal হিসেবে এন্ট্রি করবেন?`
    );
    if (!confirmed) return;

    setRecordingPlanId(plan.id);
    setManagerPlanError('');
    try {
      const res = await fetch(`/api/v1/messes/${messId}/meals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: plan.member_id,
          mealDate: date,
          mealSlotId: plan.meal_slot_id,
          quantity: Number(plan.quantity),
          entryType: 'self',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'প্রকৃত মিল এন্ট্রি করা যায়নি');
      }

      await fetchManagerMealPlans();
      if (date === selectedDate) await fetchMealsForDate();
      if (onMealUpdated) onMealUpdated();
    } catch (err) {
      setManagerPlanError(err.message || 'প্রকৃত মিল এন্ট্রি করা যায়নি');
    } finally {
      setRecordingPlanId('');
    }
  };

  // Compute daily totals
  const totalMealsForDate = mealRecords.reduce((sum, r) => sum + Number(r.quantity || 0), 0);
  const guestRecords = mealRecords.filter((r) => r.entry_type === 'guest');
  const mealPlanSlots = [
    { code: 'breakfast', label: 'সকাল', labelEn: 'Breakfast' },
    { code: 'lunch', label: 'দুপুর', labelEn: 'Lunch' },
    { code: 'dinner', label: 'রাত', labelEn: 'Dinner' },
  ];

  return (
    <div className="space-y-4">
      {/* Date & Quick Filters */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-slate-700">তারিখ নির্বাচন (Date)</label>
          <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
            দৈনিক মোট মিল: {totalMealsForDate} টি
          </span>
        </div>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />

        {/* Meal Slot Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
          {[
            { id: 'breakfast', labelBn: 'সকাল', labelEn: 'Breakfast' },
            { id: 'lunch', labelBn: 'দুপুর', labelEn: 'Lunch' },
            { id: 'dinner', labelBn: 'রাত', labelEn: 'Dinner' },
          ].map((tab) => {
            const count = mealRecords
              .filter((m) => m.slot_code === tab.id)
              .reduce((s, r) => s + Number(r.quantity || 0), 0);

            return (
              <button
                key={tab.id}
                onClick={() => setActiveSlot(tab.id)}
                className={`py-2 px-1 rounded-lg text-center transition-all ${
                  activeSlot === tab.id
                    ? 'bg-white text-emerald-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <div>{tab.labelBn}</div>
                <div className="text-[10px] font-medium opacity-80">{count} টি</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Buttons: Add Meal, Guest Meal & Meal Off */}
      <div className="flex gap-2">
        <button
          onClick={() => {
            setAddMealDate(selectedDate);
            setAddMealSlotCode(activeSlot);
            setErrorMsg('');
            setShowAddMealModal(true);
          }}
          className="flex-1 py-2 px-3 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 flex items-center justify-center gap-1.5 shadow-sm"
        >
          <span className="font-extrabold text-lg leading-none">+</span>
          মিল যোগ করুন (Add Meal)
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setShowGuestModal(true)}
          className="flex-1 py-2 px-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:border-emerald-500 flex items-center justify-center gap-1.5 shadow-2xs"
        >
          <span className="text-emerald-600 font-extrabold">+</span>
          মেহমান মিল (Guest Meal)
        </button>

        <button
          onClick={() => setShowMealOffModal(true)}
          className="flex-1 py-2 px-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-amber-700 hover:border-amber-500 flex items-center justify-center gap-1.5 shadow-2xs"
        >
          <span>✋</span>
          মিল বন্ধ (Meal Off)
        </button>
      </div>

      {/* Advance meal plans are separate from billable meal entries. */}
      <section className="bg-white rounded-2xl border border-sky-200 shadow-2xs overflow-hidden">
        <div className="p-3.5 bg-sky-50 border-b border-sky-100 space-y-1">
          <h3 className="text-sm font-bold text-sky-950">
            আগাম মিলের ঘোষণা (Meal Plan)
          </h3>
          <p className="text-[11px] text-sky-800">
            কোন তারিখে কোন বেলার খাবার খাবেন আগে থেকে জানান। এটি প্রকৃত মিলের
            হিসাব বা বিল পরিবর্তন করবে না।
          </p>
        </div>

        <div className="p-3.5 space-y-3">
          <div className="flex items-center gap-3">
            <label
              htmlFor="meal-plan-date"
              className="text-xs font-semibold text-slate-700"
            >
              খাবারের তারিখ
            </label>
            <input
              id="meal-plan-date"
              type="date"
              min={new Date().toISOString().slice(0, 10)}
              value={mealPlanDate}
              onChange={(e) => {
                setMealPlanDate(e.target.value);
                setMealPlanError('');
                setMealPlanNotice('');
              }}
              className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label
              htmlFor="meal-plan-quantity"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              প্রতি বেলার মিল সংখ্যা
            </label>
            <input
              id="meal-plan-quantity"
              type="number"
              min="0.5"
              max="10"
              step="0.5"
              value={mealPlanQuantity}
              onChange={(e) => setMealPlanQuantity(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {mealPlanError && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 rounded-lg px-3 py-2">
              {mealPlanError}
            </p>
          )}
          {mealPlanNotice && (
            <p role="status" className="text-xs text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2">
              {mealPlanNotice}
            </p>
          )}

          <div className="space-y-2">
            {mealPlanSlots.map((slot) => {
              const declarations = mealPlans.filter(
                (plan) => plan.slot_code === slot.code
              );
              const myPlan = declarations.find((plan) => plan.is_mine);
              const isSaving = savingMealPlan === slot.code;

              return (
                <div
                  key={slot.code}
                  className="rounded-xl border border-slate-200 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      {slot.label} ({slot.labelEn})
                    </span>
                    <span className="text-[11px] font-semibold text-sky-700">
                      {declarations.length} জন
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {declarations.length
                      ? declarations
                          .map(
                            (plan) =>
                              `${plan.member_name}${Number(plan.quantity) !== 1 ? ` (${plan.quantity})` : ''}`
                          )
                          .join(', ')
                      : 'এখনও কেউ জানাননি'}
                  </p>
                  {myPlan ? (
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-emerald-700">
                        আপনি {myPlan.quantity} মিলের কথা জানিয়েছেন
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => saveMealPlan(slot.code)}
                          disabled={Boolean(savingMealPlan)}
                          className="text-[11px] font-bold text-sky-700 disabled:opacity-50"
                        >
                          {isSaving ? 'সংরক্ষণ হচ্ছে...' : 'আপডেট'}
                        </button>
                        <button
                          type="button"
                          onClick={() => cancelMealPlan(slot.code)}
                          disabled={Boolean(savingMealPlan)}
                          className="text-[11px] font-bold text-red-600 disabled:opacity-50"
                        >
                          {isSaving ? 'সংরক্ষণ হচ্ছে...' : 'বাতিল'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => saveMealPlan(slot.code)}
                      disabled={Boolean(savingMealPlan)}
                      className="w-full rounded-lg bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
                    >
                      {isSaving ? 'সংরক্ষণ হচ্ছে...' : 'আমি এই বেলায় খাব'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {isManager && (
        <section className="bg-white rounded-2xl border border-violet-200 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-violet-50 border-b border-violet-100 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-violet-950">
                সদস্যদের আগাম মিল (Manager)
              </h3>
              <span className="text-[11px] font-semibold text-violet-700">
                {managerMealPlans.length} টি ঘোষণা
              </span>
            </div>
            <p className="text-[11px] text-violet-800">
              আজ ও পরের দিনের সব ঘোষণা। এন্ট্রি করলে তা প্রকৃত মিলের হিসাবে যোগ হবে।
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {managerPlanError && (
              <p role="alert" className="m-3 text-xs text-red-700 bg-red-50 rounded-lg px-3 py-2">
                {managerPlanError}
              </p>
            )}
            {managerMealPlans.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">
                আজ বা পরের দিনের কোনো আগাম মিলের ঘোষণা নেই।
              </p>
            ) : (
              managerMealPlans.map((plan) => {
                const date = String(plan.meal_date).slice(0, 10);
                const isRecording = recordingPlanId === plan.id;
                return (
                  <div
                    key={plan.id}
                    className="p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {plan.member_name} · {plan.slot_label}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {date} · ঘোষিত {plan.quantity} মিল
                      </p>
                    </div>
                    {plan.actual_entry_id ? (
                      <span className="text-[11px] font-bold text-emerald-700">
                        প্রকৃত এন্ট্রি হয়েছে ({plan.actual_quantity})
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => recordPlannedMeal(plan)}
                        disabled={Boolean(recordingPlanId)}
                        className="rounded-lg bg-violet-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-violet-700 disabled:opacity-50"
                      >
                        {isRecording ? 'এন্ট্রি হচ্ছে...' : 'প্রকৃত মিল এন্ট্রি করুন'}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {isManager ? (
        <section className="bg-white rounded-2xl border border-amber-200 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-amber-50 border-b border-amber-100">
            <h3 className="text-sm font-bold text-amber-950">
              মিল বন্ধের আবেদন (Manager review)
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {mealOffError && (
              <p role="alert" className="m-3 text-xs text-red-700 bg-red-50 rounded-lg px-3 py-2">
                {mealOffError}
              </p>
            )}
            {mealOffRequests.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">কোনো pending আবেদন নেই।</p>
            ) : (
              mealOffRequests.map((request) => {
                const isReviewing = reviewingMealOffId === request.id;
                return (
                  <div
                    key={request.id}
                    className="p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {request.member_name} · {request.slot_label}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {String(request.meal_date).slice(0, 10)}
                        {request.reason ? ` · ${request.reason}` : ''}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => reviewMealOff(request, 'approved')}
                        disabled={Boolean(reviewingMealOffId)}
                        className="rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50"
                      >
                        {isReviewing ? 'পর্যালোচনা হচ্ছে...' : 'অনুমোদন'}
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewMealOff(request, 'rejected')}
                        disabled={Boolean(reviewingMealOffId)}
                        className="rounded-lg bg-slate-200 px-3 py-2 text-[11px] font-bold text-slate-700 disabled:opacity-50"
                      >
                        প্রত্যাখ্যান
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      ) : mealOffRequests.length > 0 && (
        <section className="bg-white rounded-2xl border border-amber-200 shadow-2xs overflow-hidden">
          <div className="p-3.5 bg-amber-50 border-b border-amber-100">
            <h3 className="text-sm font-bold text-amber-950">আমার মিল বন্ধের আবেদন</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {mealOffRequests.map((request) => (
              <div key={request.id} className="p-3.5 flex items-center justify-between gap-3">
                <p className="text-xs text-slate-700">
                  {String(request.meal_date).slice(0, 10)} · {request.slot_label}
                </p>
                <span className="text-[11px] font-bold text-amber-800">
                  {request.status === 'pending'
                    ? 'অপেক্ষমাণ'
                    : request.status === 'approved'
                      ? 'অনুমোদিত'
                      : request.status === 'rejected'
                        ? 'প্রত্যাখ্যাত'
                        : 'বাতিল'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Member Meal Stepper List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-3 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-xs font-bold text-slate-600">
          <span>সদস্য তালিকা (Members - {members.length} জন)</span>
          <span>{activeSlot.toUpperCase()} মিল সংখ্যা</span>
        </div>

        {loading ? (
          <div className="p-6 text-center text-xs text-slate-400">ডাটা লোড হচ্ছে...</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {members.map((m) => {
              const qty = getMemberSlotQuantity(m.id, activeSlot);

              return (
                <div key={m.id} className="p-3.5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-900">{m.display_name}</p>
                    <p className="text-[10px] text-slate-400 font-medium">রুম নং: {m.room_label || 'সিট ১'}</p>
                  </div>

                  {/* Quantity Stepper (auto-saves to DB) */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateQuantity(m.id, -0.5)}
                      className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 active:scale-90 text-slate-700 font-extrabold flex items-center justify-center transition"
                    >
                      -
                    </button>

                    <span className="w-9 text-center font-bold text-sm text-slate-900">
                      {qty}
                    </span>

                    <button
                      onClick={() => updateQuantity(m.id, 0.5)}
                      className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 active:scale-90 text-emerald-700 font-extrabold flex items-center justify-center transition"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Guest Meals Section */}
      {guestRecords.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-2.5">
          <h4 className="text-xs font-bold text-slate-800">আজকের মেহমান মিল (Guest Meals)</h4>
          <div className="space-y-1.5">
            {guestRecords.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between p-2 rounded-lg bg-amber-50/60 border border-amber-100 text-xs"
              >
                <div>
                  <span className="font-bold text-amber-900">হোস্ট: {g.member_name}</span>
                  <span className="text-[10px] text-amber-700 block">{g.note || 'মেহমান'}</span>
                </div>
                <span className="font-extrabold text-amber-900">{g.quantity} টি</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Meal Modal */}
      {showAddMealModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl space-y-3.5">
            <h4 className="font-bold text-sm text-slate-900 border-b pb-2">
              🍽️ মিল এন্ট্রি করুন (Add Meal)
            </h4>

            {errorMsg && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {errorMsg}
              </p>
            )}

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block text-slate-600 font-medium mb-1">সদস্য (Member)</label>
                <select
                  value={addMealMemberId}
                  onChange={(e) => setAddMealMemberId(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name} {m.room_label ? `(${m.room_label})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">তারিখ (Date)</label>
                <input
                  type="date"
                  value={addMealDate}
                  onChange={(e) => setAddMealDate(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">মিল স্লট (Slot)</label>
                <select
                  value={addMealSlotCode}
                  onChange={(e) => setAddMealSlotCode(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                >
                  <option value="breakfast">সকাল (Breakfast)</option>
                  <option value="lunch">দুপুর (Lunch)</option>
                  <option value="dinner">রাত (Dinner)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">মিল সংখ্যা (Quantity)</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.5"
                  value={addMealQuantity}
                  onChange={(e) => setAddMealQuantity(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  ০ = মিল নেই, ০.৫ = আধা মিল, ১ = পূর্ণ মিল
                </p>
              </div>

              <div>
                <label className="block text-slate-600 font-medium mb-1">নোট (Optional)</label>
                <input
                  value={addMealNote}
                  onChange={(e) => setAddMealNote(e.target.value)}
                  placeholder="যেমন: বাসায় থেকে খেয়েছে"
                  className="w-full border border-slate-200 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => { setShowAddMealModal(false); setErrorMsg(''); }}
                className="flex-1 py-2 text-xs font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                বাতিল
              </button>
              <button
                onClick={handleAddMeal}
                disabled={submitting}
                className="flex-1 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? 'সংরক্ষণ হচ্ছে...' : 'মিল যোগ করুন ✓'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Guest Meal Modal */}
      {showGuestModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl space-y-3.5">
            <h4 className="font-bold text-sm text-slate-900 border-b pb-2">
              মেহমান মিল যোগ করুন (Add Guest Meal)
            </h4>
            <div className="space-y-2 text-xs">
              <div>
                <label className="block text-slate-600 font-medium mb-1">হোস্ট সদস্য (Host)</label>
                <select
                  value={guestHostId}
                  onChange={(e) => setGuestHostId(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">মিল স্লট (Slot)</label>
                <select
                  value={guestSlotCode}
                  onChange={(e) => setGuestSlotCode(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2"
                >
                  <option value="breakfast">সকাল (Breakfast)</option>
                  <option value="lunch">দুপুর (Lunch)</option>
                  <option value="dinner">রাত (Dinner)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">সংখ্যা (Count)</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={guestCount}
                  onChange={(e) => setGuestCount(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">নোট / মেহমানের নাম</label>
                <input
                  value={guestNote}
                  onChange={(e) => setGuestNote(e.target.value)}
                  placeholder="যেমন: কাজিন / বন্ধু"
                  className="w-full border border-slate-200 rounded-lg p-2"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowGuestModal(false)}
                className="flex-1 py-2 text-xs font-semibold text-slate-600 border rounded-xl"
              >
                বাতিল
              </button>
              <button
                onClick={handleAddGuestMeal}
                className="flex-1 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700"
              >
                যোগ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Meal Off Modal */}
      {showMealOffModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl space-y-3.5">
            <h4 className="font-bold text-sm text-slate-900 border-b pb-2">
              মিল বন্ধের আবেদন (Meal-Off Request)
            </h4>
            <div className="space-y-2 text-xs">
              {isManager && (
                <div>
                  <label className="block text-slate-600 font-medium mb-1">সদস্য (Member)</label>
                  <select
                    value={mealOffMemberId}
                    onChange={(e) => setMealOffMemberId(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2"
                    required
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.display_name} {m.room_label ? `(${m.room_label})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-slate-600 font-medium mb-1">তারিখ (Date)</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">কারণ (Reason)</label>
                <input
                  value={mealOffReason}
                  onChange={(e) => setMealOffReason(e.target.value)}
                  placeholder="যেমন: বাড়িতে যাবো / অফিসে ডিনার"
                  className="w-full border border-slate-200 rounded-lg p-2"
                />
              </div>
            </div>
            {mealOffError && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 rounded-lg px-3 py-2">
                {mealOffError}
              </p>
            )}
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowMealOffModal(false)}
                disabled={mealOffSubmitting}
                className="flex-1 py-2 text-xs font-semibold text-slate-600 border rounded-xl"
              >
                বাতিল
              </button>
              <button
                onClick={handleMealOff}
                disabled={mealOffSubmitting || !mealOffMemberId || !currentSlotObj}
                className="flex-1 py-2 text-xs font-bold bg-amber-600 text-white rounded-xl hover:bg-amber-700 disabled:opacity-50"
              >
                {mealOffSubmitting ? 'পাঠানো হচ্ছে...' : 'আবেদন পাঠান'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
