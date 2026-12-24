import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import axios from 'axios'
import { User, UserManager, WebStorageStateStore } from 'oidc-client-ts'
import { AuthContext } from './auth-context'

const authority = import.meta.env.VITE_OIDC_AUTHORITY
const clientId = import.meta.env.VITE_OIDC_CLIENT_ID

const userManager = authority && clientId
  ? new UserManager({
    authority,
    client_id: clientId,
    redirect_uri: import.meta.env.VITE_OIDC_REDIRECT_URI || window.location.origin,
    post_logout_redirect_uri: import.meta.env.VITE_OIDC_POST_LOGOUT_REDIRECT_URI || window.location.origin,
    response_type: 'code',
    scope: import.meta.env.VITE_OIDC_SCOPE || 'openid profile',
    userStore: new WebStorageStateStore({ store: window.sessionStorage }),
    stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
  })
  : null

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!userManager)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!userManager) {
      return
    }

    let active = true
    const handleUserLoaded = (nextUser: User) => {
      if (active) setUser(nextUser)
    }
    const handleUserUnloaded = () => {
      if (active) setUser(null)
    }
    const handleTokenExpired = () => {
      if (active) setUser(null)
    }

    userManager.events.addUserLoaded(handleUserLoaded)
    userManager.events.addUserUnloaded(handleUserUnloaded)
    userManager.events.addAccessTokenExpired(handleTokenExpired)

    const initialize = async () => {
      try {
        const isCallback = new URLSearchParams(window.location.search).has('code')
          || new URLSearchParams(window.location.search).has('error')
        const restoredUser = isCallback
          ? await userManager.signinRedirectCallback()
          : await userManager.getUser()

        if (isCallback) {
          window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.hash}`)
        }
        if (active) setUser(restoredUser && !restoredUser.expired ? restoredUser : null)
      } catch {
        if (active) setError('Sign-in could not be completed. Try again or contact your administrator.')
      } finally {
        if (active) setReady(true)
      }
    }

    void initialize()
    return () => {
      active = false
      userManager.events.removeUserLoaded(handleUserLoaded)
      userManager.events.removeUserUnloaded(handleUserUnloaded)
      userManager.events.removeAccessTokenExpired(handleTokenExpired)
    }
  }, [])

  useEffect(() => {
    if (!userManager) return
    const interceptor = axios.interceptors.request.use(async request => {
      const currentUser = await userManager.getUser()
      if (currentUser && !currentUser.expired) {
        request.headers.Authorization = `Bearer ${currentUser.access_token}`
      }
      return request
    })
    return () => axios.interceptors.request.eject(interceptor)
  }, [])

  const contextValue = useMemo(() => user && userManager
    ? { user, signOut: () => userManager.signoutRedirect() }
    : null, [user])

  if (!userManager) {
    return <AuthMessage title="DCC sign-in is not configured" detail="Set the VITE_OIDC_AUTHORITY and VITE_OIDC_CLIENT_ID frontend environment variables." />
  }
  if (!ready) return <AuthMessage title="Connecting to identity provider" detail="Checking your sign-in session…" />
  if (!user) {
    return (
      <AuthMessage
        title="Sign in to DevOps Command Center"
        detail={error || 'Authenticate with your organization to access infrastructure and delivery data.'}
        action={<button type="button" onClick={() => void userManager.signinRedirect()}>Sign in</button>}
      />
    )
  }

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
}

function AuthMessage({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return (
    <main className="auth-gate">
      <section>
        <h1>{title}</h1>
        <p>{detail}</p>
        {action}
      </section>
    </main>
  )
}
