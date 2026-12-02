'use client';

import React, { useMemo, useState } from 'react';
import { getDayOfWeekFromDateStr, getTodayDateStr } from '@/lib/payroll';
import type { GroupedClassDisplay } from '../../services/class/types';
import { recordCalendarInteraction } from '../calendar/calendarSyncTracker';
import sharedStyles from '../../styles/Class.module.css';
import styles from './CreateClassForm.module.css';
import {
  DAY_DISPLAY_ORDER,
  daysOfWeekLabels,
  shiftEndTimeKeepingDuration,
} from './types';

interface CreateClassFormProps {
  classes: GroupedClassDisplay[];
  refreshCalendar: (force?: boolean) => Promise<void>;
  onError: (msg: string | null) => void;
  onSuccess: (msg: string | null) => void;
  onDone: () => void;
}

export default function CreateClassForm({
  classes,
  refreshCalendar,
  onError,
  onSuccess,
  onDone,
}: CreateClassFormProps) {
  const todayStr = getTodayDateStr();
  const [classType, setClassType] = useState<'FIXED' | 'EXTRA'>('FIXED');
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('20:00');
  const [ratePerSession, setRatePerSession] = useState('');
  const [validFrom, setValidFrom] = useState(todayStr);
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [showNameSuggestions, setShowNameSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);

  const uniqueClassNames = useMemo(() => {
    const seen = new Map<string, GroupedClassDisplay>();
    classes.forEach((cls) => {
      if (!seen.has(cls.name)) seen.set(cls.name, cls);
    });
    return Array.from(seen.values());
  }, [classes]);

  const filteredSuggestions = useMemo(() => {
    if (!name.trim()) return uniqueClassNames;
    const q = name.toLowerCase();
    return uniqueClassNames.filter((c) => c.name.toLowerCase().includes(q));
  }, [name, uniqueClassNames]);

  const toggleDay = (dayIndex: number) => {
    setSelectedDays((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex]
    );
  };

  const handleSelectSuggestion = (cls: GroupedClassDisplay) => {
    setName(cls.name);
    setShortName(cls.short_name);
    setRatePerSession(String(cls.currentRate));
    setShowNameSuggestions(false);
  };

  const handleStartTimeChange = (val: string) => {
    setEndTime((prevEnd) => shiftEndTimeKeepingDuration(startTime, prevEnd, val, 120));
    setStartTime(val);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onError(null);
    onSuccess(null);

    if (!name.trim() || !shortName.trim() || !ratePerSession) {
      onError('Vui lòng điền đầy đủ thông tin.');
      return;
    }
    if (startTime >= endTime) {
      onError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    if (classType === 'FIXED' && selectedDays.length === 0) {
      onError('Vui lòng chọn thứ.');
      return;
    }

    const effectiveValidFrom = validFrom || todayStr;
    const daysOfWeek =
      classType === 'FIXED' ? selectedDays : [getDayOfWeekFromDateStr(effectiveValidFrom)];

    setLoading(true);
    try {
      const res = await fetch('/api/class', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          shortName: shortName.trim().toUpperCase(),
          ratePerSession: Number(ratePerSession),
          type: classType,
          daysOfWeek,
          startTime,
          endTime,
          validFrom: effectiveValidFrom,
          validTo: classType === 'EXTRA' ? effectiveValidFrom : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Có lỗi xảy ra khi tạo lớp.');

      recordCalendarInteraction({
        dateStr: effectiveValidFrom,
        allMonths: classType === 'FIXED',
        label: `Tạo lớp mới "${name.trim()}"`,
      });
      onSuccess('Tạo lớp thành công!');
      await refreshCalendar(true);
      onDone();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi tạo lớp.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={styles.formScrollable}>
      <div className={sharedStyles.tabWrapper} style={{ marginBottom: 4 }}>
        <button
          type="button"
          onClick={() => setClassType('FIXED')}
          disabled={loading}
          className={classType === 'FIXED' ? sharedStyles.dayBtnActive : sharedStyles.dayBtn}
          style={{ flex: 1 }}
        >
          Lớp cố định
        </button>
        <button
          type="button"
          onClick={() => setClassType('EXTRA')}
          disabled={loading}
          className={classType === 'EXTRA' ? sharedStyles.dayBtnActive : sharedStyles.dayBtn}
          style={{ flex: 1 }}
        >
          Dạy thêm (Extra)
        </button>
      </div>

      <div className={sharedStyles.fieldPanel} style={{ position: 'relative' }}>
        <input
          type="text"
          className={sharedStyles.fieldInput}
          placeholder="Tên lớp học..."
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setShowNameSuggestions(true);
          }}
          onFocus={() => setShowNameSuggestions(true)}
          onBlur={() => setTimeout(() => setShowNameSuggestions(false), 200)}
          disabled={loading}
          autoComplete="off"
        />
        {showNameSuggestions && filteredSuggestions.length > 0 && (
          <div className={styles.suggestDropdown}>
            {filteredSuggestions.map((cls) => (
              <button
                key={cls.classId}
                type="button"
                className={styles.suggestItem}
                onMouseDown={() => handleSelectSuggestion(cls)}
              >
                <span className={styles.suggestName}>{cls.name}</span>
                <span className={styles.suggestMeta}>
                  {cls.short_name} · {cls.currentRate.toLocaleString()}đ
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={sharedStyles.fieldPanel}>
        <input
          type="text"
          className={sharedStyles.fieldInput}
          placeholder="Mã viết tắt (Ví dụ: T9CB1)..."
          value={shortName}
          onChange={(e) => setShortName(e.target.value.toUpperCase())}
          disabled={loading}
        />
      </div>

      <div className={sharedStyles.fieldPanel}>
        <input
          type="number"
          min={0}
          className={sharedStyles.fieldInput}
          placeholder="Thù lao / buổi (VNĐ)..."
          value={ratePerSession}
          onChange={(e) => setRatePerSession(e.target.value)}
          disabled={loading}
        />
        <div className={sharedStyles.rateChips}>
          {[150000, 180000, 200000, 230000, 250000].map((r) => (
            <button
              key={r}
              type="button"
              className={`${sharedStyles.rateChip} ${
                Number(ratePerSession) === r ? sharedStyles.rateChipActive : ''
              }`}
              onClick={() => setRatePerSession(String(r))}
            >
              {r / 1000}k
            </button>
          ))}
        </div>
      </div>

      <div className={sharedStyles.fieldPanel}>
        <label className={sharedStyles.fieldLabel}>Khung giờ học (Từ - Đến):</label>
        <div className={sharedStyles.fieldRow}>
          <div style={{ flex: 1 }}>
            <input
              type="time"
              className={sharedStyles.fieldInput}
              value={startTime}
              onChange={(e) => handleStartTimeChange(e.target.value)}
              disabled={loading}
            />
          </div>
          <div style={{ flex: 1 }}>
            <input
              type="time"
              className={sharedStyles.fieldInput}
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              disabled={loading}
            />
          </div>
        </div>
      </div>

      <div className={sharedStyles.fieldPanel}>
        <label className={sharedStyles.fieldLabel}>
          {classType === 'FIXED' ? 'Ngày bắt đầu áp dụng lịch:' : 'Ngày dạy lớp Extra:'}
        </label>
        <input
          type="date"
          className={sharedStyles.fieldInput}
          value={validFrom}
          onChange={(e) => setValidFrom(e.target.value)}
          disabled={loading}
        />
      </div>

      {classType === 'FIXED' && (
        <div className={sharedStyles.fieldPanel}>
          <label className={sharedStyles.fieldLabel}>Lịch dạy cố định hàng tuần:</label>
          <div className={sharedStyles.weekGrid}>
            {DAY_DISPLAY_ORDER.map((dayIndex) => (
              <button
                key={dayIndex}
                type="button"
                onClick={() => toggleDay(dayIndex)}
                className={`${sharedStyles.dayBtn} ${
                  selectedDays.includes(dayIndex) ? sharedStyles.dayBtnActive : ''
                }`}
                disabled={loading}
              >
                {daysOfWeekLabels[dayIndex]}
              </button>
            ))}
          </div>
        </div>
      )}

      <button type="submit" className={styles.buttonPrimary} disabled={loading}>
        {loading ? 'ĐANG LƯU...' : 'KHỞI TẠO LỚP HỌC'}
      </button>
    </form>
  );
}
