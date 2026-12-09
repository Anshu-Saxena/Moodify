import { NextResponse } from 'next/server'

/**
 * Optional server-side audio transcription fallback for browsers without Web Speech API.
 * Audio is processed in memory only and never persisted to disk or database.
 * Requires a server-side OPENAI_API_KEY (never exposed to browser code).
 */
export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Server-side audio transcription is not configured. Use a browser with built-in speech recognition (such as Chrome or Edge), or type your note.',
      },
      { status: 501 },
    )
  }

  try {
    const formData = await request.formData()
    const audio = formData.get('audio')
    const language = typeof formData.get('language') === 'string' ? String(formData.get('language')) : 'en'

    if (!(audio instanceof Blob) || audio.size === 0) {
      return NextResponse.json({ error: 'No audio recording was received.' }, { status: 400 })
    }

    const upstreamForm = new FormData()
    upstreamForm.append('file', audio, 'voice-note.webm')
    upstreamForm.append('model', 'whisper-1')
    if (language === 'hi-IN') {
      upstreamForm.append('language', 'hi')
    } else if (language.startsWith('en')) {
      upstreamForm.append('language', 'en')
    }

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: upstreamForm,
    })

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Remote transcription service returned an error. Please try again or type your note.' },
        { status: 502 },
      )
    }

    const data = (await response.json()) as { text?: string }
    return NextResponse.json({ text: typeof data.text === 'string' ? data.text.trim() : '' })
  } catch {
    return NextResponse.json({ error: 'Could not transcribe audio. Please try again.' }, { status: 500 })
  }
}
