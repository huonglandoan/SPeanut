'use client';

import Image from 'next/image';
import { Lock } from 'lucide-react';
import { PET_STAGES } from './petData';
import styles from './PetEvolutionStrip.module.css';

interface PetEvolutionStripProps {
  unlockedLevel: number;
  activeLevel: number;
  onSelectStage: (stageLevel: number) => void;
}

export default function PetEvolutionStrip({
  unlockedLevel,
  activeLevel,
  onSelectStage,
}: PetEvolutionStripProps) {
  return (
    <div className={styles.collectionSection}>
      <span className={styles.collectionTitle}>Bộ sưu tập tiến hóa (chọn dáng bé Đậu)</span>
      <div className={styles.collectionGrid}>
        {PET_STAGES.map((stage) => {
          const unlocked = stage.level <= unlockedLevel;
          const isSelected = activeLevel === stage.level;
          return (
            <button
              key={stage.level}
              type="button"
              disabled={!unlocked}
              onClick={() => onSelectStage(stage.level)}
              className={`${styles.stageCard} ${isSelected ? styles.stageCardActive : ''} ${
                !unlocked ? styles.stageCardLocked : ''
              }`}
              title={
                unlocked
                  ? `${stage.title} (Bấm để chọn hiển thị)`
                  : `${stage.title} — Cần ${stage.minExp} EXP để mở khóa`
              }
            >
              <div className={styles.stageThumbWrap}>
                <Image
                  src={stage.image}
                  alt={stage.shortTitle}
                  fill
                  sizes="40px"
                  unoptimized
                  className={!unlocked ? styles.stageThumbLocked : ''}
                  style={{ objectFit: 'contain' }}
                />
                {!unlocked && (
                  <span className={styles.stageLockBadge}>
                    <Lock size={9} />
                  </span>
                )}
              </div>
              <span className={styles.stageCardLabel}>
                {unlocked ? stage.shortTitle : `${stage.minExp}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
