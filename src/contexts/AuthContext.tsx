import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { blink, UserRole } from '@/lib/blink'
import { whmcs } from '@/lib/whmcs'

interface User {
  id: string
  email: string
  displayName?: string
  role?: UserRole
  phone?: string
  avatarUrl?: string
  whmcsClientId?: string
  metadata?: Record<string, any>
}

interface AuthContextType {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  isEmailVerified: boolean
  userRole: UserRole | null
  updateProfile: (data: Partial<User>) => Promise<void>
  signUp: (email: string, password: string, displayName: string, role: UserRole) => Promise<User>
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  sendPasswordResetEmail: (email: string) => Promise<void>
  resendVerificationEmail: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isEmailVerified, setIsEmailVerified] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  function normalizeMetadata(raw: unknown): Record<string, any> {
    if (!raw) return {}
    if (typeof raw === 'object') return raw as Record<string, any>
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw) as Record<string, any>
      } catch {
        return {}
      }
    }
    return {}
  }

  function mapAuthUser(authUser: any): User {
    const metadata = normalizeMetadata(authUser?.metadata)
    return {
      id: authUser.id,
      email: authUser.email || '',
      displayName: authUser.displayName || authUser.display_name || undefined,
      phone: authUser.phone || undefined,
      avatarUrl: authUser.avatarUrl || authUser.avatar_url || undefined,
      role: (metadata.role as UserRole) || 'customer',
      metadata
    }
  }

  async function hydrateUserFromDb(base: User): Promise<User> {
    try {
      // Fetch user data and check provider status in parallel for speed
      const [dbUser, isProvider] = await Promise.all([
        blink.db.users.get<any>(base.id),
        blink.db.serviceProviders.exists({ where: { userId: base.id } }).catch(() => false)
      ])
      
      if (!dbUser) return base

      const dbMetadata = normalizeMetadata(dbUser.metadata)
      const explicitRole = (dbMetadata.role as UserRole) || (dbUser.role as UserRole) || base.role

      // If role is missing (or incorrectly defaulted), infer provider role from provider profile existence
      let inferredRole: UserRole | undefined = explicitRole
      if ((!inferredRole || inferredRole === 'customer') && isProvider) {
        inferredRole = 'provider'
      }

      // If we inferred provider role, persist it for future sessions (non-blocking)
      if (inferredRole === 'provider' && (dbUser.role as UserRole) !== 'provider') {
        // Fire and forget - don't await this
        blink.db.users.update(base.id, {
          role: 'provider',
          metadata: JSON.stringify({ ...(dbMetadata || {}), role: 'provider' })
        }).catch(() => { /* ignore */ })
      }

      // Handle both camelCase (SDK) and snake_case (raw DB) field names
      return {
        ...base,
        displayName: dbUser.displayName ?? dbUser.display_name ?? base.displayName,
        phone: dbUser.phone ?? base.phone,
        avatarUrl: dbUser.avatarUrl ?? dbUser.avatar_url ?? base.avatarUrl,
        whmcsClientId: dbUser.whmcsClientId ?? dbUser.whmcs_client_id ?? base.whmcsClientId,
        metadata: { ...(base.metadata || {}), ...dbMetadata },
        role: inferredRole || 'customer'
      }
    } catch (err) {
      console.warn('hydrateUserFromDb failed:', err)
      return base
    }
  }

  useEffect(() => {
    let cancelled = false

    const unsubscribe = blink.auth.onAuthStateChanged((state) => {
      setIsEmailVerified(state.user?.emailVerified ?? false)
      if (state.user) {
        const mapped = mapAuthUser(state.user)
        setUser(mapped)

        // Hydrate from DB so profile fields/avatar persist across reloads.
        void (async () => {
          const hydrated = await hydrateUserFromDb(mapped)
          if (!cancelled) setUser(hydrated)
        })()
      } else {
        setUser(null)
      }
      setIsLoading(state.isLoading)
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  const updateProfile = async (data: Partial<User>) => {
    const { displayName, email, phone, avatarUrl, metadata } = data

    const updateData: any = {}
    if (displayName !== undefined) updateData.displayName = displayName
    if (email !== undefined) updateData.email = email
    if (phone !== undefined) updateData.phone = phone
    // Map avatarUrl to the auth API (SDK uses avatarUrl)
    if (avatarUrl !== undefined) {
      updateData.avatarUrl = avatarUrl
      // Back-compat: some older implementations used `avatar`
      updateData.avatar = avatarUrl
    }

    if (metadata !== undefined) {
      updateData.metadata = {
        ...(user?.metadata || {}),
        ...metadata
      }
    }

    // Primary: update via auth API
    try {
      await blink.auth.updateMe(updateData)
      // Small delay to allow auth propagation
      await new Promise(resolve => setTimeout(resolve, 100))
      
      // Sync with WHMCS if email or name changed
      if (user?.whmcsClientId && (email || displayName)) {
        try {
          const whmcsUpdateData: any = {}
          if (email) whmcsUpdateData.email = email
          if (displayName) {
            const [firstname, ...lastnameParts] = displayName.split(' ')
            whmcsUpdateData.firstname = firstname
            whmcsUpdateData.lastname = lastnameParts.join(' ') || firstname
          }
          await whmcs.updateClient(Number(user.whmcsClientId), whmcsUpdateData)
          console.log(`[WHMCS] Updated client ${user.whmcsClientId}`)
        } catch (whmcsErr) {
          console.warn('[WHMCS] Failed to sync profile updates:', whmcsErr)
        }
      }
      } catch (err) {
      // Don't block profile saving if the auth-layer update fails.
      // We'll still persist to the `users` table below.
      console.warn('Auth API updateMe failed; falling back to users table:', err)
    }

    // Persist into the `users` table for reliability.
    if (user?.id) {
      const mergedMetadata = (updateData.metadata ?? user.metadata ?? {}) as Record<string, any>

      try {
        // Build update data - SDK automatically converts camelCase to snake_case
        // Use camelCase in code, SDK handles database conversion
        // IMPORTANT: Don't include id or email in update - those are identifiers
        const updateDataToSave: any = {}

        // Only add fields that we're actually updating (skip undefined)
        // Convert empty strings to null to avoid constraint issues
        if (displayName !== undefined) {
          updateDataToSave.displayName = displayName.trim() || null
        }
        if (email !== undefined) {
          updateDataToSave.email = email.trim() || null
        }
        if (phone !== undefined) {
          updateDataToSave.phone = phone.trim() || null
        }
        if (avatarUrl !== undefined) {
          updateDataToSave.avatarUrl = avatarUrl || null
        }
        if (metadata !== undefined) {
          // Always save metadata (even if empty object) to preserve it
          updateDataToSave.metadata = typeof mergedMetadata === 'string'
            ? mergedMetadata
            : JSON.stringify(mergedMetadata)
        }

        // If there's nothing to update, skip database call
        if (Object.keys(updateDataToSave).length > 0) {
          try {
            await blink.db.users.update(user.id, updateDataToSave)
          } catch (updateError: any) {
            // If update fails because record doesn't exist (unlikely), create it
            if (updateError?.code === 'PGRST116' || updateError?.message?.toLowerCase().includes('not found')) {
              await blink.db.users.create({
                id: user.id,
                email: user.email,
                ...updateDataToSave
              })
            } else {
              console.warn('Database update failed (non-critical):', updateError?.message || updateError?.code)
            }
          }
        }

        // If auth doesn't reflect updates (common), merge from DB for UI reliability.
        const dbUser = await blink.db.users.get<any>(user.id)
        if (dbUser) {
          const dbMetadata = normalizeMetadata(dbUser.metadata)
          setUser((prev) => {
            const base = prev ?? { id: user.id, email: user.email }
            return {
              ...base,
              displayName: dbUser.displayName ?? dbUser.display_name ?? base.displayName,
              phone: dbUser.phone ?? base.phone,
              avatarUrl: dbUser.avatarUrl ?? dbUser.avatar_url ?? base.avatarUrl,
              metadata: { ...(base.metadata || {}), ...dbMetadata },
              role: (dbMetadata.role as UserRole) || (dbUser.role as UserRole) || base.role || 'customer'
            }
          })
        }
      } catch (err) {
        console.warn('users table update/merge failed:', err)
      }
    }

    // Refresh from auth.me() to be absolutely sure
    try {
      const me = await blink.auth.me()
      if (me) {
        const mapped = mapAuthUser(me)
        
        // Also merge in DB fields
        const dbUser = await blink.db.users.get<any>(mapped.id).catch(() => null)
        if (dbUser) {
          const dbMetadata = normalizeMetadata(dbUser.metadata)
          setUser({
            ...mapped,
            displayName: dbUser.displayName ?? dbUser.display_name ?? mapped.displayName,
            phone: dbUser.phone ?? mapped.phone,
            avatarUrl: dbUser.avatarUrl ?? dbUser.avatar_url ?? mapped.avatarUrl,
            metadata: { ...mapped.metadata, ...dbMetadata },
            role: (dbMetadata.role as UserRole) || (dbUser.role as UserRole) || mapped.role || 'customer'
          })
        } else {
          setUser(mapped)
        }
      }
    } catch (err) {
      console.warn('blink.auth.me refresh failed:', err)
    }
  }

  const signUp = async (email: string, password: string, displayName: string, role: UserRole): Promise<User> => {
    await blink.auth.signUp({
      email,
      password,
      displayName,
      metadata: { role }
    } as any)

    // Immediately fetch the authenticated user to ensure profile is available
    const authUser = await blink.auth.me()
    if (!authUser) {
      throw new Error('Account created but could not load user session')
    }

    const mapped = mapAuthUser(authUser)

    // Persist role and name into users table for reliable detection across sessions
    try {
      await blink.db.users.update(mapped.id, {
        role,
        displayName,
        metadata: JSON.stringify({ ...(mapped.metadata || {}), role, yourName: displayName })
      })
    } catch {
      // non-blocking
    }

    const hydrated = await hydrateUserFromDb(mapped)
    setUser(hydrated)
    
    return hydrated
  }

  const signIn = async (email: string, password: string) => {
    await blink.auth.signInWithEmail(email, password)

    // The onAuthStateChanged listener will handle hydration
    // We just need to get the auth user to trigger the flow
    const authUser = await blink.auth.me()
    if (authUser) {
      const mapped = mapAuthUser(authUser)
      // Set basic user immediately for fast UI response
      setUser(mapped)
      // Then hydrate in background for full profile
      hydrateUserFromDb(mapped).then(hydrated => {
        setUser(hydrated)
      }).catch(() => { /* already have basic user */ })
    }
  }

  const signOut = async () => {
    await blink.auth.signOut()
  }

  const sendPasswordResetEmail = async (email: string) => {
    await blink.auth.sendPasswordResetEmail(email)
  }

  const resendVerificationEmail = async () => {
    console.log('[AuthContext] Resending verification email using Blink SDK...')
    // Use Blink's built-in email verification - works for logged-in users
    await blink.auth.sendEmailVerification()
    console.log('[AuthContext] Verification email resent successfully')
  }

  const value = {
    user,
    isLoading,
    isAuthenticated: !!user,
    isEmailVerified,
    userRole: user?.role || null,
    updateProfile,
    signUp,
    signIn,
    signOut,
    sendPasswordResetEmail,
    resendVerificationEmail
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
