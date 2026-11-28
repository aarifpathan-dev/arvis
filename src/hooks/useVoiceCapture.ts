import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechAlternative {
  transcript: string;
}

interface SpeechResult {
  isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechAlternative;
}

interface SpeechResultEvent extends Event {
  results: ArrayLike<SpeechResult>;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function speechConstructor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const host = window as Window & {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function useVoiceCapture(onTranscript: (text: string, isFinal: boolean) => void): {
  supported: boolean;
  listening: boolean;
  toggle: () => void;
  stop: () => void;
} {
  const callbackRef = useRef(onTranscript);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const [listening, setListening] = useState(false);
  const supported = speechConstructor() !== null;

  useEffect(() => {
    callbackRef.current = onTranscript;
  }, [onTranscript]);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      setListening(false);
    }
  }, []);

  const toggle = useCallback(() => {
    const Ctor = speechConstructor();
    if (!Ctor) return;
    if (listening) {
      stop();
      return;
    }
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let text = '';
      let isFinal = false;
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index];
        text += result?.[0]?.transcript ?? '';
        if (result?.isFinal) isFinal = true;
      }
      callbackRef.current(text.trim(), isFinal);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, [listening, stop]);

  useEffect(
    () => () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // The recognizer is already stopped.
      }
    },
    [],
  );

  return { supported, listening, toggle, stop };
}
