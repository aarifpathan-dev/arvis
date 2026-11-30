import { useCallback, useEffect, useRef, useState } from 'react';
import { isSpeaking } from '../lib/speech.ts';
import { takeCommand } from '../lib/wake.ts';

interface SpeechAlternative {
  transcript: string;
}

interface SpeechResult {
  isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechAlternative;
}

interface SpeechResultEvent extends Event {
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export type SophiePhase = 'off' | 'standby' | 'follow';

function speechConstructor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const host = window as Window & {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

const FOLLOW_MS = 8_000;
const QUIET_MS = 900;

function isRoomNoise(text: string): boolean {
  const words = text
    .toLowerCase()
    .replace(/[^a-z'\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return true;
  if (words.length === 1 && /^(uh|um|uhh|hmm|hm|ah|oh|eh|the|a|an|and|huh)$/.test(words[0] ?? '')) return true;
  return false;
}

export function useSophie(handlers: {
  onCommand: (text: string) => void | Promise<'dismiss' | 'continue' | void>;
  onWake: () => void;
  onBlocked: () => void;
}): {
  supported: boolean;
  armed: boolean;
  phase: SophiePhase;
  transcript: string;
  toggle: () => void;
  stop: () => void;
} {
  const handlersRef = useRef(handlers);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const armedRef = useRef(false);
  const holdRef = useRef(false);
  const followUntilRef = useRef(0);
  const dismissedRef = useRef(false);
  const lastRef = useRef('');
  const quietTimerRef = useRef(0);
  const [armed, setArmed] = useState(false);
  const [phase, setPhase] = useState<SophiePhase>('off');
  const [transcript, setTranscript] = useState('');
  const supported = speechConstructor() !== null;

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  const stop = useCallback(() => {
    armedRef.current = false;
    holdRef.current = false;
    followUntilRef.current = 0;
    setArmed(false);
    setPhase('off');
    setTranscript('');
    window.clearTimeout(quietTimerRef.current);
    try {
      recognitionRef.current?.stop();
    } catch {
      // The recognizer is already stopped.
    }
  }, []);

  const start = useCallback(() => {
    const Ctor = speechConstructor();
    if (!Ctor || !armedRef.current) return;
    const previous = recognitionRef.current;
    if (previous) {
      previous.onend = null;
      previous.onresult = null;
      previous.onerror = null;
      try {
        previous.stop();
      } catch {
        // Starting a fresh session.
      }
    }
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;
    let latest = '';
    const resumeLater = () => {
      window.setTimeout(() => {
        if (!armedRef.current || isSpeaking() || !holdRef.current) return;
        holdRef.current = false;
        if (dismissedRef.current || Date.now() >= followUntilRef.current) {
          dismissedRef.current = false;
          followUntilRef.current = 0;
          setPhase('standby');
        } else {
          setPhase('follow');
        }
        start();
      }, 1100);
    };
    const accept = (text: string) => {
      if (text === lastRef.current) {
        holdRef.current = false;
        start();
        return;
      }
      const followUp = Date.now() < followUntilRef.current;
      const parsed = takeCommand(text, followUp);
      if (!parsed.heard || (parsed.command.length > 0 && isRoomNoise(parsed.command))) {
        if (followUp) followUntilRef.current = 0;
        setTranscript('');
        setPhase('standby');
        holdRef.current = false;
        start();
        return;
      }
      lastRef.current = text;
      holdRef.current = true;
      if (!parsed.command) {
        dismissedRef.current = false;
        followUntilRef.current = Date.now() + FOLLOW_MS;
        setPhase('follow');
        setTranscript('');
        handlersRef.current.onWake();
        resumeLater();
        return;
      }
      dismissedRef.current = false;
      followUntilRef.current = 0;
      setPhase('standby');
      setTranscript('');
      void Promise.resolve(handlersRef.current.onCommand(parsed.command)).then((mode) => {
        if (mode === 'dismiss') {
          dismissedRef.current = true;
          followUntilRef.current = 0;
          if (armedRef.current) setPhase('standby');
        }
      });
      resumeLater();
    };
    recognition.onresult = (event) => {
      if (isSpeaking() || holdRef.current) return;
      let finalChunk = '';
      let interim = '';
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index];
        const piece = result?.[0]?.transcript ?? '';
        if (result?.isFinal) finalChunk += piece;
        else interim += piece;
      }
      latest = `${finalChunk} ${interim}`.replace(/\s+/g, ' ').trim();
      if (latest) setTranscript(latest);
      window.clearTimeout(quietTimerRef.current);
      quietTimerRef.current = window.setTimeout(() => {
        try {
          recognition.stop();
        } catch {
          // The browser is already closing this sentence.
        }
      }, QUIET_MS);
    };
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        handlersRef.current.onBlocked();
        stop();
      }
    };
    recognition.onend = () => {
      window.clearTimeout(quietTimerRef.current);
      const text = latest.trim();
      latest = '';
      if (!armedRef.current || holdRef.current || isSpeaking()) return;
      if (!text) {
        window.setTimeout(() => {
          if (armedRef.current && !holdRef.current && !isSpeaking()) start();
        }, 280);
        return;
      }
      accept(text);
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      // A session is already running.
    }
  }, [stop]);

  const toggle = useCallback(() => {
    if (armedRef.current) {
      stop();
      return;
    }
    armedRef.current = true;
    setArmed(true);
    setPhase('standby');
    start();
  }, [start, stop]);

  useEffect(() => {
    const release = () => {
      if (!armedRef.current) return;
      holdRef.current = false;
      if (dismissedRef.current || Date.now() >= followUntilRef.current) {
        dismissedRef.current = false;
        followUntilRef.current = 0;
        setPhase('standby');
        start();
        return;
      }
      setPhase('follow');
      start();
    };
    const pause = () => {
      holdRef.current = true;
      try {
        recognitionRef.current?.stop();
      } catch {
        // Recognition already ended.
      }
    };
    window.addEventListener('arvis-speech-start', pause);
    window.addEventListener('arvis-speech-end', release);
    return () => {
      window.removeEventListener('arvis-speech-start', pause);
      window.removeEventListener('arvis-speech-end', release);
    };
  }, [start]);

  useEffect(
    () => () => {
      armedRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // The recognizer is already stopped.
      }
    },
    [],
  );

  useEffect(() => {
    if (phase !== 'follow') return;
    const timer = window.setInterval(() => {
      if (Date.now() > followUntilRef.current && armedRef.current) setPhase('standby');
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  return { supported, armed, phase, transcript, toggle, stop };
}
