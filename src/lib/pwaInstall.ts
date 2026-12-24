import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = async (): Promise<'accepted' | 'dismissed' | 'manual'> => {
    if (!deferredPrompt) return 'manual';
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
    return outcome;
  };

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);

  const manualGuide = isIOS
    ? '아이패드·아이폰 Safari: 상단 공유 버튼(□↑) → "홈 화면에 추가"를 눌러 설치하세요.'
    : isAndroid
      ? '갤럭시 Chrome: 오른쪽 위 메뉴(⋮) → "홈 화면에 추가" → "설치"를 누르세요. (카카오톡·네이버 안에서는 먼저 Chrome으로 열어야 해요)'
      : '맥북: Chrome으로 열면 주소창 오른쪽에 설치 아이콘이 뜨고, Safari에서는 상단 메뉴 "파일 → Dock에 추가"로 설치해요. (cmux 내장 창에서는 설치 메뉴가 뜨지 않아요)';

  return {
    canPrompt: !!deferredPrompt,
    isInstalled,
    promptInstall,
    manualGuide,
  };
}
