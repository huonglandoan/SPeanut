'use client';

import React, { useEffect, useMemo, useState } from 'react';
import styles from '../styles/Class.module.css';
import type { GroupedClassDisplay } from '../services/class/types';
import { useAppData } from '../components/AppDataContext';
import { SkeletonCard } from '../components/Loader';
import ClassCard from '../components/class/ClassCard';
import CreateClassForm from '../components/class/CreateClassForm';
import ClassEditModal from '../components/class/ClassEditModal';

export default function FixedClassForm({ activeNav }: { activeNav?: number }) {
  const { classes, classesLoading, refreshCalendar } = useAppData();

  const [activeTab, setActiveTab] = useState<'LIST' | 'CREATE'>('LIST');
  const [createFormVersion, setCreateFormVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showEndedClasses, setShowEndedClasses] = useState(false);
  const [editingClass, setEditingClass] = useState<GroupedClassDisplay | null>(null);

  useEffect(() => {
    if (activeNav === 0) {
      refreshCalendar();
    }
  }, [activeNav, refreshCalendar]);

  const { activeClasses, endedClasses } = useMemo(() => {
    const active: GroupedClassDisplay[] = [];
    const ended: GroupedClassDisplay[] = [];
    for (const c of classes) {
      if (c.isStopped) ended.push(c);
      else active.push(c);
    }
    return { activeClasses: active, endedClasses: ended };
  }, [classes]);

  return (
    <div className={styles.Card}>
      <div className={styles.tabWrapper}>
        <button
          type="button"
          onClick={() => {
            setActiveTab('LIST');
            setError(null);
            setSuccess(null);
          }}
          className={activeTab === 'LIST' ? styles.dayBtnActive : styles.dayBtn}
        >
          Danh sách ({classes.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setSuccess(null);
            setActiveTab('CREATE');
          }}
          className={activeTab === 'CREATE' ? styles.dayBtnActive : styles.dayBtn}
        >
          Tạo lớp mới
        </button>
      </div>

      {error && <p className={styles.errorText}>{error}</p>}
      {success && <p className={styles.successText}>{success}</p>}

      {activeTab === 'LIST' && (
        <div className={styles.classList}>
          {classesLoading && classes.length === 0 ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : classes.length === 0 ? (
            <p className={styles.emptyText}>Chưa có lớp học nào.</p>
          ) : null}

          {activeClasses.map((cls) => (
            <ClassCard key={cls.classId} cls={cls} onOpenEdit={setEditingClass} />
          ))}

          {endedClasses.length > 0 && (
            <div className={styles.endedSectionWrap}>
              <button
                type="button"
                className={styles.olderToggleBtn}
                onClick={() => setShowEndedClasses((prev) => !prev)}
                style={{ alignSelf: 'flex-start', margin: '4px 0' }}
              >
                <span className={styles.olderToggleIcon}>
                  {showEndedClasses ? '▲' : '▼'}
                </span>
                {showEndedClasses
                  ? 'Ẩn lớp đã ngừng / kết thúc'
                  : `Lớp đã ngừng / kết thúc (${endedClasses.length})`}
              </button>
              {showEndedClasses &&
                endedClasses.map((cls) => (
                  <ClassCard key={cls.classId} cls={cls} onOpenEdit={setEditingClass} />
                ))}
            </div>
          )}
        </div>
      )}

      <div style={{ display: activeTab === 'CREATE' ? 'block' : 'none' }}>
        <CreateClassForm
          key={createFormVersion}
          classes={classes}
          refreshCalendar={refreshCalendar}
          onError={setError}
          onSuccess={setSuccess}
          onDone={() => {
            setCreateFormVersion((v) => v + 1);
            setActiveTab('LIST');
          }}
        />
      </div>

      {editingClass && (
        <ClassEditModal
          key={editingClass.classId}
          editingClass={editingClass}
          refreshCalendar={refreshCalendar}
          onClose={() => setEditingClass(null)}
          onSuccess={(msg) => setSuccess(msg)}
        />
      )}
    </div>
  );
}
