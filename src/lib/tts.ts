import type { AccentCode, ListenAccentOption } from '../types';

const ACCENTS: AccentCode[] = ['en-US', 'en-GB', 'en-AU'];

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const exact = voices.filter((v) => v.lang.toLowerCase() === lang.toLowerCase());
  if (exact.length) {
    // Prefer natural / Samantha / Daniel / Karen / Google / Siri voices if present
    const preferred = exact.find((v) => /google|siri|samantha|daniel|karen|alex|yuna|natural|enhanced/i.test(v.name));
    return preferred ?? exact[0];
  }
  const prefix = lang.split('-')[0].toLowerCase();
  const loose = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  return loose[0] ?? null;
}

export function resolveAccent(opt: ListenAccentOption): AccentCode {
  if (opt === 'random') {
    return ACCENTS[Math.floor(Math.random() * ACCENTS.length)];
  }
  return opt;
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
}

export function speakText(text: string, lang: string, rate = 1.0): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
      resolve();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = rate;
      const voice = pickVoice(lang);
      if (voice) u.voice = voice;

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      u.onend = finish;
      u.onerror = finish;
      // Safety timeout in case browser speech engine stalls
      const safetyMs = Math.max(4000, Math.min(18000, text.length * 180));
      setTimeout(finish, safetyMs);
      window.speechSynthesis.speak(u);
    } catch {
      resolve();
    }
  });
}

export function cleanKoreanForSpeech(meaning: string): string {
  return meaning
    .replace(/\([^)]*\)/g, '')
    .replace(/[~·;]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}
