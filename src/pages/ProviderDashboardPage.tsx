import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Package, DollarSign, CheckCircle, Clock, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { blink, ServiceProvider, Service, BookingRequest, Quote, Booking, ServiceCategory } from '@/lib/blink'
import { notifications } from '@/lib/notifications'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'
import { Mail, AlertTriangle, ArrowRight } from 'lucide-react'

export function ProviderDashboardPage() {
  const { user, isAuthenticated, isEmailVerified, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [provider, setProvider] = useState<ServiceProvider | null>(null)
  const [services, setServices] = useState<Service[]>([])
  const [requests, setRequests] = useState<BookingRequest[]>([])
  const [requestLookup, setRequestLookup] = useState<Record<string, BookingRequest>>({})
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [invoices, setInvoices] = useState<any[]>([])
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showAddServiceDialog, setShowAddServiceDialog] = useState(false)
  const [showQuoteDialog, setShowQuoteDialog] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<BookingRequest | null>(null)
  const [isResendingEmail, setIsResendingEmail] = useState(false)
  const [emailResendCooldown, setEmailResendCooldown] = useState(0)

  // Add service form
  const [serviceTitle, setServiceTitle] = useState('')
  const [serviceDescription, setServiceDescription] = useState('')
  const [serviceCategory, setServiceCategory] = useState('')
  const [servicePrice, setServicePrice] = useState('')
  const [serviceDuration, setServiceDuration] = useState('')

  // Quote form
  const [quoteAmount, setQuoteAmount] = useState('')
  const [quoteDescription, setQuoteDescription] = useState('')
  const [quoteDuration, setQuoteDuration] = useState('')

  useEffect(() => {
    if (authLoading) return

    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    loadData()
  }, [authLoading, isAuthenticated])

  // Cooldown timer for email resend
  useEffect(() => {
    if (emailResendCooldown > 0) {
      const timer = setTimeout(() => setEmailResendCooldown(c => c - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [emailResendCooldown])

  const handleResendVerificationEmail = async () => {
    if (emailResendCooldown > 0) return
    setIsResendingEmail(true)
    try {
      await blink.auth.sendEmailVerification()
      toast.success('Verification email sent! Check your inbox and spam folder.')
      setEmailResendCooldown(60)
    } catch (error) {
      console.error('Failed to resend verification email:', error)
      toast.error('Failed to send verification email. Please try again.')
    } finally {
      setIsResendingEmail(false)
    }
  }

  const loadData = async () => {
    if (!user) return

    setIsLoading(true)
    try {
      // First, load provider profile
      const providerData = await blink.db.serviceProviders.list<any>({
        where: { userId: user.id }
      })

      if (!Array.isArray(providerData) || providerData.length === 0) {
        // No provider profile exists - redirect to onboarding (not register)
        // The user is already authenticated as provider, they just need to complete their profile
        navigate('/provider/onboarding', { replace: true })
        return
      }

      const currentProvider = providerData[0]

      // Check if onboarding is complete
      if (currentProvider.onboardingStep < 3) {
        navigate('/provider/onboarding', { replace: true })
        return
      }

      setProvider(currentProvider)

      // Now load everything else in parallel for maximum speed
      const [
        categoriesData,
        servicesData,
        allOpenRequests,
        quotesData,
        bookingsData,
        invoicesData
      ] = await Promise.all([
        blink.db.serviceCategories.list<ServiceCategory>(),
        blink.db.services.list<Service>({
          where: { providerId: currentProvider.id }
        }),
        blink.db.bookingRequests.list<BookingRequest>({
          where: { status: 'open' },
          orderBy: { createdAt: 'desc' }
        }),
        blink.db.quotes.list<Quote>({
          where: { providerId: currentProvider.id },
          orderBy: { createdAt: 'desc' }
        }),
        blink.db.bookings.list<Booking>({
          where: { providerId: currentProvider.id },
          orderBy: { createdAt: 'desc' }
        }),
        blink.db.invoices.list<any>({
          where: { providerId: currentProvider.id },
          orderBy: { createdAt: 'desc' }
        })
      ])

      setCategories(categoriesData)
      setServices(servicesData)
      setQuotes(quotesData)
      setBookings(bookingsData)
      setInvoices(invoicesData)

      // Get categories this provider offers
      const providerCategoryIds = new Set(servicesData.map(s => s.categoryId))

      // Filter requests:
      // 1. Specifically assigned to this provider
      // 2. Unassigned (providerId is null) - we show all open requests to allow providers to quote
      const filteredRequests = allOpenRequests.filter(req =>
        req.providerId === currentProvider.id ||
        (!req.providerId || req.providerId === '')
      )
      setRequests(filteredRequests)

      // Fetch missing requests related to quotes (for titles/descriptions) - in parallel
      const quotedRequestIds = [...new Set(quotesData.map(q => q.bookingRequestId))]
      const knownIds = new Set(filteredRequests.map(r => r.id))
      const missingIds = quotedRequestIds.filter(id => !knownIds.has(id))

      // Only fetch if there are missing IDs (avoid unnecessary calls)
      let validMissingRequests: BookingRequest[] = []
      if (missingIds.length > 0) {
        const missingRequests = await Promise.all(
          missingIds.map(id => blink.db.bookingRequests.get<BookingRequest>(id))
        )
        validMissingRequests = missingRequests.filter(r => r !== null) as BookingRequest[]
      }

      const lookup: Record<string, BookingRequest> = {}
      const allReqs = [...filteredRequests, ...validMissingRequests]
      allReqs.forEach(req => {
        lookup[req.id] = req
      })
      setRequestLookup(lookup)
    } catch (error) {
      console.error('Failed to load data:', error)
      toast.error('Failed to load dashboard data')
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddService = async () => {
    if (!provider) return
    setIsSubmitting(true)

    try {
      await blink.db.services.create({
        id: `service_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        providerId: provider.id,
        categoryId: serviceCategory,
        title: serviceTitle,
        description: serviceDescription,
        basePrice: servicePrice ? parseFloat(servicePrice) : null,
        priceType: 'fixed',
        durationMinutes: serviceDuration ? parseInt(serviceDuration) : null,
        isActive: "1"
      })

      toast.success('Service added successfully!')
      setShowAddServiceDialog(false)
      resetServiceForm()
      loadData()
    } catch (error) {
      console.error('Failed to add service:', error)
      toast.error('Failed to add service')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSubmitQuote = async () => {
    if (!provider || !selectedRequest) return
    setIsSubmitting(true)

    try {
      await blink.db.quotes.create({
        id: `quote_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        bookingRequestId: selectedRequest.id,
        providerId: provider.id,
        serviceId: null,
        amount: parseFloat(quoteAmount),
        description: quoteDescription,
        estimatedDuration: quoteDuration,
        status: 'pending',
        validUntil: null
      })

      // Notify customer
      if (selectedRequest.userId) {
        try {
          const customerUser = await blink.db.users.get<any>(selectedRequest.userId)
          if (customerUser?.email) {
            await notifications.sendQuoteSubmittedEmail(
              customerUser.email,
              selectedRequest.title,
              provider.businessName,
              parseFloat(quoteAmount)
            )
          }
        } catch (err) {
          console.error('Failed to notify customer:', err)
        }
      }

      toast.success('Quote submitted successfully!')
      setShowQuoteDialog(false)
      setSelectedRequest(null)
      resetQuoteForm()
      loadData()
    } catch (error) {
      console.error('Failed to submit quote:', error)
      toast.error('Failed to submit quote')
    } finally {
      setIsSubmitting(false)
    }
  }

  const resetServiceForm = () => {
    setServiceTitle('')
    setServiceDescription('')
    setServiceCategory('')
    setServicePrice('')
    setServiceDuration('')
  }

  const resetQuoteForm = () => {
    setQuoteAmount('')
    setQuoteDescription('')
    setQuoteDuration('')
  }

  const statusColors: Record<string, string> = {
    open: 'bg-blue-100 text-blue-800',
    accepted: 'bg-green-100 text-green-800',
    pending: 'bg-primary/10 text-primary border-primary/20 border',
    confirmed: 'bg-green-100 text-green-800',
    completed: 'bg-purple-100 text-purple-800',
    declined: 'bg-red-100 text-red-800 border-red-200'
  }

  if (authLoading || (isLoading && !provider)) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        {!isEmailVerified && user ? (
          <Card className="max-w-md w-full border-amber-200 bg-amber-50">
            <CardHeader className="text-center">
              <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Mail className="w-8 h-8 text-amber-600" />
              </div>
              <CardTitle className="text-amber-900">Verify Your Email</CardTitle>
              <CardDescription>
                We've sent a verification link to <strong>{user.email}</strong>.
                Please verify your email to access your dashboard.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                className="w-full gap-2"
                onClick={handleResendVerificationEmail}
                disabled={isResendingEmail || emailResendCooldown > 0}
              >
                {isResendingEmail ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4" />
                    {emailResendCooldown > 0 ? `Resend in ${emailResendCooldown}s` : 'Resend Verification Email'}
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => window.location.reload()}
              >
                I've verified my email
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="text-center">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-muted-foreground">Loading dashboard...</p>
          </div>
        )}
      </div>
    )
  }

  if (!isAuthenticated) return null

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Email Verification Banner */}
        {!isEmailVerified && user && (
          <Alert className="mb-6 border-amber-200 bg-amber-50">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <AlertDescription className="ml-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-amber-900">Please verify your email address</p>
                  <p className="text-sm text-amber-800">We've sent a verification link to <strong>{user.email}</strong></p>
                </div>
                <Button
                  size="sm"
                  onClick={handleResendVerificationEmail}
                  disabled={isResendingEmail || emailResendCooldown > 0}
                  className="gap-2 ml-4 whitespace-nowrap"
                >
                  {isResendingEmail ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mail className="h-4 w-4" />
                  )}
                  {emailResendCooldown > 0 ? `Resend in ${emailResendCooldown}s` : 'Resend Verification Email'}
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Provider Dashboard</h1>
            <p className="text-muted-foreground">{provider?.businessName}</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => navigate('/profile')}
            >
              Bank Details
            </Button>
            <Dialog open={showAddServiceDialog} onOpenChange={setShowAddServiceDialog}>
              <DialogTrigger asChild>
                <Button className="bg-accent hover:bg-accent/90">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Service
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Service</DialogTitle>
                  <DialogDescription>Create a new service offering for customers</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="serviceTitle">Service Title</Label>
                    <Input
                      id="serviceTitle"
                      placeholder="e.g., Personal Bodyguard Service"
                      value={serviceTitle}
                      onChange={(e) => setServiceTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="serviceCategory">Category</Label>
                    <Select value={serviceCategory} onValueChange={setServiceCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="serviceDescription">Description</Label>
                    <Textarea
                      id="serviceDescription"
                      placeholder="Describe your service..."
                      value={serviceDescription}
                      onChange={(e) => setServiceDescription(e.target.value)}
                      rows={3}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="servicePrice">Base Price (£)</Label>
                      <Input
                        id="servicePrice"
                        type="number"
                        placeholder="100"
                        value={servicePrice}
                        onChange={(e) => setServicePrice(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="serviceDuration">Duration (mins)</Label>
                      <Input
                        id="serviceDuration"
                        type="number"
                        placeholder="60"
                        value={serviceDuration}
                        onChange={(e) => setServiceDuration(e.target.value)}
                      />
                    </div>
                  </div>
                  <Button onClick={handleAddService} className="w-full" loading={isSubmitting}>
                    Add Service
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Active Services</CardDescription>
              <CardTitle className="text-3xl">
                {services.filter(s => Number(s.isActive) > 0).length}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Pending Quotes</CardDescription>
              <CardTitle className="text-3xl">
                {quotes.filter(q => q.status === 'pending').length}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Active Bookings</CardDescription>
              <CardTitle className="text-3xl">
                {bookings.filter(b => b.status === 'confirmed').length}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Earnings</CardDescription>
              <CardTitle className="text-3xl">
                £{bookings.reduce((sum, b) => sum + b.amount, 0).toFixed(0)}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="requests" className="space-y-6">
          <TabsList>
            <TabsTrigger value="requests">Quote Requests</TabsTrigger>
            <TabsTrigger value="services">My Services</TabsTrigger>
            <TabsTrigger value="quotes">My Quotes</TabsTrigger>
            <TabsTrigger value="bookings">Bookings</TabsTrigger>
            <TabsTrigger value="invoices">Invoices</TabsTrigger>
          </TabsList>

          <TabsContent value="requests" className="space-y-4">
            {requests.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No open requests available</p>
                </CardContent>
              </Card>
            ) : (
              requests.map((request) => {
                const hasQuoted = quotes.some(q => q.bookingRequestId === request.id)
                return (
                  <Card key={request.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <CardTitle>{request.title}</CardTitle>
                            {request.providerId === provider?.id ? (
                              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Direct Request</Badge>
                            ) : (
                              <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">Marketplace Job</Badge>
                            )}
                          </div>
                          <CardDescription>
                            {request.description}
                          </CardDescription>
                        </div>
                        <Badge className={statusColors[request.status]}>
                          {request.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-end justify-between">
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm flex-1">
                          {request.location && (
                            <div>
                              <span className="text-muted-foreground">Location:</span>
                              <p className="font-medium">{request.location}</p>
                            </div>
                          )}
                          {request.budget && (
                            <div>
                              <span className="text-muted-foreground">Budget:</span>
                              <p className="font-medium">£{request.budget}</p>
                            </div>
                          )}
                          {request.preferredDate && (
                            <div>
                              <span className="text-muted-foreground">Date:</span>
                              <p className="font-medium">
                                {new Date(request.preferredDate).toLocaleDateString()}
                              </p>
                            </div>
                          )}
                        </div>
                        {hasQuoted ? (
                          <Badge variant="secondary">Already Quoted</Badge>
                        ) : (
                          <Dialog open={showQuoteDialog && selectedRequest?.id === request.id} onOpenChange={(open) => {
                            setShowQuoteDialog(open)
                            if (!open) setSelectedRequest(null)
                          }}>
                            <DialogTrigger asChild>
                              <Button
                                size="sm"
                                onClick={() => setSelectedRequest(request)}
                              >
                                Submit Quote
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Submit Quote</DialogTitle>
                                <DialogDescription>
                                  Provide your quote for: {request.title}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4 mt-4">
                                <div className="space-y-2">
                                  <Label htmlFor="quoteAmount">Quote Amount (£)</Label>
                                  <Input
                                    id="quoteAmount"
                                    type="number"
                                    placeholder="500"
                                    value={quoteAmount}
                                    onChange={(e) => setQuoteAmount(e.target.value)}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="quoteDescription">Description</Label>
                                  <Textarea
                                    id="quoteDescription"
                                    placeholder="Describe what's included..."
                                    value={quoteDescription}
                                    onChange={(e) => setQuoteDescription(e.target.value)}
                                    rows={3}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="quoteDuration">Estimated Duration</Label>
                                  <Input
                                    id="quoteDuration"
                                    placeholder="e.g., 4 hours"
                                    value={quoteDuration}
                                    onChange={(e) => setQuoteDuration(e.target.value)}
                                  />
                                </div>
                                <Button onClick={handleSubmitQuote} className="w-full" loading={isSubmitting}>
                                  Submit Quote
                                </Button>
                              </div>
                            </DialogContent>
                          </Dialog>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })
            )}
          </TabsContent>

          <TabsContent value="services" className="space-y-4">
            {services.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <Plus className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground mb-4">No services added yet</p>
                  <Button onClick={() => setShowAddServiceDialog(true)}>
                    Add Your First Service
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {services.map((service) => (
                  <Card key={service.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-lg">{service.title}</CardTitle>
                        <Badge variant={Number(service.isActive) > 0 ? 'default' : 'secondary'}>
                          {Number(service.isActive) > 0 ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <CardDescription>
                        {service.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        {service.basePrice && (
                          <div className="text-2xl font-bold text-primary">
                            £{service.basePrice}
                          </div>
                        )}
                        {service.durationMinutes && (
                          <div className="text-sm text-muted-foreground">
                            {Math.floor(service.durationMinutes / 60)}h {service.durationMinutes % 60}m
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="quotes" className="space-y-4">
            {quotes.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <DollarSign className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No quotes submitted yet</p>
                </CardContent>
              </Card>
            ) : (
              quotes.map((quote) => {
                const request = requestLookup[quote.bookingRequestId]
                return (
                  <Card key={quote.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle>Quote for: {request?.title || 'Request'}</CardTitle>
                          <CardDescription className="mt-1">
                            {quote.description}
                          </CardDescription>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-primary">
                            £{quote.amount}
                          </div>
                          <Badge className={statusColors[quote.status]}>
                            {quote.status}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-sm text-muted-foreground">
                        {quote.estimatedDuration && (
                          <span>Duration: {quote.estimatedDuration}</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })
            )}
          </TabsContent>

          <TabsContent value="bookings" className="space-y-4">
            {bookings.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No bookings yet</p>
                </CardContent>
              </Card>
            ) : (
              bookings.map((booking) => {
                const quote = quotes.find(q => q.id === booking.quoteId)
                const request = quote ? requestLookup[quote.bookingRequestId] : null

                return (
                  <Card key={booking.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle>Booking #{booking.id.slice(-8)}</CardTitle>
                          <CardDescription>
                            Amount: £{booking.amount}
                          </CardDescription>
                        </div>
                        <div className="text-right space-y-1">
                          <Badge className={statusColors[booking.status]}>
                            {booking.status}
                          </Badge>
                          <Badge className={statusColors[booking.paymentStatus]}>
                            Payment: {booking.paymentStatus}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="bg-muted/30 p-3 rounded-md border">
                          <h4 className="font-medium text-sm mb-1 text-primary">Service Requested</h4>
                          <p className="font-semibold text-sm mb-1">{request?.title || 'Unknown Service'}</p>
                          <p className="text-xs text-muted-foreground">{request?.description || 'No description available'}</p>
                        </div>
                        <div className="bg-muted/30 p-3 rounded-md border">
                          <h4 className="font-medium text-sm mb-1 text-primary">Your Quote</h4>
                          <p className="text-sm">{quote?.description || 'No quote description'}</p>
                          {quote?.estimatedDuration && (
                            <p className="text-xs text-muted-foreground mt-1">Duration: {quote.estimatedDuration}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Created: {new Date(booking.createdAt).toLocaleDateString()}
                      </div>
                    </CardContent>
                  </Card>
                )
              })
            )}
          </TabsContent>

          <TabsContent value="invoices" className="space-y-4">
            {invoices.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <DollarSign className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No invoices generated yet</p>
                </CardContent>
              </Card>
            ) : (
              invoices.map((invoice) => (
                <Card key={invoice.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle>Invoice #{invoice.invoice_number || invoice.invoiceNumber}</CardTitle>
                        <CardDescription>
                          Amount: £{invoice.amount}
                        </CardDescription>
                      </div>
                      <div className="text-right space-y-1">
                        <Badge className={statusColors[invoice.status] || 'bg-gray-100 text-gray-800'}>
                          {invoice.status}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-muted-foreground">
                        Created: {new Date(invoice.created_at || invoice.createdAt).toLocaleDateString()}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/invoice/${invoice.id}`)}
                      >
                        View Invoice
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}