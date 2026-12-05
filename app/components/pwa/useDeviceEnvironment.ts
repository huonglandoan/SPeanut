'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type AccessMode = 'pwa' | 'twa' | 'mobile_web' | 'desktop_web';
export type OsPlatform = 'ios' | 'android' | 'desktop';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

interface EnvSnapshot {
  ready: boolean;
  mode: AccessMode;
  os: OsPlatform;
  isStandalone: boolean;
  isMobile: boolean;
  canPromptInstall: boolean;
}

const SERVER_SNAPSHOT: EnvSnapshot = {
  ready: false,
  mode: 'desktop_web',
  os: 'desktop',
  isStandalone: false,
  isMobile: false,
  canPromptInstall: false,
};

const listeners = new Set<() => void>();
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let cachedSnapshot: EnvSnapshot = SERVER_SNAPSHOT;
let storeInitialized = false;
let swRegistered = false;

function emitChange() {
  cachedSnapshot = computeClientSnapshot();
  applyDocumentAttributes(cachedSnapshot);
  listeners.forEach((listener) => listener());
}

function detectOs(): OsPlatform {
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const isTouchMac = platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (/iPad|iPhone|iPod/i.test(ua) || isTouchMac) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

function computeClientSnapshot(): EnvSnapshot {
  if (typeof window === 'undefined') return SERVER_SNAPSHOT;

  const os = detectOs();
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isTwa = typeof document !== 'undefined' && document.referrer.startsWith('android-app://');
  const isMediaStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches;
  const isIosStandalone = nav.standalone === true;
  const isStandalone = isTwa || isMediaStandalone || isIosStandalone;

  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const isNarrowViewport = window.matchMedia('(max-width: 768px)').matches;
  const isMobile = os === 'ios' || os === 'android' || (isCoarsePointer && isNarrowViewport);

  let mode: AccessMode = 'desktop_web';
  if (isTwa) {
    mode = 'twa';
  } else if (isStandalone) {
    mode = 'pwa';
  } else if (isMobile) {
    mode = 'mobile_web';
  }

  return {
    ready: true,
    mode,
    os,
    isStandalone,
    isMobile,
    canPromptInstall: deferredPrompt !== null && !isStandalone,
  };
}

function applyDocumentAttributes(snap: EnvSnapshot) {
  if (typeof document === 'undefined' || !snap.ready) return;
  document.documentElement.dataset.displayMode = snap.isStandalone ? 'standalone' : 'browser';
  document.documentElement.dataset.device = snap.isMobile ? 'mobile' : 'desktop';
  document.documentElement.dataset.os = snap.os;
}

function ensureStoreInitialized() {
  if (storeInitialized || typeof window === 'undefined') return;
  storeInitialized = true;
  cachedSnapshot = computeClientSnapshot();
  applyDocumentAttributes(cachedSnapshot);

  const onBeforeInstallPrompt = (event: Event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    emitChange();
  };

  const onAppInstalled = () => {
    deferredPrompt = null;
    emitChange();
  };

  const standaloneMq = window.matchMedia('(display-mode: standalone)');
  const narrowMq = window.matchMedia('(max-width: 768px)');
  const onMediaChange = () => emitChange();

  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  window.addEventListener('appinstalled', onAppInstalled);
  standaloneMq.addEventListener('change', onMediaChange);
  narrowMq.addEventListener('change', onMediaChange);
}

function subscribe(listener: () => void) {
  ensureStoreInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getClientSnapshot(): EnvSnapshot {
  ensureStoreInitialized();
  return cachedSnapshot;
}

function getServerSnapshot(): EnvSnapshot {
  return SERVER_SNAPSHOT;
}

export function getModeLabel(mode: AccessMode, os: OsPlatform): string {
  switch (mode) {
    case 'twa':
      return 'Ứng dụng Android';
    case 'pwa':
      return os === 'ios'
        ? 'Ứng dụng iOS (PWA)'
        : os === 'android'
        ? 'Ứng dụng Android (PWA)'
        : 'Ứng dụng SPeanut';
    case 'mobile_web':
      return os === 'ios' ? 'Trình duyệt iPhone' : 'Trình duyệt điện thoại';
    default:
      return 'Trình duyệt máy tính';
  }
}

export function getShortBadge(mode: AccessMode): string {
  if (mode === 'twa' || mode === 'pwa') return 'Bản App';
  if (mode === 'mobile_web') return 'Mobile Web';
  return 'Desktop';
}

export function useDeviceEnvironment() {
  const snapshot = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  useEffect(() => {
    if (swRegistered || typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    swRegistered = true;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Bỏ qua âm thầm nếu trình duyệt chặn SW (tab ẩn danh / môi trường hạn chế)
    });
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        deferredPrompt = null;
        emitChange();
      }
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, []);

  return {
    ...snapshot,
    showIosInstallGuide: snapshot.ready && snapshot.os === 'ios' && !snapshot.isStandalone,
    modeLabel: getModeLabel(snapshot.mode, snapshot.os),
    shortBadge: getShortBadge(snapshot.mode),
    promptInstall,
  };
}
