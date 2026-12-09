export class JournalSaveError extends Error {
  constructor(readonly reason: 'schema_missing' | 'permission_denied') {
    super(reason)
    this.name = 'JournalSaveError'
  }
}

export function throwJournalSaveError(error: { code?: string; message?: string }): never {
  if (['PGRST205', 'PGRST204', '42P01', '42703'].includes(error.code ?? '')) {
    throw new JournalSaveError('schema_missing')
  }
  if (error.code === '42501') {
    throw new JournalSaveError('permission_denied')
  }
  throw error
}

export function getJournalSaveErrorMessage(error: unknown): string {
  if (error instanceof JournalSaveError) {
    if (error.reason === 'schema_missing') {
      return 'Your Supabase database is missing the journal tables or columns. Run migrations 001–005 in order from the project’s supabase/migrations folder, then try again.'
    }
    return 'Supabase denied permission to save this check-in. Verify the signed-in user and database row-level security policies.'
  }
  return 'We could not save your check-in. Your selection and note are still here—please try again.'
}

export function getProfileUpdateErrorMessage(error: unknown): string {
  if (error instanceof JournalSaveError) {
    if (error.reason === 'schema_missing') {
      return 'Your Supabase database is missing the profile or AI privacy setting schema. Run migrations 001–005 in order from supabase/migrations, then try again.'
    }
    return 'Supabase blocked this profile update. Verify you are signed in and the profiles row-level security policies are installed.'
  }
  return 'We could not save your AI privacy setting. Please try again.'
}
