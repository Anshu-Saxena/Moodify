import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { getSupabaseEnv } from '@/lib/supabase/env'

const PUBLIC_PATHS = ['/login', '/auth/callback', '/auth/confirm', '/reset-password']

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

export async function proxy(request: NextRequest) {
  const env = getSupabaseEnv()
  if (!env) {
    return NextResponse.next({ request })
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value)
        }
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options)
        }
      },
    },
  })

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  const { pathname, search } = request.nextUrl
  const authenticated = Boolean(user) && !error

  if (!authenticated && (pathname === '/api/journal/analyze' || pathname === '/api/transcribe')) {
    const error =
      pathname === '/api/transcribe'
        ? 'Sign in to transcribe a voice note.'
        : 'Sign in to analyze a journal entry.'
    return NextResponse.json({ error }, { status: 401 })
  }

  if (!authenticated && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    const nextPath = `${pathname}${search}`
    if (nextPath && nextPath !== '/') {
      loginUrl.searchParams.set('next', nextPath)
    }
    return NextResponse.redirect(loginUrl)
  }

  if (authenticated && pathname === '/login') {
    const homeUrl = request.nextUrl.clone()
    homeUrl.pathname = '/'
    homeUrl.searchParams.delete('next')
    return NextResponse.redirect(homeUrl)
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
