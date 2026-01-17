import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Shield, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'

export function AdminLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [justSignedIn, setJustSignedIn] = useState(false)
  const { signIn, userRole, isAuthenticated } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (justSignedIn && isAuthenticated && userRole) {
      if (userRole === 'admin') {
        navigate('/admin/dashboard')
      } else {
        toast.error('Access denied. This portal is for administrators only.')
        setIsLoading(false)
        setJustSignedIn(false)
      }
    }
  }, [justSignedIn, isAuthenticated, userRole, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isLoading) return
    
    setIsLoading(true)
    try {
      await signIn(email, password)
      toast.success('Administrator authenticated')
      setJustSignedIn(true)
    } catch (error: any) {
      toast.error(error.message || 'Authentication failed')
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-slate-950">
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-accent/20 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/20 rounded-full blur-[120px]" />
      </div>

      <Card className="w-full max-w-md bg-slate-900 border-accent/20 text-slate-100">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="h-16 w-16 rounded-full bg-accent/10 flex items-center justify-center border-2 border-accent">
              <Shield className="h-8 w-8 text-accent" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Admin Portal</CardTitle>
          <CardDescription className="text-slate-400">
            Secure authentication required to access management tools
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-slate-300">Admin Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@miaapp.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus-visible:ring-accent"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-slate-300">Access Key</Label>
                <Link 
                  to="/forgot-password" 
                  className="text-xs text-slate-500 hover:text-accent transition-colors"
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
                className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus-visible:ring-accent"
              />
            </div>
            <Button 
              type="submit" 
              className="w-full bg-accent hover:bg-accent/90 text-accent-foreground font-bold py-6 mt-4" 
              loading={isLoading}
            >
              <Lock className="mr-2 h-4 w-4" />
              Authenticate Access
            </Button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-800 text-center text-xs text-slate-500">
            <p>Mia App Management Infrastructure</p>
            <p className="mt-1 font-mono uppercase tracking-widest">Confidential Restricted Access</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
