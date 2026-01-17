import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Shield } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LoadingDots } from '@/components/ui/loading-dots'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'
import { whmcs } from '@/lib/whmcs'
import { blink } from '@/lib/blink'

export function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const { signUp } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      // Create auth account - Blink automatically sends verification email during signup
      const user = await signUp(email, password, name, 'customer')
      
      // Create or link WHMCS Client using the robust getOrCreateClient method
      try {
        const [firstname, ...lastnameParts] = name.split(' ')
        const lastname = lastnameParts.join(' ') || firstname
        
        // This handles duplicate emails gracefully by linking existing clients
        const whmcsResult = await whmcs.getOrCreateClient({
          firstname,
          lastname,
          email,
          password
        })
        
        if (whmcsResult.result === 'success' && whmcsResult.clientid) {
          await blink.db.users.update(user.id, {
            whmcsClientId: whmcsResult.clientid
          })
          console.log(`[WHMCS] ${whmcsResult.isNew ? 'Created' : 'Linked'} client ${whmcsResult.clientid} for user ${user.id}`)
        }
      } catch (whmcsError) {
        console.error('Failed to create/link WHMCS client:', whmcsError)
        // We don't block registration if WHMCS fails
      }

      // Show success message - verification email is sent automatically by Blink
      toast.success('Account created! Please check your email (including spam folder) to verify your account.')
      
      navigate('/customer/dashboard')
    } catch (error: any) {
      // Handle specific auth errors based on error code
      if (error?.code === 'EMAIL_ALREADY_EXISTS') {
        toast.error('An account with this email already exists. Please use a different email or sign in.')
      } else if (error?.code === 'WEAK_PASSWORD') {
        toast.error('Password is too weak. Please use a stronger password.')
      } else if (error?.code === 'INVALID_CREDENTIALS') {
        toast.error('Invalid email or password format.')
      } else if (error?.userMessage) {
        toast.error(error.userMessage)
      } else {
        toast.error(error?.message || 'Failed to create account')
      }
    } finally {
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
          <CardTitle className="text-2xl">Create Account</CardTitle>
          <CardDescription>Join Mia App as a customer</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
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
                minLength={6}
              />
            </div>
            <Button type="submit" className="w-full" loading={isLoading}>
              Create Account
            </Button>
          </form>

          <div className="mt-6 text-center text-sm">
            <span className="text-muted-foreground">Already have an account? </span>
            <Link to="/login" className="text-primary hover:underline font-medium">
              Sign in
            </Link>
          </div>

          <div className="mt-4 text-center text-sm">
            <span className="text-muted-foreground">Want to offer services? </span>
            <Link to="/provider/register" className="text-accent hover:underline font-medium">
              Register as provider
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
