// app/components/profile/AvatarCropModal.tsx
'use client';
import React, { useState } from 'react';
import Image from 'next/image';
import styles from './AvatarCropModal.module.css';

interface AvatarCropModalProps {
  src: string;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

export default function AvatarCropModal({
  src,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  const [cropScale, setCropScale] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - cropOffset.x, y: e.clientY - cropOffset.y });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setCropOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const handleCropConfirm = () => {
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 150;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);

        const boxSize = 200;
        const ratio = size / boxSize;

        let displayHeight = 200;
        let displayWidth = (img.width / img.height) * 200;
        if (displayWidth < 200) {
          displayWidth = 200;
          displayHeight = (img.height / img.width) * 200;
        }

        const finalWidth = displayWidth * cropScale;
        const finalHeight = displayHeight * cropScale;
        const destX = 100 - finalWidth / 2 + cropOffset.x;
        const destY = 100 - finalHeight / 2 + cropOffset.y;

        ctx.drawImage(
          img,
          destX * ratio,
          destY * ratio,
          finalWidth * ratio,
          finalHeight * ratio
        );
        onConfirm(canvas.toDataURL('image/jpeg', 0.9));
      } else {
        onCancel();
      }
    };
    img.src = src;
  };

  return (
    <div className={styles.cropSection}>
      <h4 className={styles.cropTitle}>Cắt ảnh đại diện</h4>
      <div className={styles.cropWrapper}>
        <div
          className={styles.cropBox}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{ position: 'relative', overflow: 'hidden' }}
        >
          <Image
            src={src}
            alt="Crop area"
            unoptimized
            fill
            style={{
              transform: `translate(calc(-50% + ${cropOffset.x}px), calc(-50% + ${cropOffset.y}px)) scale(${cropScale})`,
              height: '200px',
              width: 'auto',
              top: '50%',
              left: '50%',
              position: 'absolute',
              userSelect: 'none',
              pointerEvents: 'none',
              maxHeight: 'none',
              maxWidth: 'none',
            }}
          />
          <div className={styles.cropMask} />
        </div>
      </div>

      <div className={styles.zoomControl}>
        <label className={styles.zoomLabel}>Phóng to / Thu nhỏ</label>
        <input
          type="range"
          min="1"
          max="3"
          step="0.05"
          value={cropScale}
          onChange={(e) => setCropScale(parseFloat(e.target.value))}
          className={styles.zoomSlider}
        />
      </div>

      <div className={styles.cropActions}>
        <button type="button" onClick={onCancel} className={styles.cropCancelBtn}>
          Hủy
        </button>
        <button type="button" onClick={handleCropConfirm} className={styles.cropConfirmBtn}>
          Xác nhận
        </button>
      </div>
    </div>
  );
}
