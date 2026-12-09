'use client'

import { useId, useState } from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  confirmLabel: string
  onConfirm: () => void
  /** When set, the person must type this phrase before the action unlocks */
  requirePhrase?: string
  destructive?: boolean
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  // Remounting on open resets the typed phrase without an effect.
  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialogContent size="default" className="data-[size=default]:sm:max-w-md">
        {props.open && <ConfirmBody {...props} />}
      </AlertDialogContent>
    </AlertDialog>
  )
}

function ConfirmBody({
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  requirePhrase,
  destructive = true,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('')
  const inputId = useId()
  const unlocked = !requirePhrase || typed.trim() === requirePhrase

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle className="font-serif text-xl">{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>

      {requirePhrase && (
        <div className="space-y-2">
          <label htmlFor={inputId} className="text-sm">
            Type <span className="font-medium">{requirePhrase}</span> to confirm
          </label>
          <Input id={inputId} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="h-10" />
        </div>
      )}

      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <Button
          type="button"
          variant={destructive ? 'destructive' : 'default'}
          disabled={!unlocked}
          onClick={() => {
            onConfirm()
            onOpenChange(false)
          }}
        >
          {confirmLabel}
        </Button>
      </AlertDialogFooter>
    </>
  )
}
