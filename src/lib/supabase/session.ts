import type { AuthError } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

/** Clears client storage when cookies reference a refresh token Supabase no longer has. */
export async function clearSessionIfStale(
  client: SupabaseClient,
  error: AuthError | null
): Promise<void> {
  if (!error) return
  if (
    error.code !== 'refresh_token_not_found' &&
    error.code !== 'invalid_refresh_token'
  ) {
    return
  }
  await client.auth.signOut()
}
