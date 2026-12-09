import { createContext, useContext, useEffect, useState } from 'react'
import { backend } from './lib/store.js'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

/**
 * Tracks the signed-in user, their profile (users/{uid}) and the shared
 * family space (families/{id}) that both of you belong to.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined = still loading
  const [profile, setProfile] = useState(undefined)
  const [family, setFamily] = useState(undefined)

  useEffect(() => backend.onUser(setUser), [])

  useEffect(() => {
    if (!user) { setProfile(user === null ? null : undefined); return }
    return backend.watchProfile(user.uid, setProfile)
  }, [user])

  const familyId = profile?.familyId
  const hasProfile = Boolean(profile)
  useEffect(() => {
    if (!familyId) { setFamily(hasProfile ? null : undefined); return }
    backend.setFamilyId(familyId)
    return backend.watchFamily(familyId, setFamily)
  }, [familyId, hasProfile])

  const loading = user === undefined || (user && profile === undefined) || (familyId && family === undefined)
  const name = profile?.name || user?.name || 'You'

  return (
    <AuthContext.Provider value={{ user, profile, family, loading, name }}>
      {children}
    </AuthContext.Provider>
  )
}
