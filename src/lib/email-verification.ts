import { blink } from './blink'

// Edge function URL for sending verification emails
// NOTE: This custom email verification system is kept for backward compatibility
// but is NO LONGER used for new signups - Blink SDK handles email verification automatically.
// Use blink.auth.sendEmailVerification() for logged-in users to resend verification emails.
const VERIFICATION_EMAIL_FUNCTION_URL = 'https://qxo4y99d--verification-email.functions.blink.new'

/**
 * Generates a secure verification token and stores it in the database
 * NOTE: This is kept for backward compatibility but new signups use Blink's built-in verification
 */
async function generateVerificationToken(userId: string): Promise<string> {
  // Generate a random token
  const tokenArray = new Uint8Array(32)
  crypto.getRandomValues(tokenArray)
  const token = Array.from(tokenArray, byte => byte.toString(16).padStart(2, '0')).join('')
  
  // Create hash for storage (don't store raw token)
  const encoder = new TextEncoder()
  const data = encoder.encode(token)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const tokenHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  
  // Create lookup hash (first 16 chars of token, hashed) for fast lookups
  const lookupData = encoder.encode(token.substring(0, 16))
  const lookupBuffer = await crypto.subtle.digest('SHA-256', lookupData)
  const lookupArray = Array.from(new Uint8Array(lookupBuffer))
  const lookupHash = lookupArray.map(b => b.toString(16).padStart(2, '0')).join('')
  
  // Set expiration (24 hours from now)
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  
  // Delete any existing tokens for this user
  try {
    await blink.db.sql(`DELETE FROM email_verification_tokens WHERE user_id = ?`, [userId])
  } catch {
    // Table might not exist or other issue - continue anyway
  }
  
  // Store the token
  const tokenId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
  
  await blink.db.emailVerificationTokens.create({
    id: tokenId,
    userId,
    tokenHash,
    lookupHash,
    expiresAt,
    createdAt: new Date().toISOString()
  })
  
  console.log(`[EmailVerification] Token generated for user ${userId}, expires: ${expiresAt}`)
  
  return token
}

/**
 * Sends a verification email to the current user using the edge function
 * 
 * DEPRECATED: Use blink.auth.sendEmailVerification() instead for new code.
 * This function is kept for backward compatibility with existing verification tokens.
 */
export async function sendVerificationEmail(): Promise<{ success: boolean; error?: string }> {
  try {
    // Get current user
    const user = await blink.auth.me()
    if (!user) {
      console.warn('[EmailVerification] No authenticated user found')
      return { success: false, error: 'No authenticated user' }
    }

    // Check if already verified
    if (user.emailVerified) {
      console.log('[EmailVerification] Email already verified')
      return { success: true }
    }

    console.log('[EmailVerification] Generating verification token for:', user.email)
    
    // Generate a verification token
    const token = await generateVerificationToken(user.id)
    
    console.log('[EmailVerification] Calling edge function to send email...')
    console.log('[EmailVerification] Edge function URL:', VERIFICATION_EMAIL_FUNCTION_URL)
    
    const requestBody = {
      action: 'send-verification',
      email: user.email,
      userName: user.displayName || user.email?.split('@')[0] || 'there',
      verificationToken: token
    }
    
    console.log('[EmailVerification] Request payload:', JSON.stringify({ 
      ...requestBody, 
      verificationToken: requestBody.verificationToken ? '[REDACTED]' : undefined 
    }))

    // Call the edge function to send the email
    const response = await fetch(VERIFICATION_EMAIL_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    })

    console.log('[EmailVerification] Edge function response status:', response.status)
    
    const result = await response.json()
    console.log('[EmailVerification] Edge function response:', JSON.stringify(result))
    
    if (!response.ok) {
      console.error('[EmailVerification] Edge function error:', result)
      return { success: false, error: result.error || result.details || 'Failed to send email' }
    }
    
    if (result.success) {
      console.log('[EmailVerification] Email sent successfully via edge function! MessageId:', result.messageId)
      return { success: true }
    } else {
      console.error('[EmailVerification] Edge function returned but email was not sent:', result)
      return { success: false, error: result.error || 'Email was not delivered' }
    }
    
  } catch (error: any) {
    console.error('[EmailVerification] Error:', error)
    return { success: false, error: error?.message || 'Failed to send verification email' }
  }
}

/**
 * Sends verification email with retry logic.
 * 
 * DEPRECATED: This is no longer needed - Blink SDK automatically sends verification email during signup.
 * For resending verification emails to logged-in users, use blink.auth.sendEmailVerification() instead.
 * This function is kept only for backward compatibility.
 */
export async function sendVerificationEmailWithRetry(
  maxRetries: number = 3,
  delayMs: number = 1000
): Promise<{ success: boolean; error?: string }> {
  let lastError = ''
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`[EmailVerification] Attempt ${attempt} of ${maxRetries}`)
    
    // Before each attempt, verify we have a valid session
    try {
      const user = await blink.auth.me()
      if (!user) {
        console.log(`[EmailVerification] No user session yet on attempt ${attempt}`)
        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, delayMs))
          delayMs *= 1.5 // Exponential backoff
          continue
        }
        return { success: false, error: 'No authenticated user session' }
      }
      
      // User is available, try to send verification email
      const result = await sendVerificationEmail()
      
      if (result.success) {
        return result
      }
      
      lastError = result.error || 'Unknown error'
      console.log(`[EmailVerification] Attempt ${attempt} failed: ${lastError}`)
    } catch (err: any) {
      lastError = err?.message || 'Exception during verification'
      console.error(`[EmailVerification] Exception on attempt ${attempt}:`, err)
    }
    
    // If not the last attempt, wait before retrying
    if (attempt < maxRetries) {
      console.log(`[EmailVerification] Waiting ${delayMs}ms before retry...`)
      await new Promise(resolve => setTimeout(resolve, delayMs))
      delayMs *= 1.5 // Exponential backoff
    }
  }
  
  return { success: false, error: lastError || 'Failed to send verification email after multiple attempts' }
}

/**
 * Verifies the email using a token (from verification link)
 */
export async function verifyEmailWithToken(token: string): Promise<{ success: boolean; error?: string }> {
  try {
    console.log('[EmailVerification] Verifying token...')
    
    // Hash the token for lookup
    const encoder = new TextEncoder()
    const data = encoder.encode(token)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    const tokenHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
    
    // Look up the token in the database
    const tokens = await blink.db.emailVerificationTokens.list({
      where: { tokenHash },
      limit: 1
    }) as any[]
    
    if (!tokens || tokens.length === 0) {
      console.warn('[EmailVerification] Token not found')
      return { success: false, error: 'Invalid verification token' }
    }
    
    const tokenRecord = tokens[0]
    
    // Check if token is expired
    const expiresAt = new Date(tokenRecord.expiresAt || tokenRecord.expires_at)
    if (expiresAt < new Date()) {
      console.warn('[EmailVerification] Token expired')
      // Delete the expired token
      await blink.db.emailVerificationTokens.delete(tokenRecord.id)
      return { success: false, error: 'Verification token has expired. Please request a new one.' }
    }
    
    const userId = tokenRecord.userId || tokenRecord.user_id
    
    // Mark the user's email as verified in the users table
    await blink.db.users.update(userId, {
      emailVerified: 1
    })
    
    // Delete the used token
    await blink.db.emailVerificationTokens.delete(tokenRecord.id)
    
    console.log('[EmailVerification] Email verified successfully for user:', userId)
    return { success: true }
    
  } catch (error: any) {
    console.error('[EmailVerification] Verification failed:', error)
    return { success: false, error: error?.message || 'Verification failed' }
  }
}

/**
 * Resends the verification email
 * 
 * DEPRECATED: Use blink.auth.sendEmailVerification() instead.
 * This function is kept for backward compatibility.
 */
export async function resendVerificationEmail(): Promise<{ success: boolean; error?: string }> {
  return sendVerificationEmail()
}
