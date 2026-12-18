'use client';

import { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Check, Droplets, Flame, Heart, Pencil, Sparkles, X } from 'lucide-react';
import { calculateMonthlyPayroll, getTodayDateStr, parseDateParts } from '@/lib/payroll';
import { useAppData } from '../AppDataContext';
import styles from './PeanutPetModal.module.css';
import PetEvolutionStrip from './PetEvolutionStrip';
import {
  buildGreetingQuote,
  EXP_PER_SESSION,
  getYesterdayDateStr,
  HAPPY_MASCOT_IMAGE,
  loadPetState,
  MAX_DAILY_PAT_EXP,
  PAT_QUOTES,
  PET_STAGES,
  resolvePetStage,
  savePetState,
  WATER_DAILY_EXP,
  type StoredPetState,
} from './petData';

interface FloatingParticle {
  id: number;
  xPct: number;
  yPct: number;
  text: string;
}

interface PeanutPetModalProps {
  onClose: () => void;
  onWateredToday?: () => void;
}

export default function PeanutPetModal({ onClose, onWateredToday }: PeanutPetModalProps) {
  const { calendarBundle, extraIncomes, profile } = useAppData();
  const userEmail = profile?.email;

  const todayStr = useMemo(() => getTodayDateStr(), []);
  const { year: currentYear, month: currentMonth } = useMemo(
    () => parseDateParts(todayStr),
    [todayStr]
  );

  const monthStats = useMemo(() => {
    const payroll = calculateMonthlyPayroll({
      bundle: calendarBundle,
      year: currentYear,
      month: currentMonth,
      extraIncomes,
    });
    let completedSessionsCount = 0;
    let todaySessionsCount = 0;
    for (const entry of payroll.sessionLog) {
      if (entry.status === 'OFF') continue;
      if (entry.date <= todayStr) completedSessionsCount += 1;
      if (entry.date === todayStr) todaySessionsCount += 1;
    }
    return {
      completedSessionsCount,
      todaySessionsCount,
      totalMonthSessions: payroll.totalSessions,
    };
  }, [calendarBundle, extraIncomes, currentYear, currentMonth, todayStr]);

  const [petState, setPetState] = useState<StoredPetState>(() => loadPetState(userEmail));
  const [isHappyPose, setIsHappyPose] = useState(false);
  const [jumpKey, setJumpKey] = useState(0);
  const [customQuote, setCustomQuote] = useState<string | null>(null);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(petState.nickname);

  const happyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const particleIdRef = useRef(1);

  const sessionExp = monthStats.completedSessionsCount * EXP_PER_SESSION;
  const totalExp = sessionExp + petState.careExp;
  const { currentStage, nextStage, progressPct, expToNext } = useMemo(
    () => resolvePetStage(totalExp),
    [totalExp]
  );

  const activeStage = useMemo(() => {
    if (petState.selectedStageLevel && petState.selectedStageLevel <= currentStage.level) {
      return PET_STAGES.find((s) => s.level === petState.selectedStageLevel) || currentStage;
    }
    return currentStage;
  }, [petState.selectedStageLevel, currentStage]);

  const wateredToday = petState.lastWaterDate === todayStr;
  const dailyPatsUsed = petState.dailyPatDate === todayStr ? petState.dailyPatCount : 0;

  const speechText =
    customQuote ||
    buildGreetingQuote({
      todaySessionsCount: monthStats.todaySessionsCount,
      completedSessionsCount: monthStats.completedSessionsCount,
      stage: activeStage,
    });

  const persistState = (next: StoredPetState) => {
    setPetState(next);
    savePetState(userEmail, next);
  };

  const spawnParticle = (text: string) => {
    const id = particleIdRef.current++;
    const xPct = 36 + Math.round(Math.random() * 28);
    const yPct = 38 + Math.round(Math.random() * 14);
    setParticles((prev) => [...prev.slice(-5), { id, xPct, yPct, text }]);
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== id));
    }, 950);
  };

  const triggerHappyReaction = (label: string, quote: string) => {
    setIsHappyPose(true);
    setJumpKey((k) => k + 1);
    setCustomQuote(quote);
    spawnParticle(label);

    if (happyTimerRef.current) clearTimeout(happyTimerRef.current);
    happyTimerRef.current = setTimeout(() => {
      setIsHappyPose(false);
    }, 1100);
  };

  const handlePatMascot = () => {
    const nextDailyCount = petState.dailyPatDate === todayStr ? petState.dailyPatCount + 1 : 1;
    const gainExp = nextDailyCount <= MAX_DAILY_PAT_EXP ? 1 : 0;
    const nextState: StoredPetState = {
      ...petState,
      dailyPatDate: todayStr,
      dailyPatCount: nextDailyCount,
      totalPats: petState.totalPats + 1,
      careExp: petState.careExp + gainExp,
    };
    persistState(nextState);
    const quote = PAT_QUOTES[nextState.totalPats % PAT_QUOTES.length];
    triggerHappyReaction(gainExp > 0 ? '+1 ♥' : '♥', quote);
  };

  const handleWaterDaily = () => {
    if (wateredToday) return;
    const yesterdayStr = getYesterdayDateStr(todayStr);
    const nextStreak = petState.lastWaterDate === yesterdayStr ? petState.streak + 1 : 1;
    const nextState: StoredPetState = {
      ...petState,
      lastWaterDate: todayStr,
      streak: nextStreak,
      careExp: petState.careExp + WATER_DAILY_EXP,
    };
    persistState(nextState);
    onWateredToday?.();
    triggerHappyReaction(
      `+${WATER_DAILY_EXP} EXP`,
      `Mát quá đi! Đã nhận +${WATER_DAILY_EXP} EXP (chuỗi ${nextStreak} ngày liên tiếp)!`
    );
  };

  const handleSelectStage = (stageLevel: number) => {
    if (stageLevel > currentStage.level) return;
    const picked = PET_STAGES.find((s) => s.level === stageLevel);
    if (!picked) return;
    persistState({
      ...petState,
      selectedStageLevel: stageLevel === currentStage.level ? null : stageLevel,
    });
    setCustomQuote(picked.tagline);
  };

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim().slice(0, 20) || 'Bé Đậu';
    persistState({ ...petState, nickname: cleaned });
    setNameDraft(cleaned);
    setIsEditingName(false);
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="peanut-pet-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.sheet}>
        <div className={styles.grabHandle} aria-hidden="true" />

        <div className={styles.header}>
          <div className={styles.nameCluster}>
            {isEditingName ? (
              <form className={styles.nameInputForm} onSubmit={handleSaveNickname}>
                <input
                  type="text"
                  className={styles.nameInput}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={20}
                  autoFocus
                  aria-label="Đặt tên bé Đậu"
                />
                <button type="submit" className={styles.saveNameBtn}>
                  Lưu
                </button>
              </form>
            ) : (
              <div className={styles.nameRow}>
                <h2 id="peanut-pet-title" className={styles.petName}>
                  {petState.nickname}
                </h2>
                <button
                  type="button"
                  className={styles.editNameBtn}
                  onClick={() => {
                    setNameDraft(petState.nickname);
                    setIsEditingName(true);
                  }}
                  title="Đổi tên bé Đậu"
                  aria-label="Đổi tên bé Đậu"
                >
                  <Pencil size={12} />
                </button>
              </div>
            )}

            <div className={styles.metaPills}>
              <span className={styles.levelBadge}>
                Cấp {currentStage.level} • {activeStage.title}
              </span>
              {petState.streak > 0 && (
                <span className={styles.streakBadge}>
                  <Flame size={12} />
                  {petState.streak} ngày
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Đóng Góc Nuôi Hạt Đậu"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.stage}>
          <div className={styles.speechBubble}>{speechText}</div>

          {particles.map((p) => (
            <span
              key={p.id}
              className={styles.particle}
              style={{ left: `${p.xPct}%`, top: `${p.yPct}%` }}
            >
              {p.text}
            </span>
          ))}

          <button
            type="button"
            className={styles.mascotBtn}
            onClick={handlePatMascot}
            aria-label={`Chạm cưng nựng ${petState.nickname}`}
          >
            <div
              key={jumpKey}
              className={`${styles.mascotWrap} ${isHappyPose ? styles.mascotJumping : ''}`}
            >
              <Image
                src={isHappyPose ? HAPPY_MASCOT_IMAGE : activeStage.image}
                alt={activeStage.title}
                fill
                sizes="168px"
                unoptimized
                priority
                className={styles.mascotImg}
              />
            </div>
            <div
              className={`${styles.groundShadow} ${isHappyPose ? styles.groundShadowJump : ''}`}
            />
          </button>

          <span className={styles.tapHint}>
            Chạm vào bé Đậu để chơi ({Math.min(dailyPatsUsed, MAX_DAILY_PAT_EXP)}/{MAX_DAILY_PAT_EXP}{' '}
            EXP hôm nay)
          </span>
        </div>

        <div className={styles.progressBlock}>
          <div className={styles.progressHeader}>
            <span>
              <Sparkles
                size={13}
                style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--primary)', marginRight: 5 }}
              />
              {totalExp} EXP
            </span>
            <span className={styles.progressSub}>
              {nextStage ? `Còn ${expToNext} EXP lên ${nextStage.shortTitle}` : 'Đã đạt cấp tối đa!'}
            </span>
          </div>
          <div className={styles.progressTrack}>
            <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className={styles.statsRow}>
          <div className={styles.statChip}>
            <span>Đã dạy T{currentMonth}</span>
            <strong>{monthStats.completedSessionsCount} buổi</strong>
          </div>
          <div className={styles.statChip}>
            <span>Lịch hôm nay</span>
            <strong>{monthStats.todaySessionsCount} ca</strong>
          </div>
        </div>

        <div className={styles.actionRow}>
          <button
            type="button"
            className={`${styles.waterBtn} ${wateredToday ? styles.waterBtnDone : ''}`}
            onClick={handleWaterDaily}
            disabled={wateredToday}
          >
            {wateredToday ? <Check size={17} /> : <Droplets size={17} />}
            {wateredToday ? 'Đã tưới hôm nay' : `Tưới nước (+${WATER_DAILY_EXP})`}
          </button>

          <button type="button" className={styles.patBtn} onClick={handlePatMascot}>
            <Heart size={16} />
            Cưng nựng
          </button>
        </div>

        <PetEvolutionStrip
          unlockedLevel={currentStage.level}
          activeLevel={activeStage.level}
          onSelectStage={handleSelectStage}
        />
      </div>
    </div>
  );
}
