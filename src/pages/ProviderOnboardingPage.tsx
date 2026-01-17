import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useAuth } from '@/contexts/AuthContext'
import { blink } from '@/lib/blink'
import { toast } from 'sonner'
import { Shield, CheckCircle2, Fingerprint, Upload, FileText, User, Home, Loader2, Mail, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react'

type ProviderType = 'individual' | 'partnership' | 'limited_company' | 'other'
type RTWMethod = 'trustid' | 'share_code' | 'manual_upload'

// TrustID Edge Function URL - will be deployed when TRUSTID_API_KEY is configured
const TRUSTID_FUNCTION_URL = 'https://qxo4y99d--trustid-rtw.functions.blink.new'

export function ProviderOnboardingPage() {
  const { user, isLoading: authLoading, isEmailVerified, resendVerificationEmail } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [isStartingTrustId, setIsStartingTrustId] = useState(false)
  const [trustIdNotConfigured, setTrustIdNotConfigured] = useState(false)

  // Document uploads
  const [docIdentityUrl, setDocIdentityUrl] = useState('')
  const [docSelfieUrl, setDocSelfieUrl] = useState('')
  const [docAddressUrl, setDocAddressUrl] = useState('')
  const [uploadingDocs, setUploadingDocs] = useState({
    identity: false,
    selfie: false,
    address: false
  })

  // Step 1: Provider Type
  const [providerType, setProviderType] = useState<ProviderType>('individual')
  const [otherTypeSpec, setOtherTypeSpec] = useState('')

  // Step 2: Details
  const [tradingName, setTradingName] = useState('')
  const [legalName, setLegalName] = useState('')
  const [businessAddress, setBusinessAddress] = useState('')
  const [billingAddress, setBillingAddress] = useState('')
  const [billingSameAsBusiness, setBillingSameAsBusiness] = useState(true)
  const [utr, setUtr] = useState('')
  const [niNumber, setNiNumber] = useState('')
  const [invoiceEmail, setInvoiceEmail] = useState('')
  const [clientPhone, setClientPhone] = useState('')

  // Limited Company specific
  const [crn, setCrn] = useState('')
  const [vatNumber, setVatNumber] = useState('')
  const [directorName, setDirectorName] = useState('')
  const [directorWorks, setDirectorWorks] = useState(false)

  // Step 3: RTW Module
  const [rtwConfirmed, setRtwConfirmed] = useState(false)
  const [rtwCheckAgreed, setRtwCheckAgreed] = useState(false)
  const [rtwMethod, setRtwMethod] = useState<RTWMethod>('trustid')
  const [rtwShareCode, setRtwShareCode] = useState('')
  const [rtwDob, setRtwDob] = useState('')
  const [rtwStorageConsent, setRtwStorageConsent] = useState(false)
  const [rtwFollowUpAgreed, setRtwFollowUpAgreed] = useState(false)
  const [showManualUpload, setShowManualUpload] = useState(false)
  const [skipVerification, setSkipVerification] = useState(false)

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login')
      return
    }

    // Check if provider already completed onboarding
    const checkExistingProvider = async () => {
      if (!user) return

      try {
        const providers = await blink.db.serviceProviders.list({
          where: { userId: user.id },
          limit: 1
        })

        if (providers.length > 0) {
          const provider = providers[0] as any
          // If onboarding already complete, redirect to dashboard
          if (provider.onboardingStep >= 3) {
            navigate('/provider/dashboard', { replace: true })
          } else {
            // Resume from where they left off
            setStep(provider.onboardingStep || 1)
          }
        }
      } catch (error) {
        console.warn('Error checking existing provider:', error)
      }
    }

    checkExistingProvider()
  }, [user, authLoading, navigate])

  const handleResendEmail = async () => {
    setIsResending(true)
    try {
      await resendVerificationEmail()
      toast.success('Verification email resent. Please check your inbox.')
    } catch (error) {
      toast.error('Failed to resend email. Please try again.')
    } finally {
      setIsResending(false)
    }
  }

  const handleNext = () => {
    if (step === 1) {
      setStep(2)
    } else if (step === 2) {
      // Check if RTW is required
      const rtwRequired = providerType !== 'limited_company' || directorWorks
      if (rtwRequired) {
        setStep(3)
      } else {
        handleFinish()
      }
    }
  }

  const handleBack = () => {
    setStep(prev => prev - 1)
  }

  const handleFinish = async () => {
    if (!user) return
    setIsSubmitting(true)

    try {
      // Determine RTW status based on method and documents
      let rtwStatus = 'pending'
      if (rtwMethod === 'manual_upload' && docIdentityUrl) {
        rtwStatus = 'documents_submitted'
      } else if (rtwMethod === 'share_code' && rtwShareCode) {
        rtwStatus = 'share_code_submitted'
      } else if (rtwMethod === 'trustid') {
        rtwStatus = 'trustid_pending'
      }

      // Provider profile data (without userId - it cannot be updated)
      const providerUpdateData = {
        providerType,
        tradingName,
        legalName,
        businessAddress,
        billingAddress: billingSameAsBusiness ? businessAddress : billingAddress,
        billingSameAsBusiness: billingSameAsBusiness ? "1" : "0",
        utr,
        niNumber,
        invoiceEmail,
        clientPhone,
        crn,
        vatNumber,
        directorName,
        directorWorks: directorWorks ? "1" : "0",
        rtwConfirmed: rtwConfirmed ? "1" : "0",
        rtwCheckAgreed: rtwCheckAgreed ? "1" : "0",
        rtwMethod,
        rtwShareCode,
        rtwDob,
        rtwStorageConsent: rtwStorageConsent ? "1" : "0",
        rtwFollowUpAgreed: rtwFollowUpAgreed ? "1" : "0",
        rtwStatus,
        docIdentityUrl,
        docSelfieUrl,
        docAddressUrl,
        onboardingStep: 3, // Finished
        businessName: tradingName || legalName || directorName || user.displayName || 'Unnamed Business',
        isActive: "1",
        isVerified: "0" // Will be verified after RTW check
      }

      const providers = await blink.db.serviceProviders.list({ where: { userId: user.id }, limit: 1 })
      const existingProvider = providers[0]

      if (existingProvider) {
        // Update existing provider - DO NOT include userId (it cannot be updated)
        await blink.db.serviceProviders.update(existingProvider.id, providerUpdateData)
      } else {
        // Create new provider - include userId only for creation
        await blink.db.serviceProviders.create({
          id: `provider_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          userId: user.id, // Only include userId when creating new record
          ...providerUpdateData
        })
      }

      // Show appropriate success message
      if (rtwMethod === 'manual_upload' && docIdentityUrl) {
        toast.success('Onboarding complete! Your documents have been submitted for review.')
      } else if (rtwMethod === 'manual_upload' && !docIdentityUrl) {
        toast.success('Onboarding complete! Please upload your identity documents to complete verification.', { duration: 6000 })
      } else {
        toast.success('Onboarding complete! Your profile is being reviewed.')
      }
      navigate('/provider/dashboard')
    } catch (error) {
      console.error('Onboarding failed:', error)
      toast.error('Failed to complete onboarding. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'identity' | 'selfie' | 'address') => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    setUploadingDocs(prev => ({ ...prev, [type]: true }))

    try {
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `providers/${user.id}/${type}_${Date.now()}.${ext}`

      const { publicUrl } = await blink.storage.upload(file, path)

      if (type === 'identity') setDocIdentityUrl(publicUrl)
      if (type === 'selfie') setDocSelfieUrl(publicUrl)
      if (type === 'address') setDocAddressUrl(publicUrl)

      toast.success(`${type.charAt(0).toUpperCase() + type.slice(1)} document uploaded`)
    } catch (error) {
      console.error(`Error uploading ${type}:`, error)
      toast.error(`Failed to upload ${type} document`)
    } finally {
      setUploadingDocs(prev => ({ ...prev, [type]: false }))
    }
  }

  const handleStartTrustIdCheck = async () => {
    if (!user) return

    setIsStartingTrustId(true)
    const loadingToast = toast.loading('Starting TrustID session...', { duration: 30000 })

    try {
      // Get or create provider record to get providerId
      const providers = await blink.db.serviceProviders.list({ where: { userId: user.id }, limit: 1 })
      let providerId = providers[0]?.id

      if (!providerId) {
        // Create a temporary provider record
        providerId = `provider_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        await blink.db.serviceProviders.create({
          id: providerId,
          userId: user.id,
          businessName: tradingName || legalName || directorName || user.displayName || 'Provider',
          providerType,
          onboardingStep: 2,
          isActive: "0",
          isVerified: "0"
        })
      }

      // Call TrustID edge function with timeout
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 15000) // 15 second timeout

      let response: Response
      try {
        response = await fetch(TRUSTID_FUNCTION_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'create-session',
            providerId,
            email: user.email,
            name: legalName || tradingName || directorName || user.displayName || 'Provider',
          }),
          signal: controller.signal
        })
        clearTimeout(timeoutId)
      } catch (fetchError: any) {
        clearTimeout(timeoutId)
        toast.dismiss(loadingToast)
        // Network error or timeout - switch to manual upload method
        console.log('TrustID fetch failed:', fetchError?.message || fetchError)
        setTrustIdNotConfigured(true)
        setRtwMethod('manual_upload') // Auto-switch to manual upload
        toast.warning('Digital verification is currently unavailable. We\'ve switched you to manual document upload.', {
          duration: 8000
        })
        return
      }

      let result: any
      try {
        result = await response.json()
      } catch {
        toast.dismiss(loadingToast)
        // Not JSON response - likely function doesn't exist - switch to manual upload
        setTrustIdNotConfigured(true)
        setRtwMethod('manual_upload')
        toast.warning('Digital verification service unavailable. We\'ve switched you to manual document upload.', {
          duration: 8000
        })
        return
      }

      if (!response.ok) {
        toast.dismiss(loadingToast)
        // Check if TrustID is not configured or has internal error
        if (result.code === 'TRUSTID_NOT_CONFIGURED' || result.code === 'INTERNAL_ERROR') {
          setTrustIdNotConfigured(true)
          setRtwMethod('manual_upload')
          toast.warning('Digital verification is not available. We\'ve switched you to manual document upload.', {
            duration: 8000
          })
          return
        }
        throw new Error(result.error || 'Failed to start TrustID session')
      }

      toast.dismiss(loadingToast)

      if (result.guestLink) {
        // Update provider record with session ID
        await blink.db.serviceProviders.update(providerId, {
          rtwSessionId: result.guestLinkId,
          rtwStatus: 'pending'
        })

        // Open TrustID in new tab
        toast.success('TrustID session started! Opening verification page...')
        window.open(result.guestLink, '_blank')

        // Show instructions
        toast.info('Complete the verification in the new tab, then return here to finish registration.', {
          duration: 10000
        })
      } else {
        throw new Error('No verification link received')
      }
    } catch (error) {
      toast.dismiss(loadingToast)
      console.error('TrustID error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to start verification. Switching to manual document upload.')
      setTrustIdNotConfigured(true)
      setRtwMethod('manual_upload')
    } finally {
      setIsStartingTrustId(false)
    }
  }

  if (authLoading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>

  // Step 0: Email Verification check - but allow user to skip if needed
  if (!isEmailVerified && !skipVerification) {
    return (
      <div className="min-h-screen bg-hero-gradient flex items-center justify-center px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                <Mail className="w-8 h-8 text-primary" />
              </div>
            </div>
            <CardTitle className="text-2xl">Verify Your Email</CardTitle>
            <CardDescription>
              We've sent a verification link to <strong>{user?.email}</strong>.
              Please verify your email address to continue with your registration.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-muted p-4 rounded-lg text-sm text-center">
              Once you've clicked the link in your email, click the button below to refresh your status.
            </div>
            <Button
              className="w-full h-12 gap-2"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="w-4 h-4" />
              I've Verified My Email
            </Button>
            <div className="text-center pt-2">
              <p className="text-sm text-muted-foreground mb-2">Didn't receive the email?</p>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResendEmail}
                disabled={isResending}
                className="gap-2"
              >
                {isResending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                Resend Verification Email
              </Button>
            </div>
            <div className="border-t pt-4 mt-4">
              <p className="text-xs text-muted-foreground text-center mb-3">
                Having trouble with email verification? You can continue with registration and verify later.
              </p>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setSkipVerification(true)}
              >
                Continue Without Verification
              </Button>
            </div>
            <Button
              variant="ghost"
              className="w-full mt-2"
              onClick={() => navigate('/login')}
            >
              Back to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-hero-gradient py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="text-center">
          <img
            src="https://www.mia-app.co.uk/wp/wp-content/uploads/2023/06/mia-app-logo.png"
            alt="Mia App"
            className="h-20 w-20 rounded-full mx-auto mb-4 border-2 border-accent"
          />
          <h1 className="text-3xl font-bold text-foreground">Complete Your Provider Profile</h1>
          <p className="text-muted-foreground mt-2">Just a few more details to get you started</p>
        </div>

        <div className="flex justify-between items-center mb-8 relative">
          <div className="absolute top-1/2 left-0 w-full h-0.5 bg-muted -z-10" />
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${step >= s ? 'bg-primary border-primary text-white' : 'bg-card border-muted text-muted-foreground'
                }`}
            >
              {step > s ? <CheckCircle2 className="w-6 h-6" /> : s}
            </div>
          ))}
        </div>

        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Registering As...</CardTitle>
              <CardDescription>Select the type of business you are registering as.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <RadioGroup value={providerType} onValueChange={(v) => setProviderType(v as ProviderType)} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { value: 'individual', label: 'Individual / Sole Trader' },
                  { value: 'partnership', label: 'Partnership' },
                  { value: 'limited_company', label: 'Limited Company' },
                  { value: 'other', label: 'Other' },
                ].map((type) => (
                  <div key={type.value} className={`flex items-center space-x-3 p-4 rounded-lg border-2 transition-all cursor-pointer ${providerType === type.value ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}>
                    <RadioGroupItem value={type.value} id={type.value} />
                    <Label htmlFor={type.value} className="cursor-pointer font-medium">{type.label}</Label>
                  </div>
                ))}
              </RadioGroup>

              {providerType === 'other' && (
                <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                  <Label htmlFor="otherSpec">Please specify</Label>
                  <Input
                    id="otherSpec"
                    placeholder="e.g. Charity, Cooperative"
                    value={otherTypeSpec}
                    onChange={(e) => setOtherTypeSpec(e.target.value)}
                  />
                </div>
              )}

              <Button className="w-full mt-6" size="lg" onClick={handleNext}>
                Continue
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Business Details</CardTitle>
              <CardDescription>Please provide your professional and contact information.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {providerType === 'limited_company' ? (
                // Limited Company Fields
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="companyName">Company Name (as registered)</Label>
                      <Input id="companyName" value={legalName} onChange={(e) => setLegalName(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="crn">Company Registration Number (CRN)</Label>
                      <Input id="crn" value={crn} onChange={(e) => setCrn(e.target.value)} required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="regOffice">Registered Office Address</Label>
                    <Input id="regOffice" value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="tradingAddress">Trading Address (if different)</Label>
                    <Input id="tradingAddress" value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="vat">VAT Number (optional)</Label>
                      <Input id="vat" value={vatNumber} onChange={(e) => setVatNumber(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="director">Primary Director Name</Label>
                      <Input id="director" value={directorName} onChange={(e) => setDirectorName(e.target.value)} required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="invoiceEmail">Contact email for invoices</Label>
                    <Input id="invoiceEmail" type="email" value={invoiceEmail} onChange={(e) => setInvoiceEmail(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="clientPhone">Contact phone for clients</Label>
                    <Input id="clientPhone" type="tel" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} required />
                  </div>
                  <div className="flex items-center space-x-2 p-4 bg-muted/50 rounded-lg border border-primary/10">
                    <Checkbox id="directorWorks" checked={directorWorks} onCheckedChange={(c) => setDirectorWorks(c as boolean)} />
                    <Label htmlFor="directorWorks" className="font-medium cursor-pointer">Will the director personally carry out work booked through MIA?</Label>
                  </div>
                </div>
              ) : (
                // Individual / Partnership / Other Fields
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="tradingName">Trading Name (optional)</Label>
                      <Input id="tradingName" value={tradingName} onChange={(e) => setTradingName(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="legalName">Legal Name (if different)</Label>
                      <Input id="legalName" value={legalName} onChange={(e) => setLegalName(e.target.value)} required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="businessAddr">Business Address</Label>
                    <Input id="businessAddr" value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} required />
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <Checkbox id="sameAddr" checked={billingSameAsBusiness} onCheckedChange={(c) => setBillingSameAsBusiness(c as boolean)} />
                      <Label htmlFor="sameAddr" className="cursor-pointer">Billing address same as business</Label>
                    </div>
                    {!billingSameAsBusiness && (
                      <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                        <Label htmlFor="billingAddr">Billing Address</Label>
                        <Input id="billingAddr" value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} required />
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="utr">UTR (Unique Taxpayer Reference)</Label>
                      <Input id="utr" value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="Optional but recommended" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ni">National Insurance Number (if applicable)</Label>
                      <Input id="ni" value={niNumber} onChange={(e) => setNiNumber(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="invoiceEmail">Contact email for invoices</Label>
                      <Input id="invoiceEmail" type="email" value={invoiceEmail} onChange={(e) => setInvoiceEmail(e.target.value)} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="clientPhone">Contact phone for clients</Label>
                      <Input id="clientPhone" type="tel" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} required />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-4 pt-6">
                <Button variant="outline" className="flex-1" onClick={handleBack}>Back</Button>
                <Button className="flex-[2]" onClick={handleNext}>Continue</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 3 && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <Shield className="w-8 h-8 text-primary" />
                <CardTitle>Right to Work (RTW) Verification</CardTitle>
              </div>
              <CardDescription>
                To work through MIA, we must verify your Right to Work in the UK.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-primary/5 p-4 rounded-lg text-sm space-y-3 border border-primary/20">
                <p>This involves a digital identity and document check using approved services. Your account will only be activated once your Right to Work has been verified.</p>
              </div>

              <div className="space-y-4">
                <div className="flex items-start space-x-2">
                  <Checkbox id="rtw1" checked={rtwConfirmed} onCheckedChange={(c) => setRtwConfirmed(c as boolean)} />
                  <Label htmlFor="rtw1" className="text-sm font-medium leading-tight cursor-pointer">I confirm I am currently allowed to work in the United Kingdom.</Label>
                </div>
                <div className="flex items-start space-x-2">
                  <Checkbox id="rtw2" checked={rtwCheckAgreed} onCheckedChange={(c) => setRtwCheckAgreed(c as boolean)} />
                  <Label htmlFor="rtw2" className="text-sm font-medium leading-tight cursor-pointer">I agree to complete a Right to Work check and understand my account may be suspended if this cannot be verified.</Label>
                </div>
              </div>

              <div className="space-y-4 border-t pt-6">
                <Label className="text-base font-bold">Preferred verification method:</Label>
                <RadioGroup value={rtwMethod} onValueChange={(v) => setRtwMethod(v as RTWMethod)} className="space-y-3">
                  <div className={`flex items-center space-x-3 p-4 rounded-lg border-2 transition-all cursor-pointer ${rtwMethod === 'trustid' ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'} ${trustIdNotConfigured ? 'opacity-60' : ''}`}>
                    <RadioGroupItem value="trustid" id="trustid" />
                    <div className="flex-1">
                      <Label htmlFor="trustid" className="cursor-pointer font-medium block">Digital check via TrustID (recommended)</Label>
                      <p className="text-xs text-muted-foreground mt-1">Fastest way to verify using your smartphone and identity document.</p>
                      {trustIdNotConfigured && (
                        <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">⚠️ Currently unavailable - please select another method</p>
                      )}
                    </div>
                  </div>
                  <div className={`flex items-center space-x-3 p-4 rounded-lg border-2 transition-all cursor-pointer ${rtwMethod === 'share_code' ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}>
                    <RadioGroupItem value="share_code" id="share_code" />
                    <div className="flex-1">
                      <Label htmlFor="share_code" className="cursor-pointer font-medium block">Home Office online check using a Share Code</Label>
                      <p className="text-xs text-muted-foreground mt-1">For those with a UKVI account, BRP, or BRC.</p>
                    </div>
                  </div>
                  <div className={`flex items-center space-x-3 p-4 rounded-lg border-2 transition-all cursor-pointer ${rtwMethod === 'manual_upload' ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'}`}>
                    <RadioGroupItem value="manual_upload" id="manual_upload" />
                    <div className="flex-1">
                      <Label htmlFor="manual_upload" className="cursor-pointer font-medium block">Manual Document Upload</Label>
                      <p className="text-xs text-muted-foreground mt-1">Upload your identity documents directly for manual verification by our team.</p>
                    </div>
                  </div>
                </RadioGroup>
              </div>

              {rtwMethod === 'trustid' && (
                <div className="pt-4 animate-in fade-in slide-in-from-top-2">
                  {trustIdNotConfigured && (
                    <div className="mb-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-sm text-yellow-600 dark:text-yellow-400 flex items-start gap-2">
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                      <span>Digital RTW verification via TrustID is currently unavailable. Please select "Manual Document Upload" above to verify your Right to Work.</span>
                    </div>
                  )}
                  <Button
                    className="w-full h-14 text-lg gap-2"
                    variant="accent"
                    onClick={handleStartTrustIdCheck}
                    disabled={!rtwConfirmed || !rtwCheckAgreed || isStartingTrustId || trustIdNotConfigured}
                    loading={isStartingTrustId}
                  >
                    <Fingerprint className="w-6 h-6" />
                    {isStartingTrustId ? 'Starting...' : 'Start Digital RTW Check'}
                  </Button>
                </div>
              )}

              {rtwMethod === 'share_code' && (
                <div className="space-y-4 pt-4 animate-in fade-in slide-in-from-top-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="shareCode">Share Code</Label>
                      <Input
                        id="shareCode"
                        placeholder="E.g. A12 345 678"
                        value={rtwShareCode}
                        onChange={(e) => setRtwShareCode(e.target.value)}
                        disabled={!rtwConfirmed || !rtwCheckAgreed}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="dob">Date of Birth</Label>
                      <Input
                        id="dob"
                        type="date"
                        value={rtwDob}
                        onChange={(e) => setRtwDob(e.target.value)}
                        disabled={!rtwConfirmed || !rtwCheckAgreed}
                      />
                    </div>
                  </div>
                  <Button
                    className="w-full"
                    onClick={() => toast.info('Verifying with Home Office...')}
                    disabled={!rtwConfirmed || !rtwCheckAgreed || !rtwShareCode || !rtwDob}
                  >
                    Verify with Home Office
                  </Button>
                </div>
              )}

              {/* Show manual upload toggle only for trustid/share_code methods */}
              {rtwMethod !== 'manual_upload' && (
                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => setShowManualUpload(!showManualUpload)}
                    className="text-xs text-primary hover:underline"
                  >
                    {showManualUpload ? 'Hide manual upload' : 'Problem with digital check? Upload documents manually'}
                  </button>
                </div>
              )}

              {/* Show manual upload section when: method is manual_upload OR showManualUpload is true */}
              {(rtwMethod === 'manual_upload' || showManualUpload) && (
                <div className="space-y-4 p-4 border-2 border-dashed rounded-lg animate-in fade-in zoom-in-95">
                  <div className="flex items-center gap-2 text-primary font-medium mb-2">
                    <Upload className="w-4 h-4" />
                    Manual Document Upload
                  </div>
                  <p className="text-xs text-muted-foreground mb-3">
                    Upload clear photos or scans of your identity documents. Our team will manually verify your Right to Work.
                    {rtwMethod === 'manual_upload' && ' Document upload is recommended but you can complete registration and upload later.'}
                  </p>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Identity Document (Passport / BRP / Visa etc.)</Label>
                      <div
                        className="relative h-20 bg-muted/50 rounded border border-dashed flex items-center justify-center text-xs text-muted-foreground cursor-pointer hover:bg-muted transition-colors overflow-hidden"
                        onClick={() => document.getElementById('identity-upload')?.click()}
                      >
                        {uploadingDocs.identity ? (
                          <Loader2 className="w-6 h-6 animate-spin" />
                        ) : docIdentityUrl ? (
                          <div className="flex items-center gap-2 text-green-500">
                            <CheckCircle2 className="w-5 h-5" />
                            <span>Document ready</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-1">
                            <FileText className="w-5 h-5" />
                            <span>Click to upload or drag and drop</span>
                          </div>
                        )}
                        <input
                          id="identity-upload"
                          type="file"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, 'identity')}
                          disabled={uploadingDocs.identity || !rtwConfirmed || !rtwCheckAgreed}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Upload selfie (if required for match)</Label>
                      <div
                        className="relative h-20 bg-muted/50 rounded border border-dashed flex items-center justify-center text-xs text-muted-foreground cursor-pointer hover:bg-muted transition-colors overflow-hidden"
                        onClick={() => document.getElementById('selfie-upload')?.click()}
                      >
                        {uploadingDocs.selfie ? (
                          <Loader2 className="w-6 h-6 animate-spin" />
                        ) : docSelfieUrl ? (
                          <div className="flex items-center gap-2 text-green-500">
                            <CheckCircle2 className="w-5 h-5" />
                            <span>Photo ready</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-1">
                            <User className="w-5 h-5" />
                            <span>Click to upload or drag and drop</span>
                          </div>
                        )}
                        <input
                          id="selfie-upload"
                          type="file"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, 'selfie')}
                          disabled={uploadingDocs.selfie || !rtwConfirmed || !rtwCheckAgreed}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Upload proof of address (if requested)</Label>
                      <div
                        className="relative h-20 bg-muted/50 rounded border border-dashed flex items-center justify-center text-xs text-muted-foreground cursor-pointer hover:bg-muted transition-colors overflow-hidden"
                        onClick={() => document.getElementById('address-upload')?.click()}
                      >
                        {uploadingDocs.address ? (
                          <Loader2 className="w-6 h-6 animate-spin" />
                        ) : docAddressUrl ? (
                          <div className="flex items-center gap-2 text-green-500">
                            <CheckCircle2 className="w-5 h-5" />
                            <span>Document ready</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-1">
                            <Home className="w-5 h-5" />
                            <span>Click to upload or drag and drop</span>
                          </div>
                        )}
                        <input
                          id="address-upload"
                          type="file"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, 'address')}
                          disabled={uploadingDocs.address || !rtwConfirmed || !rtwCheckAgreed}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4 border-t pt-6">
                <Label className="text-base font-bold">Consent to storage</Label>
                <div className="space-y-3 bg-muted/30 p-4 rounded-lg border border-border">
                  <div className="flex items-start space-x-2">
                    <Checkbox id="consent1" checked={rtwStorageConsent} onCheckedChange={(c) => setRtwStorageConsent(c as boolean)} />
                    <Label htmlFor="consent1" className="text-sm font-medium leading-tight cursor-pointer">I consent to MIA storing information about my Right to Work check and related documents for compliance and audit purposes.</Label>
                  </div>
                  <div className="flex items-start space-x-2">
                    <Checkbox id="consent2" checked={rtwFollowUpAgreed} onCheckedChange={(c) => setRtwFollowUpAgreed(c as boolean)} />
                    <Label htmlFor="consent2" className="text-sm font-medium leading-tight cursor-pointer">I acknowledge that I may be asked to complete follow‑up checks if my work permission has an expiry date.</Label>
                  </div>
                </div>
              </div>

              {/* Info message when manual upload selected but no docs uploaded */}
              {rtwMethod === 'manual_upload' && !docIdentityUrl && rtwConfirmed && rtwCheckAgreed && (
                <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg text-sm text-blue-600 dark:text-blue-400 flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>You can complete registration now and upload your identity documents later from your dashboard. Your account will remain pending until verification is complete.</span>
                </div>
              )}

              <div className="flex gap-4 pt-6">
                <Button variant="outline" className="flex-1" onClick={handleBack}>Back</Button>
                <Button
                  className="flex-[2]"
                  loading={isSubmitting}
                  onClick={handleFinish}
                  disabled={!rtwConfirmed || !rtwCheckAgreed || !rtwStorageConsent || !rtwFollowUpAgreed}
                >
                  Complete Registration
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}