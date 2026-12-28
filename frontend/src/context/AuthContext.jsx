import { createContext, useContext, useEffect, useState } from 'react'
import { api, tokens } from '../api/client.js'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(tokens.get()))

  useEffect(() => {
    const expire = () => setUser(null)
    window.addEventListener('auth:expired', expire)
    if (tokens.get()) {
      api('/auth/me/')
        .then(setUser)
        .catch(() => setUser(null))
        .finally(() => setLoading(false))
    }
    return () => window.removeEventListener('auth:expired', expire)
  }, [])

  const start = ({ access, refresh, user: profile }) => {
    tokens.set({ access, refresh })
    setUser(profile)
    return profile
  }

  const value = {
    user,
    loading,
    setUser,
    login: async (body) => start(await api('/auth/login/', { method: 'POST', body })),
    register: async (body) => start(await api('/auth/register/', { method: 'POST', body })),
    logout: async () => {
      const refresh = tokens.get()?.refresh
      tokens.set(null)
      setUser(null)
      if (refresh) {
        await api('/auth/logout/', { method: 'POST', body: { refresh } }).catch(() => {})
      }
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
