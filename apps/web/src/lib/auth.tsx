"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  getMe,
  getStoredToken,
  loginAccount,
  logoutAccount,
  registerAccount,
  setStoredToken,
  subscribeTokenChange,
} from "@/lib/api"
import type { AuthMeResponse, AuthTokenResponse } from "@/lib/types"

type AuthUser = {
  user_id: string
  display_name: string
  email: string
  roles: string[]
}

type AuthContextValue = {
  token: string
  user: AuthUser | null
  ready: boolean
  openAuth: (mode?: "login" | "register") => void
  closeAuth: () => void
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error("useAuth must be used inside AuthProvider")
  return value
}

function applyTokenResponse(payload: AuthTokenResponse) {
  setStoredToken(payload.access_token)
  return {
    user_id: payload.user_id,
    display_name: payload.display_name,
    email: "",
    roles: payload.roles,
  } satisfies AuthUser
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState("")
  const [user, setUser] = useState<AuthUser | null>(null)
  const [ready, setReady] = useState(false)
  const [dialog, setDialog] = useState<null | "login" | "register">(null)

  const refreshUser = useCallback(async () => {
    const stored = getStoredToken()
    setToken(stored)
    if (!stored) {
      setUser(null)
      setReady(true)
      return
    }
    try {
      const me = (await getMe(stored)) as AuthMeResponse
      setUser({
        user_id: me.user_id,
        display_name: me.display_name,
        email: me.email,
        roles: me.roles,
      })
    } catch {
      setStoredToken("")
      setToken("")
      setUser(null)
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    void refreshUser()
    return subscribeTokenChange(() => {
      void refreshUser()
    })
  }, [refreshUser])

  const openAuth = useCallback((mode: "login" | "register" = "login") => {
    setDialog(mode)
  }, [])
  const closeAuth = useCallback(() => setDialog(null), [])

  const logout = useCallback(async () => {
    const stored = getStoredToken()
    // Clear the local session first so the UI logs out instantly even when the
    // network is slow or offline, then revoke the token on the server.
    setStoredToken("")
    setToken("")
    setUser(null)
    try {
      if (stored) await logoutAccount(stored)
    } catch {
      // Ignore network errors on logout.
    }
  }, [])

  const value = useMemo(
    () => ({ token, user, ready, openAuth, closeAuth, logout, refreshUser }),
    [token, user, ready, openAuth, closeAuth, logout, refreshUser],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
      {dialog && (
        <AuthDialog
          initialMode={dialog}
          onClose={closeAuth}
          onSuccess={(payload) => {
            setUser(applyTokenResponse(payload))
            setDialog(null)
          }}
        />
      )}
    </AuthContext.Provider>
  )
}

function AuthDialog({
  initialMode,
  onClose,
  onSuccess,
}: {
  initialMode: "login" | "register"
  onClose: () => void
  onSuccess: (payload: AuthTokenResponse) => void
}) {
  const [mode, setMode] = useState(initialMode)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [displayName, setDisplayName] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      const payload =
        mode === "login"
          ? await loginAccount({ email, password })
          : await registerAccount({ email, password, display_name: displayName })
      onSuccess(payload)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể xác thực tài khoản.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="w-full max-w-md rounded-xl bg-paper p-5 text-ink shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-semibold tracking-widest text-rust">
              H²H ACCOUNT
            </p>
            <h2 id="auth-title" className="mt-1 font-display text-2xl font-extrabold">
              {mode === "login" ? "Đăng nhập" : "Tạo tài khoản"}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-sand"
          >
            ×
          </button>
        </div>
        <form className="mt-4 space-y-3" onSubmit={submit}>
          {mode === "register" && (
            <label className="block text-sm font-semibold">
              Tên hiển thị
              <input
                required
                minLength={2}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                className="mt-1 block min-h-11 w-full rounded border border-ink/25 px-3 font-normal"
                placeholder="Nguyễn Văn A"
              />
            </label>
          )}
          <label className="block text-sm font-semibold">
            Email
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 block min-h-11 w-full rounded border border-ink/25 px-3 font-normal"
              placeholder="ban@example.com"
            />
          </label>
          <label className="block text-sm font-semibold">
            Mật khẩu
            <input
              required
              minLength={8}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 block min-h-11 w-full rounded border border-ink/25 px-3 font-normal"
              placeholder="Tối thiểu 8 ký tự"
            />
          </label>
          {error && <p className="text-sm font-semibold text-rust">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-rust px-4 py-2 text-sm font-semibold text-paper hover:bg-[#a73818] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Đang xử lý…" : mode === "login" ? "Đăng nhập" : "Tạo tài khoản"}
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            setError("")
            setMode(mode === "login" ? "register" : "login")
          }}
          className="mt-3 min-h-11 w-full text-sm font-semibold text-rust"
        >
          {mode === "login"
            ? "Chưa có tài khoản? Đăng ký"
            : "Đã có tài khoản? Đăng nhập"}
        </button>
      </div>
    </div>
  )
}
