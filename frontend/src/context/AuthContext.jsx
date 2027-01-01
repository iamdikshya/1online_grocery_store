import { useEffect, useState } from 'react'
import { api } from '../services/api'
import { AuthContext } from './authContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api('/auth/me')
      .then((response) => { if (active) setUser(response.data.user) })
      .catch((requestError) => {
        if (!active) return
        if (requestError.status !== 401) setError(requestError.message)
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const login = async (credentials) => {
    const response = await api('/auth/login', { method: 'POST', body: credentials })
    setUser(response.data.user)
    setError('')
    return response.data.user
  }

  const register = async (details) => {
    const response = await api('/auth/register', { method: 'POST', body: details })
    setUser(response.data.user)
    setError('')
    return response.data.user
  }

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' })
    setUser(null)
  }

  const updateUser = (nextUser) => setUser(nextUser)

  return (
    <AuthContext.Provider value={{ user, loading, error, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}
