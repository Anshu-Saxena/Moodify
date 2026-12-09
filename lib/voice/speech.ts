export type VoiceLanguageId = 'english' | 'hindi' | 'hinglish'

export interface VoiceLanguageOption {
  id: VoiceLanguageId
  label: string
  speechLang: string
  hint: string
}

export const VOICE_LANGUAGES: VoiceLanguageOption[] = [
  {
    id: 'english',
    label: 'English',
    speechLang: 'en-US',
    hint: 'Standard English speech recognition',
  },
  {
    id: 'hinglish',
    label: 'Hinglish',
    speechLang: 'en-IN',
    hint: 'Indian English & mixed Hindi-English phrases',
  },
  {
    id: 'hindi',
    label: 'Hindi',
    speechLang: 'hi-IN',
    hint: 'Hindi speech recognition (हिन्दी)',
  },
]

export function getVoiceLanguage(id: VoiceLanguageId): VoiceLanguageOption {
  return VOICE_LANGUAGES.find((lang) => lang.id === id) ?? VOICE_LANGUAGES[0]
}

export interface BrowserSpeechRecognitionEvent {
  resultIndex: number
  results: {
    length: number
    [index: number]: {
      isFinal: boolean
      [altIndex: number]: { transcript: string }
    }
  }
}

export interface BrowserSpeechRecognitionErrorEvent {
  error: string
  message?: string
}

export interface BrowserSpeechRecognition {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition

interface SpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const w = window as SpeechWindow
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function isMediaRecorderSupported(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(
    typeof MediaRecorder !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function',
  )
}

export function formatRecordingDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export function mapSpeechError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow microphone access in your browser settings and try again.'
    case 'no-speech':
      return 'No speech was detected. Check your microphone and try speaking again.'
    case 'audio-capture':
      return 'No microphone was found. Connect a microphone and try again.'
    case 'network':
      return 'Browser speech recognition could not reach its speech service. Try recording audio for transcription instead.'
    case 'aborted':
      return 'Voice recording was stopped.'
    default:
      return 'Voice recognition ran into an issue. You can try again or type your note.'
  }
}

export function appendTranscriptText(existing: string, addition: string, maxLength: number): string {
  const cleanAddition = addition.trim()
  if (!cleanAddition) return existing
  if (!existing.trim()) return cleanAddition.slice(0, maxLength)

  const needsSpace = !/[\s\n]$/.test(existing)
  const combined = `${existing}${needsSpace ? ' ' : ''}${cleanAddition}`
  return combined.slice(0, maxLength)
}
