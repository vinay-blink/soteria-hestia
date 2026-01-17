import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ReceiptView, PaymentReceipt } from '@/components/ReceiptView'
import { blink } from '@/lib/blink'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'

export function ReceiptPage() {
  const { receiptId } = useParams<{ receiptId: string }>()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return

    if (!isAuthenticated) {
      navigate('/login')
      return
    }

    loadReceipt()
  }, [receiptId, isAuthenticated, authLoading])

  const loadReceipt = async () => {
    if (!receiptId) return

    try {
      setIsLoading(true)
      const payment = await blink.db.payments.get<any>(receiptId)

      if (!payment) {
        toast.error('Receipt not found')
        navigate('/customer/dashboard')
        return
      }

      const [booking, provider] = await Promise.all([
        blink.db.bookings.get<any>(payment.bookingId),
        blink.db.serviceProviders.get<any>(payment.providerId)
      ])

      const userData = await blink.auth.me()

      setReceipt({
        id: payment.id,
        bookingId: payment.bookingId,
        amount: payment.amount,
        currency: payment.currency || 'USD',
        status: payment.status,
        paypalTransactionId: payment.paypalTransactionId || 'N/A',
        createdAt: payment.createdAt,
        customerName: userData?.displayName || 'Customer',
        providerName: provider?.businessName || provider?.business_name || 'Service Provider',
        serviceDescription: 'Professional Service'
      })
    } catch (error) {
      console.error('Failed to load receipt:', error)
      toast.error('Failed to load receipt')
      navigate('/dashboard')
    } finally {
      setIsLoading(false)
    }
  }

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">
            {authLoading ? 'Authenticating...' : 'Loading receipt...'}
          </p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) return null

  if (!receipt) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground mb-4">Receipt not found</p>
            <Button onClick={() => navigate('/dashboard')}>
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          className="mb-6 gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Payment Receipt</h1>
            <p className="text-muted-foreground mt-2">
              Your payment has been processed and recorded
            </p>
          </div>

          <ReceiptView receipt={receipt} />

          <div className="flex gap-2">
            <Button
              onClick={() => navigate('/dashboard')}
              className="flex-1"
            >
              Return to Dashboard
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate('/dashboard/bookings')}
              className="flex-1"
            >
              View Booking
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}