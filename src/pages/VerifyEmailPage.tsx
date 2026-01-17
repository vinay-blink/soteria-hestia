import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import { CheckCircle, XCircle, Loader2, Mail } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { verifyEmailWithToken, resendVerificationEmail } from '@/lib/email-verification'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, isEmailVerified, isLoading: authLoading, resendVerificationEmail } = useAuth()
  
  const [status, setStatus] = useState<'verifying' | 'success' | 'error' | 'waiting'>('waiting')
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [isResending, setIsResending] = useState(false)
  
  const token = searchParams.get('token')
  
  useEffect(() => {
    if (token) {
      // Verify the token
      setStatus('verifying')
      verifyEmailWithToken(token)
        .then((result) => {
          if (result.success) {
            setStatus('success')
            toast.success('Email verified successfully!')
            // Redirect after a short delay
            setTimeout(() => {
              if (user?.role === 'provider') {
                navigate('/provider/onboarding')
              } else {
                navigate('/customer/dashboard')
              }
            }, 2000)
          } else {
            setStatus('error')
            setErrorMessage(result.error || 'Verification failed')
          }
        })
        .catch((error) => {
          setStatus('error')
          setErrorMessage(error?.message || 'Verification failed')
        })
    }
  }, [token, navigate, user?.role])
  
  const handleResendVerification = async () => {
    setIsResending(true)
    try {
      await resendVerificationEmail()
      toast.success('Verification email sent! Please check your inbox (including spam folder).')
    } catch (error: any) {
      toast.error(error?.message || 'Failed to send verification email')
    } finally {
      setIsResending(false)
    }
  }
  
  // If already verified and no token, redirect
  useEffect(() => {
    if (!authLoading && isEmailVerified && !token) {
      toast.info('Your email is already verified')
      if (user?.role === 'provider') {
        navigate('/provider/onboarding')
      } else {
        navigate('/customer/dashboard')
      }
    }
  }, [authLoading, isEmailVerified, token, navigate, user?.role])
  
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-hero-gradient">
      <Card className="w-full max-w-md backdrop-blur-sm bg-card/90">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <img 
              src="/mia-app-logo-v2.png" 
              alt="Mia App" 
              className="h-16 w-16 rounded-full object-cover border-2 border-accent" 
            />
          </div>
          <CardTitle className="text-2xl">Email Verification</CardTitle>
          <CardDescription>
            {status === 'verifying' && 'Verifying your email address...'}
            {status === 'success' && 'Your email has been verified!'}
            {status === 'error' && 'Verification failed'}
            {status === 'waiting' && !token && 'Please verify your email to continue'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-6">
          {/* Status Icon */}
          {status === 'verifying' && (
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-16 w-16 text-primary animate-spin" />
              <p className="text-muted-foreground">Please wait while we verify your email...</p>
            </div>
          )}
          
          {status === 'success' && (
            <div className="flex flex-col items-center gap-4">
              <div className="rounded-full bg-green-500/20 p-4">
                <CheckCircle className="h-16 w-16 text-green-500" />
              </div>
              <p className="text-green-600 font-medium">Your email has been verified successfully!</p>
              <p className="text-muted-foreground text-sm">Redirecting you to your dashboard...</p>
            </div>
          )}
          
          {status === 'error' && (
            <div className="flex flex-col items-center gap-4">
              <div className="rounded-full bg-red-500/20 p-4">
                <XCircle className="h-16 w-16 text-red-500" />
              </div>
              <p className="text-red-600 font-medium">Verification failed</p>
              <p className="text-muted-foreground text-sm text-center">{errorMessage}</p>
              <div className="flex flex-col gap-3 w-full">
                <Button 
                  onClick={handleResendVerification}
                  disabled={isResending || !user}
                  className="w-full"
                >
                  {isResending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="mr-2 h-4 w-4" />
                      Resend Verification Email
                    </>
                  )}
                </Button>
                <Link to="/login">
                  <Button variant="outline" className="w-full">
                    Back to Login
                  </Button>
                </Link>
              </div>
            </div>
          )}
          
          {status === 'waiting' && !token && (
            <div className="flex flex-col items-center gap-4">
              <div className="rounded-full bg-primary/20 p-4">
                <Mail className="h-16 w-16 text-primary" />
              </div>
              <div className="text-center space-y-2">
                <p className="text-muted-foreground">
                  We've sent a verification email to:
                </p>
                <p className="font-medium text-foreground">{user?.email || 'your email address'}</p>
                <p className="text-muted-foreground text-sm">
                  Please check your inbox and click the verification link.
                </p>
              </div>
              <div className="flex flex-col gap-3 w-full mt-4">
                <Button 
                  onClick={handleResendVerification}
                  disabled={isResending || !user}
                  variant="outline"
                  className="w-full"
                >
                  {isResending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="mr-2 h-4 w-4" />
                      Resend Verification Email
                    </>
                  )}
                </Button>
                <Link to={user?.role === 'provider' ? '/provider/onboarding' : '/customer/dashboard'}>
                  <Button variant="ghost" className="w-full">
                    Skip for now
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
