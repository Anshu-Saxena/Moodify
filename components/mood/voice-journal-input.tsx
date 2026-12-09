'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Loader2, Mic, RotateCcw, Square, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  VOICE_LANGUAGES,
  appendTranscriptText,
  formatRecordingDuration,
  getSpeechRecognitionConstructor,
  getVoiceLanguage,
  isMediaRecorderSupported,
  mapSpeechError,
  type BrowserSpeechRecognition,
  type VoiceLanguageId,
} from '@/lib/voice/speech'
import { cn } from '@/lib/utils'

type VoiceStatus = 'idle' | 'listening' | 'recording' | 'transcribing' | 'error'

interface VoiceJournalInputProps {
  note: string
  maxLength: number
  onNoteChange: (nextNote: string) => void
  disabled?: boolean
}

export function VoiceJournalInput({ note, maxLength, onNoteChange, disabled }: VoiceJournalInputProps) {
  const languageSelectId = useId()
  const [mounted, setMounted] = useState(false)
  const [hasSpeechApi, setHasSpeechApi] = useState(false)
  const [hasRecorderApi, setHasRecorderApi] = useState(false)

  const [languageId, setLanguageId] = useState<VoiceLanguageId>('english')
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const [durationSeconds, setDurationSeconds] = useState(0)
  const [interimText, setInterimText] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const cancelledRef = useRef(false)
  const noteBeforeSessionRef = useRef(note)
  const latestNoteRef = useRef(note)
  const onNoteChangeRef = useRef(onNoteChange)

  useEffect(() => {
    latestNoteRef.current = note
  }, [note])

  useEffect(() => {
    onNoteChangeRef.current = onNoteChange
  }, [onNoteChange])

  useEffect(() => {
    setHasSpeechApi(getSpeechRecognitionConstructor() !== null)
    setHasRecorderApi(isMediaRecorderSupported())
    setMounted(true)
  }, [])

  const stopMediaTracks = useCallback(() => {
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop()
      }
      mediaStreamRef.current = null
    }
  }, [])

  const cleanupCapture = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.onresult = null
      recognitionRef.current.onerror = null
      recognitionRef.current.onend = null
      try {
        recognitionRef.current.abort()
      } catch {
        // Ignore if already stopped
      }
      recognitionRef.current = null
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop()
      } catch {
        // Ignore if already stopped
      }
    }
    mediaRecorderRef.current = null
    audioChunksRef.current = []
    stopMediaTracks()
  }, [stopMediaTracks])

  // Stop any active microphone capture immediately on unmount.
  useEffect(() => {
    return () => {
      cancelledRef.current = true
      cleanupCapture()
    }
  }, [cleanupCapture])

  // Duration timer while listening or recording
  useEffect(() => {
    if (status !== 'listening' && status !== 'recording') {
      return
    }
    setDurationSeconds(0)
    const interval = setInterval(() => {
      setDurationSeconds((prev) => prev + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [status])

  function startSpeechRecognition() {
    const RecognitionCtor = getSpeechRecognitionConstructor()
    if (!RecognitionCtor) return

    cancelledRef.current = false
    noteBeforeSessionRef.current = latestNoteRef.current
    setErrorMessage(null)
    setInterimText('')

    const recognition = new RecognitionCtor()
    const lang = getVoiceLanguage(languageId)
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = lang.speechLang

    recognition.onresult = (event) => {
      if (cancelledRef.current) return
      let finalChunk = ''
      let interimChunk = ''

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        const transcript = result[0]?.transcript ?? ''
        if (result.isFinal) {
          finalChunk += transcript
        } else {
          interimChunk += transcript
        }
      }

      if (finalChunk.trim()) {
        const updated = appendTranscriptText(latestNoteRef.current, finalChunk, maxLength)
        latestNoteRef.current = updated
        onNoteChangeRef.current(updated)
      }
      setInterimText(interimChunk.trim())
    }

    recognition.onerror = (event) => {
      if (cancelledRef.current) return
      if (event.error === 'aborted') {
        setStatus('idle')
        setInterimText('')
        return
      }
      setErrorMessage(mapSpeechError(event.error))
      setStatus('error')
      setInterimText('')
      recognitionRef.current = null
    }

    recognition.onend = () => {
      recognitionRef.current = null
      setInterimText('')
      setStatus((prev) => (prev === 'listening' ? 'idle' : prev))
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
      setStatus('listening')
    } catch {
      recognitionRef.current = null
      setErrorMessage('Could not start speech recognition. Please try again.')
      setStatus('error')
    }
  }

  async function startFallbackRecording() {
    if (!isMediaRecorderSupported()) {
      setErrorMessage('Voice recording is not supported in this browser.')
      setStatus('error')
      return
    }

    cancelledRef.current = false
    noteBeforeSessionRef.current = latestNoteRef.current
    setErrorMessage(null)
    audioChunksRef.current = []

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (cancelledRef.current) {
        for (const track of stream.getTracks()) track.stop()
        return
      }
      mediaStreamRef.current = stream

      const recorder = new MediaRecorder(stream)
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      recorder.onstop = async () => {
        stopMediaTracks()
        const chunks = audioChunksRef.current
        audioChunksRef.current = []
        mediaRecorderRef.current = null

        if (cancelledRef.current || chunks.length === 0) {
          setStatus('idle')
          return
        }

        setStatus('transcribing')
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
          const formData = new FormData()
          formData.append('audio', blob, 'voice-note.webm')
          formData.append('language', getVoiceLanguage(languageId).speechLang)

          const res = await fetch('/api/transcribe', { method: 'POST', body: formData })
          const payload = (await res.json()) as { text?: string; error?: string }

          if (!res.ok) {
            setErrorMessage(payload.error || 'Could not transcribe recording.')
            setStatus('error')
            return
          }

          if (payload.text) {
            const updated = appendTranscriptText(latestNoteRef.current, payload.text, maxLength)
            latestNoteRef.current = updated
            onNoteChangeRef.current(updated)
          }
          setStatus('idle')
        } catch {
          setErrorMessage('Could not reach the transcription service. Please try again or type your note.')
          setStatus('error')
        }
      }

      recorder.start()
      setStatus('recording')
    } catch (err) {
      stopMediaTracks()
      const name = err instanceof Error ? err.name : ''
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMessage(mapSpeechError('not-allowed'))
      } else if (name === 'NotFoundError') {
        setErrorMessage(mapSpeechError('audio-capture'))
      } else {
        setErrorMessage('Could not access your microphone. Please check permissions and try again.')
      }
      setStatus('error')
    }
  }

  function handleStart() {
    if (disabled) return
    if (hasSpeechApi) {
      startSpeechRecognition()
    } else if (hasRecorderApi) {
      void startFallbackRecording()
    } else {
      setErrorMessage('Voice input is not supported in this browser. Please type your note.')
      setStatus('error')
    }
  }

  function handleStop() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // Ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    } else {
      stopMediaTracks()
    }
    setInterimText('')
    if (status === 'listening') {
      setStatus('idle')
    }
  }

  function handleCancel() {
    cancelledRef.current = true
    cleanupCapture()
    setInterimText('')
    // Restore the note to what it was before this cancelled voice session.
    onNoteChangeRef.current(noteBeforeSessionRef.current)
    setStatus('idle')
    setErrorMessage(null)
  }

  if (!mounted) return null

  const isActive = status === 'listening' || status === 'recording'
  const isBusy = isActive || status === 'transcribing'
  const unsupported = !hasSpeechApi && !hasRecorderApi
  const selectedLang = getVoiceLanguage(languageId)

  return (
    <div className="mb-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {!isActive && status !== 'transcribing' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || unsupported}
              onClick={handleStart}
              aria-label={hasSpeechApi ? 'Speak journal note' : 'Record audio for transcription'}
              className="gap-2 border-sage/60 bg-card hover:bg-secondary/60"
            >
              <Mic className="size-4 text-primary" aria-hidden />
              {hasSpeechApi ? 'Speak note' : 'Record for transcription'}
            </Button>
          )}

          {isActive && (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center gap-2 rounded-lg border border-sage bg-secondary/70 px-3 py-1.5 text-sm"
            >
              <span className="size-2 rounded-full bg-primary animate-pulse motion-reduce:animate-none" aria-hidden />
              <span className="font-medium text-foreground">
                {status === 'listening' ? 'Listening' : 'Recording'} ({formatRecordingDuration(durationSeconds)})
              </span>
              <Button type="button" size="sm" variant="default" onClick={handleStop} className="h-7 px-2.5 text-xs">
                <Square className="size-3 fill-current" aria-hidden />
                Stop
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={handleCancel} className="h-7 px-2 text-xs">
                <X className="size-3.5" aria-hidden />
                Cancel
              </Button>
            </div>
          )}

          {status === 'transcribing' && (
            <div
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-2 rounded-lg border bg-secondary/60 px-3 py-1.5 text-sm"
            >
              <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
              <span>Transcribing audio...</span>
            </div>
          )}
        </div>

        {!unsupported && (
          <div className="flex items-center gap-2">
            <label htmlFor={languageSelectId} className="text-xs text-muted-foreground">
              Language
            </label>
            <select
              id={languageSelectId}
              value={languageId}
              disabled={isBusy || disabled}
              onChange={(e) => setLanguageId(e.target.value as VoiceLanguageId)}
              aria-label="Voice recognition language"
              className={cn(
                'h-8 rounded-md border border-input bg-card px-2 text-xs text-foreground outline-none',
                'focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
              )}
            >
              {VOICE_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!hasSpeechApi && hasRecorderApi && status === 'idle' && (
        <p className="text-xs text-muted-foreground">
          Browser speech recognition is unavailable here. Recording sends audio to the server for transcription only and
          is never stored.
        </p>
      )}

      {unsupported && (
        <p className="text-xs text-muted-foreground">
          Voice input is not supported in this browser. You can type your journal note below.
        </p>
      )}

      {isActive && interimText && (
        <p className="rounded-lg border border-dashed bg-background px-3 py-2 text-sm italic text-muted-foreground">
          Hearing ({selectedLang.label}): {interimText}
        </p>
      )}

      {status === 'error' && errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <span>{errorMessage}</span>
          <div className="flex flex-wrap gap-2">
            {!unsupported && (
              <Button type="button" variant="outline" size="sm" onClick={handleStart} className="h-7 gap-1.5 text-xs">
                <RotateCcw className="size-3" aria-hidden />
                Try again
              </Button>
            )}
            {hasSpeechApi && hasRecorderApi && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void startFallbackRecording()}
                className="h-7 gap-1.5 text-xs"
              >
                <Mic className="size-3" aria-hidden />
                Record audio instead
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
