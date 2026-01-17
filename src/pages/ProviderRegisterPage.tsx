import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Shield } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LoadingDots } from '@/components/ui/loading-dots'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { blink } from '@/lib/blink'
import { geocodePostcode } from '@/lib/maps'
import { toast } from 'sonner'
import { whmcs } from '@/lib/whmcs'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'

export function ProviderRegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [phone, setPhone] = useState('')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [keywords, setKeywords] = useState('')
  const [agreedToTerms, setAgreedToTerms] = useState(false)
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false)
  const [showTerms, setShowTerms] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false) // Prevent redirect during form submission
  const { signUp, user, isAuthenticated } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    // If already authenticated as provider, check if they have completed onboarding
    // Only redirect to dashboard if they have a complete provider profile
    // This prevents redirect loops for newly registered providers
    const checkProviderStatus = async () => {
      if (!isAuthenticated || user?.role !== 'provider' || isSubmitting) {
        return
      }

      try {
        // Check if provider profile exists
        const providers = await blink.db.serviceProviders.list({
          where: { userId: user.id },
          limit: 1
        })

        if (providers.length > 0) {
          const provider = providers[0] as any
          // Only redirect to dashboard if onboarding is complete (step 3)
          if (provider.onboardingStep >= 3) {
            navigate('/provider/dashboard')
          } else {
            // Onboarding not complete, redirect there instead
            navigate('/provider/onboarding')
          }
        }
        // If no provider profile exists, stay on register page (new registration)
      } catch (error) {
        console.warn('Error checking provider status:', error)
        // On error, don't redirect - let user continue registration
      }
    }

    checkProviderStatus()
  }, [isAuthenticated, user, navigate, isSubmitting])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!agreedToTerms || !agreedToPrivacy) {
      toast.error('You must agree to the Terms & Conditions and Privacy Notice')
      return
    }

    setIsLoading(true)
    setIsSubmitting(true)

    try {
      // Create auth account - Blink automatically sends verification email during signup
      console.log('[ProviderRegister] Creating account for:', email)
      await signUp(email, password, name, 'provider')

      // Show success message - verification email is sent automatically by Blink
      toast.success('Registration successful! Please check your email (including spam folder) to verify your account.')

      // Navigate to onboarding
      navigate('/provider/onboarding')
    } catch (error: any) {
      console.error('Registration error:', error)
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
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-hero-gradient">
      <Card className="w-full max-w-lg backdrop-blur-sm bg-card/90">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <img src="/mia-app-logo-v2.png" alt="Mia App" className="h-16 w-16 rounded-full object-cover border-2 border-accent" />
          </div>
          <CardTitle className="text-2xl">Register as Service Provider</CardTitle>
          <CardDescription>Join Mia App and offer premium services to discerning clients</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Your Full Name</Label>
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
              <Label htmlFor="password">Password</Label>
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

            <div className="space-y-4 pt-2">
              <div className="flex items-start space-x-2">
                <Checkbox
                  id="terms"
                  checked={agreedToTerms}
                  onCheckedChange={(checked) => setAgreedToTerms(checked as boolean)}
                />
                <div className="grid gap-1.5 leading-none">
                  <label
                    htmlFor="terms"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    I agree to the MIA App{' '}
                    <button
                      type="button"
                      onClick={() => setShowTerms(true)}
                      className="text-primary hover:underline"
                    >
                      Terms & Conditions
                    </button>
                  </label>
                </div>
              </div>

              <div className="flex items-start space-x-2">
                <Checkbox
                  id="privacy"
                  checked={agreedToPrivacy}
                  onCheckedChange={(checked) => setAgreedToPrivacy(checked as boolean)}
                />
                <div className="grid gap-1.5 leading-none">
                  <label
                    htmlFor="privacy"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    I agree to the{' '}
                    <button
                      type="button"
                      onClick={() => setShowPrivacy(true)}
                      className="text-primary hover:underline"
                    >
                      Privacy Notice
                    </button>
                  </label>
                </div>
              </div>
            </div>

            <Button type="submit" className="w-full" loading={isLoading}>
              Register as Provider
            </Button>
          </form>

          <div className="mt-6 text-center text-sm">
            <span className="text-muted-foreground">Already have an account? </span>
            <Link to="/login" className="text-primary hover:underline font-medium">
              Sign in
            </Link>
          </div>

          <div className="mt-4 text-center text-sm">
            <span className="text-muted-foreground">Looking to book services? </span>
            <Link to="/register" className="text-accent hover:underline font-medium">
              Register as customer
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Terms & Conditions Modal */}
      <Dialog open={showTerms} onOpenChange={setShowTerms}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Terms & Conditions</DialogTitle>
            <DialogDescription>
              Please read our Terms & Conditions carefully.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="h-full pr-4 mt-4">
            <div className="space-y-4 text-sm text-muted-foreground">
              <section>
                <h3 className="font-semibold text-foreground mb-2">1. Introduction</h3>
                <p>Welcome to MIA App. By using our platform as a service provider, you agree to comply with and be bound by the following terms and conditions of use, which together with our privacy policy govern MIA App's relationship with you in relation to this platform.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">2. Service Provider Obligations</h3>
                <p>As a registered service provider, you represent that all information provided is accurate and truthful. You are responsible for maintaining the confidentiality of your account information and for all activities that occur under your account.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">3. Fees and Payments</h3>
                <p>Payment for services booked through MIA App will be processed through our secure payment gateway. We reserve the right to charge a commission or service fee on successful bookings as specified in your provider agreement.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">4. Cancellations and Refunds</h3>
                <p>Service providers must adhere to the cancellation policy set forth in their individual service descriptions. MIA App reserves the right to mediate disputes between providers and customers.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">5. Liability</h3>
                <p>MIA App acts as a marketplace connecting customers and service providers. We are not responsible for the actual performance of services or any disputes arising therefrom.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">6. Modifications</h3>
                <p>We reserve the right to modify these terms at any time. Your continued use of the platform constitutes acceptance of the updated terms.</p>
              </section>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Privacy Notice Modal */}
      <Dialog open={showPrivacy} onOpenChange={setShowPrivacy}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Privacy Notice</DialogTitle>
            <DialogDescription>
              How we handle and protect your personal data.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="h-full pr-4 mt-4">
            <div className="space-y-4 text-sm text-muted-foreground">
              <section>
                <h3 className="font-semibold text-foreground mb-2">1. Data Collection</h3>
                <p>We collect information you provide directly to us, such as when you create an account, build your profile, or communicate with customers through our platform.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">2. Use of Information</h3>
                <p>We use the information we collect to provide, maintain, and improve our services, including connecting you with potential customers and processing payments.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">3. Data Sharing</h3>
                <p>Your business profile information (name, description, location) will be visible to potential customers. We do not sell your personal data to third parties.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">4. Security</h3>
                <p>We take reasonable measures to protect your information from loss, theft, misuse, and unauthorized access, disclosure, alteration, and destruction.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">5. Your Choices</h3>
                <p>You may access, update, or delete your account information at any time by logging into your provider dashboard or contacting us directly.</p>
              </section>
              <section>
                <h3 className="font-semibold text-foreground mb-2">6. Contact Us</h3>
                <p>If you have any questions about this privacy notice, please contact our data protection team at privacy@mia-app.co.uk.</p>
              </section>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  )
}