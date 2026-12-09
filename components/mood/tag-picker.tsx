'use client'

import { useId, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DEFAULT_TAGS, MAX_TAGS_PER_ENTRY, TAG_MAX_LENGTH } from '@/lib/moods'
import { cn } from '@/lib/utils'

interface TagPickerProps {
  value: string[]
  onChange: (tags: string[]) => void
}

function normalise(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ')
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

export function TagPicker({ value, onChange }: TagPickerProps) {
  const inputId = useId()
  const errorId = useId()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  const { customTags: savedCustomTags, addCustomTag } = useMoodNest()
  const selectedCustom = value.filter((tag) => !DEFAULT_TAGS.includes(tag))
  const allTags = [...DEFAULT_TAGS, ...new Set([...savedCustomTags, ...selectedCustom])]

  function toggle(tag: string) {
    setError(null)
    if (value.includes(tag)) {
      onChange(value.filter((t) => t !== tag))
      return
    }
    if (value.length >= MAX_TAGS_PER_ENTRY) {
      setError(`You can add up to ${MAX_TAGS_PER_ENTRY} tags to one entry.`)
      return
    }
    onChange([...value, tag])
  }

  function addCustom() {
    const tag = normalise(draft)
    if (!tag) {
      setError('Type a tag name first.')
      return
    }
    if (tag.length > TAG_MAX_LENGTH) {
      setError(`Tags can be up to ${TAG_MAX_LENGTH} characters.`)
      return
    }
    if (value.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      setError(`"${tag}" is already selected.`)
      return
    }
    const existingDefault = DEFAULT_TAGS.find((t) => t.toLowerCase() === tag.toLowerCase())
    if (value.length >= MAX_TAGS_PER_ENTRY) {
      setError(`You can add up to ${MAX_TAGS_PER_ENTRY} tags to one entry.`)
      return
    }
    const alreadySaved = savedCustomTags.find((t) => t.toLowerCase() === tag.toLowerCase())
    const finalTag = existingDefault ?? alreadySaved ?? tag
    if (!existingDefault) addCustomTag(finalTag)
    onChange([...value, finalTag])
    setDraft('')
    setError(null)
  }

  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-2" aria-label="Tags">
        {allTags.map((tag) => {
          const selected = value.includes(tag)
          const custom = !DEFAULT_TAGS.includes(tag)
          return (
            <li key={tag}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => toggle(tag)}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  selected
                    ? 'border-sage bg-secondary font-medium text-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-sage/60 hover:text-foreground',
                )}
              >
                {selected && !custom && <Check className="size-3.5" aria-hidden />}
                {tag}
                {selected && custom && (
                  <>
                    <X className="size-3.5" aria-hidden />
                    <span className="sr-only">(remove)</span>
                  </>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      <div>
        <label htmlFor={inputId} className="sr-only">
          Add a custom tag
        </label>
        <div className="flex max-w-sm gap-2">
          <Input
            id={inputId}
            value={draft}
            maxLength={TAG_MAX_LENGTH + 5}
            placeholder="Add your own tag"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => {
              setDraft(e.target.value)
              if (error) setError(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addCustom()
              }
            }}
            className="h-10 bg-card"
          />
          <Button type="button" variant="outline" className="h-10 px-3.5" onClick={addCustom}>
            <Plus aria-hidden />
            Add
          </Button>
        </div>
        {error && (
          <p id={errorId} role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
