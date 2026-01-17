import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Package, Clock, CheckCircle, XCircle, DollarSign, Mail, AlertTriangle, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { blink, BookingRequest, Quote, Booking, Payment } from '@/lib/blink'
import { notifications } from '@/lib/notifications'
import { useAuth } from '@/contexts/AuthContext'
import { PayPalCheckout } from '@/components/PayPalCheckout'
import { toast } from 'sonner'
import { whmcs } from '@/lib/whmcs'

export function CustomerDashboardPage() {
  const { user, isAuthenticated, isEmailVerified, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [requests, setRequests] = useState<BookingRequest[]>([])
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [invoices, setInvoices] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCapturing, setIsCapturing] = useState(false)
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isAcceptingQuote, setIsAcceptingQuote] = useState<string | null>(null)
  const [isDecliningQuote, setIsDecliningQuote] = useState<string | null>(null)
  const [isResendingEmail, setIsResendingEmail] = useState(false)
  const [emailResendCooldown, setEmailResendCooldown] = useState(0)

  useEffect(() => {
    if (authLoading) return

    if (!isAuthenticated) {
      navigate('/login')
      return
    }

    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isAuthenticated, user?.id])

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

  useEffect(() => {
    if (authLoading || !isAuthenticated) return
    if (isLoading) return

    // Handle PayPal return/cancel parameters
    const paypalStatus = searchParams.get('status')
    // PayPal returns the order id as `token` (sometimes also `orderID` depending on integration)
    const paypalOrderId = searchParams.get('token') ?? searchParams.get('orderID')
    const bookingIdFromUrl = searchParams.get('bookingId')

    if (!paypalOrderId || !paypalStatus || !bookingIdFromUrl) return

    const clearQueryParams = () => {
      const next = new URLSearchParams(searchParams)
      next.delete('status')
      next.delete('token')
      next.delete('orderID')
      next.delete('bookingId')
      setSearchParams(next, { replace: true })
    }

    const booking = bookings.find(b => b.id === bookingIdFromUrl)
    if (!booking) {
      toast.error('Booking not found for payment completion.')
      clearQueryParams()
      return
    }

    if (paypalStatus === 'cancel') {
      toast.info('Payment cancelled. You can try again when ready.')
      clearQueryParams()
      // Don't show error - just return to dashboard
      return
    }

    if (paypalStatus !== 'success') {
      clearQueryParams()
      return
    }

    setIsCapturing(true)
    // Capture order via edge function and then record payment
    const captureUrl = `https://tvkman3n--paypal-capture-order.functions.blink.new`

    fetch(captureUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: paypalOrderId, bookingId: bookingIdFromUrl })
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({} as any))
        if (!res.ok) {
          throw new Error(data?.error || 'Failed to capture PayPal order')
        }
        return data as { paypalOrderId: string; transactionId: string }
      })
      .then((data) => {
        if (!data?.paypalOrderId) {
          toast.error('Failed to capture PayPal order. Please try again.')
          clearQueryParams()
          setIsCapturing(false)
          return
        }

        handlePaymentSuccess(booking, data.paypalOrderId, data.transactionId || 'N/A')
        clearQueryParams()
      })
      .catch(err => {
        console.error('Error capturing PayPal order:', err)
        toast.error(err instanceof Error ? err.message : 'An error occurred while processing your payment.')
        clearQueryParams()
      })
      .finally(() => {
        setIsCapturing(false)
      })

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isLoading, bookings, searchParams.toString()])

  const loadData = async () => {
    if (!user) return

    setIsLoading(true)
    try {
      // Fetch all data in parallel for maximum speed
      const [requestsData, bookingsData, invoicesData, allQuotesData] = await Promise.all([
        blink.db.bookingRequests.list<BookingRequest>({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' }
        }),
        blink.db.bookings.list<Booking>({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' }
        }),
        blink.db.invoices.list<any>({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' }
        }),
        // Fetch ALL quotes for this user's requests in one call
        // We'll filter client-side instead of making N sequential calls
        blink.db.quotes.list<Quote>({
          orderBy: { createdAt: 'desc' },
          limit: 100 // Reasonable limit to avoid huge payloads
        })
      ])

      setRequests(requestsData)
      setBookings(bookingsData)
      setInvoices(invoicesData)

      // Filter quotes to only include those for this user's requests
      if (requestsData.length > 0) {
        const requestIds = new Set(requestsData.map(r => r.id))
        const userQuotes = allQuotesData.filter(q => requestIds.has(q.bookingRequestId))
        setQuotes(userQuotes)
      } else {
        setQuotes([])
      }
    } catch (error) {
      console.error('Failed to load data:', error)
      toast.error('Failed to load dashboard data')
    } finally {
      setIsLoading(false)
    }
  }

  const acceptQuote = async (quote: Quote) => {
    try {
      setIsAcceptingQuote(quote.id)
      // Update quote status
      await blink.db.quotes.update(quote.id, { status: 'accepted' })

      // Create booking
      const bookingId = `booking_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      await blink.db.bookings.create({
        id: bookingId,
        userId: user!.id,
        providerId: quote.providerId,
        quoteId: quote.id,
        serviceId: quote.serviceId,
        amount: quote.amount,
        scheduledDate: null,
        status: 'confirmed',
        paymentStatus: 'pending',
        notes: null
      })

      // Add WHMCS Order
      try {
        const currentUser = await blink.db.users.get<any>(user!.id)
        if (currentUser?.whmcsClientId) {
          // Default PID for service bookings, or map Mia categories to WHMCS products
          const pid = 1 
          
          await whmcs.addOrder({
            clientid: Number(currentUser.whmcsClientId),
            pid,
            paymentmethod: 'paypal',
            customfields: btoa(JSON.stringify({ 
              "Booking ID": bookingId,
              "Service": quote.title 
            }))
          })
        }
      } catch (whmcsError) {
        console.error('Failed to create WHMCS order:', whmcsError)
      }

      // Update request status
      await blink.db.bookingRequests.update(quote.bookingRequestId, { status: 'accepted' })

      // Notify provider
      try {
        const providerData = await blink.db.serviceProviders.get<any>(quote.providerId)
        if (providerData?.userId) {
          const providerUser = await blink.db.users.get<any>(providerData.userId)
          if (providerUser?.email) {
            await notifications.sendBookingConfirmedEmail(
              providerUser.email,
              bookingId,
              user?.displayName || 'A Customer'
            )
          }
        }
      } catch (err) {
        console.error('Failed to notify provider:', err)
      }

      toast.success('Quote accepted! Proceed to payment.')
      loadData()
    } catch (error) {
      console.error('Failed to accept quote:', error)
      toast.error('Failed to accept quote')
    } finally {
      setIsAcceptingQuote(null)
    }
  }

  const declineQuote = async (quote: Quote) => {
    try {
      setIsDecliningQuote(quote.id)
      // Update quote status
      await blink.db.quotes.update(quote.id, { status: 'declined' })

      // Notify provider
      try {
        const providerData = await blink.db.serviceProviders.get<any>(quote.providerId)
        if (providerData?.userId) {
          const providerUser = await blink.db.users.get<any>(providerData.userId)
          if (providerUser?.email) {
            const request = requests.find(r => r.id === quote.bookingRequestId)
            await notifications.sendQuoteDeclinedEmail(
              providerUser.email,
              request?.title || 'Service Request',
              user?.displayName || 'A Customer'
            )
          }
        }
      } catch (err) {
        console.error('Failed to notify provider of decline:', err)
      }

      toast.success('Quote declined.')
      loadData()
    } catch (error) {
      console.error('Failed to decline quote:', error)
      toast.error('Failed to decline quote')
    } finally {
      setIsDecliningQuote(null)
    }
  }

  const handlePaymentSuccess = async (booking: Booking, paymentId: string, transactionId: string, method: 'paypal' | 'pod' = 'paypal') => {
    try {
      setIsProcessing(true)
      setSelectedBooking(booking)

      if (method === 'pod') {
        // Payment on Delivery - create invoice
        const invoiceId = `inv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        const invoiceNumber = `INV-${Date.now()}`
        
        // Get provider details with bank info
        const providerData = await blink.db.serviceProviders.get<any>(booking.providerId)
        
        // Create invoice record
        await blink.db.invoices.create({
          id: invoiceId,
          bookingId: booking.id,
          userId: user!.id,
          providerId: booking.providerId,
          amount: booking.amount,
          invoiceNumber,
          status: 'pending',
          paymentMethod: 'pod',
          bankName: providerData?.bankName || providerData?.bank_name || 'Not provided',
          accountHolderName: providerData?.accountHolderName || providerData?.account_holder_name || 'Not provided',
          accountNumber: providerData?.accountNumber || providerData?.account_number || 'Not provided',
          sortCode: providerData?.sortCode || providerData?.sort_code || 'Not provided',
          referenceNumber: providerData?.referenceNumber || providerData?.reference_number || booking.id,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        })

        // Update booking with invoice reference
        await blink.db.bookings.update(booking.id, {
          paymentStatus: 'pending',
          paymentId: invoiceId,
          notes: `Payment on Delivery - Invoice: ${invoiceNumber}`
        })

        // Send invoice email to customer
        try {
          const currentUser = await blink.auth.me()
          await blink.notifications.email({
            to: currentUser?.email || user!.email,
            subject: `Invoice ${invoiceNumber} for Your Booking`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #333;">Invoice for Your Service Booking</h2>
                <p>Dear ${currentUser?.displayName || 'Customer'},</p>
                <p>Please find below the invoice details for your booking:</p>
                
                <div style="background: #f5f5f5; padding: 20px; margin: 20px 0; border-radius: 8px;">
                  <h3 style="margin-top: 0;">Invoice Details</h3>
                  <p><strong>Invoice Number:</strong> ${invoiceNumber}</p>
                  <p><strong>Amount Due:</strong> £${booking.amount.toFixed(2)}</p>
                  <p><strong>Booking ID:</strong> ${booking.id}</p>
                </div>

                <div style="background: #fff3cd; padding: 20px; margin: 20px 0; border-radius: 8px; border-left: 4px solid #ffc107;">
                  <h3 style="margin-top: 0;">Payment Details (EFT)</h3>
                  <p><strong>Bank Name:</strong> ${providerData?.bankName || providerData?.bank_name || 'Not provided'}</p>
                  <p><strong>Account Holder:</strong> ${providerData?.accountHolderName || providerData?.account_holder_name || 'Not provided'}</p>
                  <p><strong>Account Number:</strong> ${providerData?.accountNumber || providerData?.account_number || 'Not provided'}</p>
                  <p><strong>Sort Code:</strong> ${providerData?.sortCode || providerData?.sort_code || 'Not provided'}</p>
                  <p><strong>Reference:</strong> ${providerData?.referenceNumber || providerData?.reference_number || booking.id}</p>
                </div>

                <p><strong>Important:</strong> Please use the reference number when making your payment to ensure it's properly allocated to your booking.</p>
                
                <p>View your invoice online: <a href="${window.location.origin}/invoice/${invoiceId}">View Invoice</a></p>
                
                <p>Thank you for choosing our services!</p>
              </div>
            `,
            text: `Invoice ${invoiceNumber}\n\nAmount Due: £${booking.amount.toFixed(2)}\n\nBank: ${providerData?.bankName || 'Not provided'}\nAccount Holder: ${providerData?.accountHolderName || 'Not provided'}\nAccount Number: ${providerData?.accountNumber || 'Not provided'}\nSort Code: ${providerData?.sortCode || 'Not provided'}\nReference: ${providerData?.referenceNumber || booking.id}`
          })
        } catch (emailError) {
          console.error('Failed to send invoice email:', emailError)
          // Don't fail the whole process if email fails
        }

        // Notify provider about new booking/invoice
        try {
          if (providerData?.userId) {
            const providerUser = await blink.db.users.get<any>(providerData.userId)
            if (providerUser?.email) {
              await notifications.sendBookingConfirmedEmail(
                providerUser.email,
                booking.id,
                user?.displayName || 'A Customer'
              )
            }
          }
        } catch (err) {
           console.error('Failed to notify provider of invoice:', err)
        }

        setShowPaymentModal(false)
        toast.success('Invoice generated and sent to your email!')
        navigate(`/invoice/${invoiceId}`)
        loadData()
      } else {
        // PayPal payment
        const paymentRecordId = `pay_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        
        await blink.db.payments.create({
          id: paymentRecordId,
          userId: user!.id,
          bookingId: booking.id,
          providerId: booking.providerId,
          amount: booking.amount,
          currency: 'GBP',
          paypalOrderId: paymentId,
          paypalTransactionId: transactionId,
          status: 'completed',
          paymentMethod: 'paypal',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        })

        // Update booking payment status
        await blink.db.bookings.update(booking.id, {
          paymentStatus: 'completed',
          paymentId: paymentRecordId
        })

        // Notify provider about payment
        try {
          const providerData = await blink.db.serviceProviders.get<any>(booking.providerId)
          if (providerData?.userId) {
            const providerUser = await blink.db.users.get<any>(providerData.userId)
            if (providerUser?.email) {
              await notifications.sendPaymentReceivedEmail(
                providerUser.email,
                booking.id,
                booking.amount
              )
            }
          }
        } catch (err) {
          console.error('Failed to notify provider of payment:', err)
        }

        setShowPaymentModal(false)
        toast.success('Payment completed! Receipt has been generated.')
        navigate(`/receipt/${paymentRecordId}`)
        loadData()
      }
    } catch (error) {
      console.error('Failed to process payment:', error)
      toast.error('Failed to process payment. Please contact support.')
    } finally {
      setIsProcessing(false)
    }
  }

  const openPaymentModal = (booking: Booking) => {
    setSelectedBooking(booking)
    setShowPaymentModal(true)
  }

  const statusColors: Record<string, string> = {
    open: 'bg-blue-100 text-blue-800',
    accepted: 'bg-green-100 text-green-800 border-green-200',
    closed: 'bg-gray-100 text-gray-800 border-gray-200',
    pending: 'bg-primary/10 text-primary border-primary/20',
    confirmed: 'bg-green-100 text-green-800 border-green-200',
    completed: 'bg-green-100 text-green-800 border-green-200', // Changed to green
    cancelled: 'bg-red-100 text-red-800 border-red-200',
    declined: 'bg-red-100 text-red-800 border-red-200'
  }

  if (authLoading || isLoading || isCapturing) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-muted-foreground">
            {isCapturing ? 'Confirming your payment...' : 'Loading dashboard...'}
          </p>
        </div>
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

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Customer Dashboard</h1>
          <p className="text-muted-foreground">Manage your service requests and bookings</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Active Requests</CardDescription>
              <CardTitle className="text-3xl">
                {requests.filter(r => r.status === 'open').length}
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
              <CardDescription>Confirmed Bookings</CardDescription>
              <CardTitle className="text-3xl">
                {bookings.filter(b => b.status === 'confirmed').length}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Completed</CardDescription>
              <CardTitle className="text-3xl">
                {bookings.filter(b => b.status === 'completed').length}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="requests" className="space-y-6">
          <TabsList>
            <TabsTrigger value="requests">My Requests</TabsTrigger>
            <TabsTrigger value="quotes">Received Quotes</TabsTrigger>
            <TabsTrigger value="bookings">My Bookings</TabsTrigger>
            <TabsTrigger value="invoices">My Invoices</TabsTrigger>
          </TabsList>

          <TabsContent value="requests" className="space-y-4">
            {requests.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground mb-4">No service requests yet</p>
                  <Button onClick={() => navigate('/browse')}>
                    Browse Services
                  </Button>
                </CardContent>
              </Card>
            ) : (
              requests.map((request) => (
                <Card key={request.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle>{request.title}</CardTitle>
                        <CardDescription className="mt-1">
                          {request.description}
                        </CardDescription>
                      </div>
                      <Badge className={statusColors[request.status]}>
                        {request.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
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
                      <div>
                        <span className="text-muted-foreground">Quotes:</span>
                        <p className="font-medium">
                          {quotes.filter(q => q.bookingRequestId === request.id).length}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="quotes" className="space-y-4">
            {quotes.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No quotes received yet</p>
                </CardContent>
              </Card>
            ) : (
              quotes.map((quote) => {
                const request = requests.find(r => r.id === quote.bookingRequestId)
                return (
                  <Card key={quote.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle>Quote for: {request?.title}</CardTitle>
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
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-muted-foreground">
                          {quote.estimatedDuration && (
                            <span>Duration: {quote.estimatedDuration}</span>
                          )}
                        </div>
                        {quote.status === 'pending' && (
                          <div className="flex gap-2">
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => declineQuote(quote)}
                              loading={isDecliningQuote === quote.id}
                              disabled={isAcceptingQuote === quote.id}
                            >
                              Decline
                            </Button>
                            <Button 
                              size="sm"
                              onClick={() => acceptQuote(quote)}
                              loading={isAcceptingQuote === quote.id}
                              disabled={isDecliningQuote === quote.id}
                            >
                              Accept & Pay
                            </Button>
                          </div>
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
                const request = quote ? requests.find(r => r.id === quote.bookingRequestId) : null
                
                return (
                  <Card key={booking.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle>
                            {request?.title || `Booking #${booking.id.slice(-8)}`}
                          </CardTitle>
                          <CardDescription>
                            {request?.description ? (
                               <span className="line-clamp-1">{request.description}</span>
                            ) : (
                               <span>Booking Ref: #{booking.id.slice(-8)}</span>
                            )}
                          </CardDescription>
                          <div className="mt-1 font-semibold">
                            £{booking.amount.toFixed(2)}
                          </div>
                        </div>
                        <div className="text-right space-y-1">
                          <Badge className={statusColors[booking.status]}>
                            {booking.status}
                          </Badge>
                          <Badge className={statusColors[booking.paymentStatus]}>
                            {booking.paymentStatus === 'completed' ? 'Payment Complete' : `Payment: ${booking.paymentStatus}`}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-muted-foreground">Original Request</p>
                          <div className="bg-muted/50 p-3 rounded-md text-sm">
                            {request?.description || 'No description available'}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-muted-foreground">Provider Quote</p>
                          <div className="bg-muted/50 p-3 rounded-md text-sm">
                            {quote?.description || 'No quote details available'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="text-sm text-muted-foreground">
                          Created: {new Date(booking.createdAt).toLocaleDateString()}
                        </div>
                        <div className="flex gap-2">
                          {booking.paymentStatus === 'pending' && (
                            <Button 
                              size="sm"
                              onClick={() => openPaymentModal(booking)}
                              loading={isProcessing}
                            >
                              Complete Payment
                            </Button>
                          )}
                          {booking.paymentStatus === 'completed' && booking.paymentId && (
                            <Button 
                              size="sm"
                              variant="outline"
                              onClick={() => navigate(`/receipt/${booking.paymentId}`)}
                            >
                              View Receipt
                            </Button>
                          )}
                        </div>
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
                          Amount: £{Number(invoice.amount).toFixed(2)}
                        </CardDescription>
                      </div>
                      <Badge className={invoice.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-primary/10 text-primary border-primary/20 border'}>
                        {invoice.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-muted-foreground">
                        Date: {new Date(invoice.created_at || invoice.createdAt).toLocaleDateString()}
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

      {/* Payment Modal */}
      <Dialog open={showPaymentModal} onOpenChange={setShowPaymentModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Complete Payment</DialogTitle>
            <DialogDescription>
              {selectedBooking && (
                <>Pay £{selectedBooking.amount.toFixed(2)} to confirm your booking</>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedBooking && (
            <PayPalCheckout 
              booking={selectedBooking}
              onSuccess={(paymentId, transactionId, method) => handlePaymentSuccess(selectedBooking, paymentId, transactionId, method)}
              onError={() => setShowPaymentModal(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
