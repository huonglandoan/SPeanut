// app/components/AiAssistant.tsx
'use client';

import React from 'react';
import { Send, Settings, Sparkles, X } from 'lucide-react';
import styles from '../styles/AiAssistant.module.css';
import AiMarkdownText from './ai/AiMarkdownText';
import AiPreviewCards from './ai/AiPreviewCards';
import AiSettingsForm from './ai/AiSettingsForm';
import { DEMO_SUGGESTIONS, type AiAssistantProps } from './ai/types';
import { useAiActions } from './ai/useAiActions';

export default function AiAssistant({ isOpen, onClose }: AiAssistantProps) {
  const {
    showSettings,
    setShowSettings,
    ninerouterUrl,
    setNinerouterUrl,
    ninerouterKey,
    setNinerouterKey,
    isDemoMode,
    messages,
    setMessages,
    inputText,
    setInputText,
    isProcessing,
    chatEndRef,
    handleSaveSettings,
    handleStartDemoMode,
    handleExitDemoMode,
    sendPrompt,
    handleConfirmCreate,
    handleConfirmUpdateSchedule,
    handleConfirmUpdateRate,
    handleConfirmDeleteClass,
    handleConfirmCancelSession,
    handleConfirmAddExtraSession,
    handleConfirmCancelAndMakeup,
  } = useAiActions();

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2 className={styles.headerTitle}>
            <Sparkles size={20} style={{ color: 'var(--primary)' }} />
            <span>Trợ lý Peanut AI</span>
          </h2>
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setShowSettings(!showSettings)}
              title="Cài đặt kết nối 9Router"
            >
              <Settings size={18} />
            </button>
            <button type="button" className={styles.closeBtn} onClick={onClose} title="Đóng">
              <X size={18} />
            </button>
          </div>
        </div>

        {isDemoMode && (
          <div
            style={{
              backgroundColor: 'rgba(255, 176, 0, 0.08)',
              borderBottom: '1px solid rgba(255, 176, 0, 0.15)',
              padding: '10px 24px',
              display: 'flex',
              alignItems: 'center',
              fontSize: '13px',
              color: '#FFB000',
              fontWeight: 600,
              gap: '8px',
            }}
          >
            <span>🎮 Bạn đang ở Chế độ Chạy thử (Demo)</span>
            <button
              type="button"
              style={{
                background: 'none',
                border: 'none',
                color: '#FFB000',
                textDecoration: 'underline',
                cursor: 'pointer',
                marginLeft: 'auto',
                fontWeight: 700,
                fontSize: '12px',
              }}
              onClick={handleExitDemoMode}
            >
              Thoát Demo
            </button>
          </div>
        )}

        <div className={styles.content}>
          {showSettings ? (
            <AiSettingsForm
              ninerouterUrl={ninerouterUrl}
              setNinerouterUrl={setNinerouterUrl}
              ninerouterKey={ninerouterKey}
              setNinerouterKey={setNinerouterKey}
              onSave={handleSaveSettings}
              onCancel={() => setShowSettings(false)}
            />
          ) : (
            <>
              <div className={styles.chatMessages}>
                {messages.map((msg) => {
                  const cardHasWarningBanner = Boolean(
                    (msg.payload ||
                      msg.updateSchedulePayload ||
                      msg.addExtraSessionPayload ||
                      msg.cancelAndMakeupPayload) &&
                      msg.text.includes('⚠️')
                  );
                  return (
                    <div
                      key={msg.id}
                      className={`${styles.messageRow} ${
                        msg.sender === 'user' ? styles.userRow : styles.assistantRow
                      }`}
                    >
                      <div
                        className={`${styles.messageBubble} ${
                          msg.sender === 'user' ? styles.userBubble : styles.assistantBubble
                        }`}
                      >
                        {!cardHasWarningBanner && <AiMarkdownText text={msg.text} />}

                        {msg.id === 'welcome' && !isDemoMode && (
                          <div style={{ marginTop: '12px' }}>
                            <button
                              type="button"
                              style={{
                                backgroundColor: 'var(--primary)',
                                color: 'white',
                                border: 'none',
                                padding: '8px 14px',
                                borderRadius: '10px',
                                fontWeight: 700,
                                fontSize: '12.5px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                transition: 'transform 0.2s ease',
                                boxShadow: '0 4px 10px rgba(115, 91, 242, 0.2)',
                              }}
                              onClick={handleStartDemoMode}
                              onMouseOver={(e) => (e.currentTarget.style.transform = 'scale(1.03)')}
                              onMouseOut={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                            >
                              🚀 Bắt đầu Chạy thử Tương tác (Demo)
                            </button>
                          </div>
                        )}

                        <AiPreviewCards
                          msg={msg}
                          isProcessing={isProcessing}
                          onDismiss={(id) =>
                            setMessages((prev) => prev.filter((m) => m.id !== id))
                          }
                          onConfirmCreate={handleConfirmCreate}
                          onConfirmUpdateSchedule={handleConfirmUpdateSchedule}
                          onConfirmUpdateRate={handleConfirmUpdateRate}
                          onConfirmDeleteClass={handleConfirmDeleteClass}
                          onConfirmCancelSession={handleConfirmCancelSession}
                          onConfirmAddExtraSession={handleConfirmAddExtraSession}
                          onConfirmCancelAndMakeup={handleConfirmCancelAndMakeup}
                        />
                      </div>
                    </div>
                  );
                })}

                {isProcessing && (
                  <div className={`${styles.messageRow} ${styles.assistantRow}`}>
                    <div className={`${styles.messageBubble} ${styles.assistantBubble}`}>
                      <div className={styles.typingIndicator}>
                        <span className={styles.dot}></span>
                        <span className={styles.dot}></span>
                        <span className={styles.dot}></span>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {isDemoMode && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                    padding: '10px 0',
                    borderTop: '1px dashed var(--border)',
                  }}
                >
                  <p
                    style={{
                      width: '100%',
                      fontSize: '11px',
                      color: 'var(--muted-foreground)',
                      margin: '0 0 2px 0',
                      fontWeight: 600,
                    }}
                  >
                    💡 Chọn câu lệnh mẫu để chạy thử hệ thống:
                  </p>
                  {DEMO_SUGGESTIONS.map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      style={{
                        backgroundColor: 'var(--muted)',
                        border: '1.5px solid var(--border)',
                        color: 'var(--text-main)',
                        padding: '6px 12px',
                        borderRadius: '20px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseOver={(e) => {
                        e.currentTarget.style.borderColor = 'var(--primary)';
                        e.currentTarget.style.backgroundColor = 'rgba(115, 91, 242, 0.05)';
                      }}
                      onMouseOut={(e) => {
                        e.currentTarget.style.borderColor = 'var(--border)';
                        e.currentTarget.style.backgroundColor = 'var(--muted)';
                      }}
                      onClick={() => sendPrompt(chip.prompt, true)}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}

              <div className={styles.chatInputRow}>
                <input
                  type="text"
                  className={styles.chatInput}
                  placeholder="Hỏi lương, sửa lịch hoặc mô tả lớp..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendPrompt(inputText, true)}
                  disabled={isProcessing}
                />
                <button
                  type="button"
                  className={styles.sendBtn}
                  onClick={() => sendPrompt(inputText, true)}
                  disabled={!inputText.trim() || isProcessing}
                >
                  <Send size={16} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
