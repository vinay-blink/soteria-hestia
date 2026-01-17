import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Shield } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LoadingDots } from '@/components/ui/loading-dots'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [justSignedIn, setJustSignedIn] = useState(false)
  const { signIn, userRole, isAuthenticated } = useAuth()
  const navigate = useNavigate()

  const [searchParams] = useSearchParams()
  const redirectUrl = searchParams.get('redirect')

  // Redirect after successful sign-in once role is available
  useEffect(() => {
    if (justSignedIn && isAuthenticated && userRole) {
      if (redirectUrl) {
        navigate(redirectUrl)
      } else {
        const redirectPath = userRole === 'provider' ? '/provider/dashboard' : '/customer/dashboard'
        navigate(redirectPath)
      }
    }
  }, [justSignedIn, isAuthenticated, userRole, navigate, redirectUrl])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Prevent multiple submissions
    if (isLoading) return
    
    console.log('Sign in starting...')
    setIsLoading(true)
    
    // Small delay to ensure UI renders the loading state
    await new Promise(resolve => setTimeout(resolve, 100))

    try {
      console.log('Calling signIn...')
      await signIn(email, password)
      console.log('Sign in successful')
      toast.success('Welcome back!')
      
      // Set flag to trigger redirect via useEffect
      setJustSignedIn(true)
    } catch (error: any) {
      console.error('Sign in error:', error)
      toast.error(error.message || 'Failed to sign in')
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-hero-gradient">
      <Card className="w-full max-w-md backdrop-blur-sm bg-card/90">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <img src="/mia-app-logo-v2.png" alt="Mia App" className="h-16 w-16 rounded-full object-cover border-2 border-accent" />
          </div>
          <CardTitle className="text-2xl">Sign In</CardTitle>
          <CardDescription>Welcome back to Mia App</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link 
                  to="/forgot-password" 
                  className="text-xs text-muted-foreground hover:text-primary transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" loading={isLoading}>
              Sign In
            </Button>
          </form>

          <div className="mt-6 text-center text-sm">
            <span className="text-muted-foreground">Don't have an account? </span>
            <Link to="/register" className="text-primary hover:underline font-medium">
              Sign up
            </Link>
          </div>

          <div className="mt-4 text-center text-sm">
            <span className="text-muted-foreground">Are you a service provider? </span>
            <Link to="/provider/register" className="text-accent hover:underline font-medium">
              Register here
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
