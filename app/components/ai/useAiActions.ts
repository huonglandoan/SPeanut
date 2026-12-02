// app/components/ai/useAiActions.ts
'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppData } from '../AppDataContext';
import {
  executeAddExtraSessionAction,
  executeCancelAndMakeupAction,
  executeCancelSessionAction,
  executeCreateClassAction,
  executeDeleteClassAction,
  executeUpdateRateAction,
  executeUpdateScheduleAction,
} from './aiActionExecutors';
import {
  DEFAULT_DEMO_CLASSES,
  DEMO_WELCOME_TEXT,
  WELCOME_TEXT,
  type AddExtraSessionPayload,
  type AIResponse,
  type CancelAndMakeupPayload,
  type CancelSessionPayload,
  type ClassPayload,
  type DeleteClassPayload,
  type DemoClassItem,
  type Message,
  type UpdateRatePayload,
  type UpdateSchedulePayload,
} from './types';

function readInitialSetting(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  return localStorage.getItem(key) || fallback;
}

export function useAiActions() {
  const { refreshCalendar, refreshExtraIncomes, refreshProfile } = useAppData();
  const [showSettings, setShowSettings] = useState(false);
  const [ninerouterUrl, setNinerouterUrl] = useState(() =>
    readInitialSetting('speanut_ninerouter_url', 'https://9router.decolua.com')
  );
  const [ninerouterKey, setNinerouterKey] = useState(() =>
    readInitialSetting('speanut_ninerouter_key', '')
  );
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoClasses, setDemoClasses] = useState<DemoClassItem[]>([]);
  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', sender: 'assistant', text: WELCOME_TEXT },
  ]);
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const syncAppData = useCallback(async () => {
    try {
      await Promise.all([refreshCalendar(true), refreshExtraIncomes(true), refreshProfile()]);
    } catch (syncErr) {
      console.warn('Lỗi đồng bộ lại dữ liệu sau thao tác AI:', syncErr);
    }
  }, [refreshCalendar, refreshExtraIncomes, refreshProfile]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('speanut_ninerouter_url', ninerouterUrl);
    localStorage.setItem('speanut_ninerouter_key', ninerouterKey);
    setShowSettings(false);
  };

  const handleStartDemoMode = () => {
    setIsDemoMode(true);
    setDemoClasses(DEFAULT_DEMO_CLASSES);
    setMessages((prev) => [
      ...prev,
      { id: String(Date.now()), sender: 'assistant', text: DEMO_WELCOME_TEXT },
    ]);
  };

  const handleExitDemoMode = () => {
    setIsDemoMode(false);
    setDemoClasses([]);
    setMessages([{ id: 'welcome', sender: 'assistant', text: WELCOME_TEXT }]);
  };

  const sendPrompt = async (promptText: string, clearInput: boolean) => {
    const cleanText = promptText.trim();
    if (!cleanText || isProcessing) return;

    if (clearInput) setInputText('');
    setMessages((prev) => [
      ...prev,
      { id: String(Date.now()), sender: 'user', text: cleanText },
    ]);
    setIsProcessing(true);

    try {
      const lastPayload = [...messages]
        .reverse()
        .find((m) => m.payload && !m.resolved)?.payload;
      const res = await fetch('/api/ai/parse-class', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-ninerouter-url': ninerouterUrl,
          'x-ninerouter-key': ninerouterKey,
        },
        body: JSON.stringify({
          message: cleanText,
          currentPayload: lastPayload,
          isDemoMode,
          demoClasses: isDemoMode ? demoClasses : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || json.error || 'Lỗi xử lý ngôn ngữ.');

      const { type, data, message } = json.data as AIResponse;
      const newMsg: Message = {
        id: String(Date.now() + 1),
        sender: 'assistant',
        text: message || 'Đã xử lý yêu cầu.',
      };

      if (type === 'CREATE_CLASS') newMsg.payload = data as ClassPayload;
      else if (type === 'UPDATE_CLASS_SCHEDULE')
        newMsg.updateSchedulePayload = data as UpdateSchedulePayload;
      else if (type === 'UPDATE_CLASS_RATE')
        newMsg.updateRatePayload = data as UpdateRatePayload;
      else if (type === 'DELETE_CLASS')
        newMsg.deleteClassPayload = data as DeleteClassPayload;
      else if (type === 'CANCEL_CLASS_SESSION')
        newMsg.cancelSessionPayload = data as CancelSessionPayload;
      else if (type === 'ADD_EXTRA_SESSION')
        newMsg.addExtraSessionPayload = data as AddExtraSessionPayload;
      else if (type === 'CANCEL_AND_MAKEUP')
        newMsg.cancelAndMakeupPayload = data as CancelAndMakeupPayload;
      else if (type === 'ANSWER') newMsg.text = (data as { text: string }).text;

      setMessages((prev) => [...prev, newMsg]);
    } catch (err: unknown) {
      const errText =
        err instanceof Error ? err.message : 'Trợ lý AI gặp sự cố. Vui lòng thử lại sau.';
      const cleanMsg = errText.replace(/^(Error|Lỗi):\s*/i, '').trim();
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: `⚠️ ${cleanMsg}`,
          error: true,
        },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const runAction = async (msgId: string, errorPrefix: string, fn: () => Promise<string>) => {
    setIsProcessing(true);
    try {
      const text = await fn();
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msgId ? { ...m, resolved: true } : m)),
        { id: String(Date.now() + 2), sender: 'assistant', text },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      alert(`${errorPrefix}: ${msg}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return {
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
    handleConfirmCreate: (msgId: string, p: ClassPayload) =>
      runAction(msgId, 'Lỗi tạo lớp học', () =>
        executeCreateClassAction(p, isDemoMode, setDemoClasses, syncAppData)
      ),
    handleConfirmUpdateSchedule: (msgId: string, p: UpdateSchedulePayload) =>
      runAction(msgId, 'Lỗi cập nhật lịch', () =>
        executeUpdateScheduleAction(p, isDemoMode, setDemoClasses, syncAppData)
      ),
    handleConfirmUpdateRate: (msgId: string, p: UpdateRatePayload) =>
      runAction(msgId, 'Lỗi đổi thù lao', () =>
        executeUpdateRateAction(p, isDemoMode, setDemoClasses, syncAppData)
      ),
    handleConfirmDeleteClass: (msgId: string, p: DeleteClassPayload) =>
      runAction(msgId, 'Lỗi xóa lớp học', () =>
        executeDeleteClassAction(p, isDemoMode, setDemoClasses, syncAppData)
      ),
    handleConfirmCancelSession: (msgId: string, p: CancelSessionPayload) =>
      runAction(msgId, 'Lỗi ghi nhận buổi nghỉ', () =>
        executeCancelSessionAction(p, isDemoMode, syncAppData)
      ),
    handleConfirmAddExtraSession: (msgId: string, p: AddExtraSessionPayload) =>
      runAction(msgId, 'Lỗi ghi nhận buổi dạy bù', () =>
        executeAddExtraSessionAction(p, isDemoMode, setDemoClasses, syncAppData)
      ),
    handleConfirmCancelAndMakeup: (msgId: string, p: CancelAndMakeupPayload) =>
      runAction(msgId, 'Lỗi ghi nhận nghỉ bù', () =>
        executeCancelAndMakeupAction(p, isDemoMode, setDemoClasses, syncAppData)
      ),
  };
}
