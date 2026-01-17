import { useState } from 'react'
import { toast } from 'sonner'
import { Booking } from '@/lib/blink'
import { Button } from '@/components/ui/button'
import { LoadingDots } from '@/components/ui/loading-dots'

declare global {
  interface Window {
    paypal?: any
  }
}

interface PayPalCheckoutProps {
  booking: Booking
  onSuccess: (paymentId: string, transactionId: string, method: 'paypal' | 'pod') => Promise<void> | void
  onError?: (error: string) => void
  onPaymentMethodChange?: (method: 'paypal' | 'pod') => void
}

export function PayPalCheckout({ booking, onSuccess: _onSuccess, onError, onPaymentMethodChange }: PayPalCheckoutProps) {
  const [isStarting, setIsStarting] = useState(false)
  const [isProcessingPOD, setIsProcessingPOD] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'paypal' | 'pod'>('paypal')

  // Redirect flow (create order → approve on paypal.com → return → capture) does not require
  // loading the PayPal JS SDK or a client-id in the browser.

  const startPayPalCheckout = async () => {
    try {
      setIsStarting(true)

      const functionUrl = `https://tvkman3n--paypal-create-order.functions.blink.new`
      
      // Use the root URL for redirects to avoid 404s on deep links during the redirect flow.
      // The app will handle the redirect back to the dashboard from the root.
      const returnUrl = `${window.location.origin}/customer/dashboard?bookingId=${booking.id}&status=success`
      const cancelUrl = `${window.location.origin}/customer/dashboard?bookingId=${booking.id}&status=cancel`

      const response = await fetch(functionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: booking.id,
          amount: booking.amount,
          userId: booking.userId,
          providerId: booking.providerId,
          returnUrl,
          cancelUrl
        })
      })

      if (!response.ok) {
        const error = await response.json().catch(() => ({}))
        throw new Error(error.error || 'Failed to create PayPal order')
      }

      const orderData = await response.json() as { id: string, approveUrl: string }

      if (!orderData.approveUrl) {
        throw new Error('PayPal approval URL missing')
      }

      // PayPal approval happens on paypal.com; capture happens after redirect back.
      window.location.assign(orderData.approveUrl)
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to start PayPal checkout'
      toast.error(msg)
      onError?.(msg)
    } finally {
      setIsStarting(false)
    }
  }

  const handlePaymentMethodChange = (method: 'paypal' | 'pod') => {
    setPaymentMethod(method)
    onPaymentMethodChange?.(method)
  }

  const handlePayOnDelivery = async () => {
    try {
      setIsProcessingPOD(true)
      // Payment on delivery doesn't need PayPal - just notify parent
      await _onSuccess('pod_' + Date.now(), 'N/A', 'pod')
    } catch (error) {
      console.error('Failed to process POD:', error)
      toast.error('An error occurred while generating the invoice.')
    } finally {
      setIsProcessingPOD(false)
    }
  }

  return (
    <div className="w-full bg-background rounded-lg border border-border p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-foreground mb-2">Complete Payment</h3>
        <p className="text-muted-foreground text-sm">
          Amount due: <span className="font-bold text-primary">£{booking.amount.toFixed(2)}</span>
        </p>
      </div>

      {/* Payment Method Selection */}
      <div className="mb-6 space-y-3">
        <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
          <input
            type="radio"
            name="paymentMethod"
            value="paypal"
            checked={paymentMethod === 'paypal'}
            onChange={() => handlePaymentMethodChange('paypal')}
            className="w-4 h-4 text-primary"
          />
          <div className="flex-1">
            <div className="font-medium">Pay with PayPal</div>
            <div className="text-xs text-muted-foreground">Pay securely online now</div>
          </div>
        </label>

        <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
          <input
            type="radio"
            name="paymentMethod"
            value="pod"
            checked={paymentMethod === 'pod'}
            onChange={() => handlePaymentMethodChange('pod')}
            className="w-4 h-4 text-primary"
          />
          <div className="flex-1">
            <div className="font-medium">Payment on Delivery</div>
            <div className="text-xs text-muted-foreground">Pay via EFT using invoice details</div>
          </div>
        </label>
      </div>

      {paymentMethod === 'paypal' ? (
        <>
          <Button
            type="button"
            className="w-full"
            onClick={startPayPalCheckout}
            disabled={isStarting}
            aria-busy={isStarting}
          >
            {isStarting ? <LoadingDots label="Redirecting to PayPal" /> : 'Pay with PayPal'}
          </Button>

          <p className="mt-3 text-xs text-muted-foreground">
            You'll be redirected to PayPal to approve the payment, then returned here to finalize.
          </p>
        </>
      ) : (
        <>
          <Button
            type="button"
            className="w-full"
            onClick={handlePayOnDelivery}
            disabled={isStarting || isProcessingPOD}
          >
            {isProcessingPOD ? <LoadingDots label="Generating Invoice" /> : 'Generate Invoice'}
          </Button>

          <p className="mt-3 text-xs text-muted-foreground">
            An invoice will be generated and sent to your email with bank details for EFT payment.
          </p>
        </>
      )}
    </div>
  )
}