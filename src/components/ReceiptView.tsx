import { Download, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export interface PaymentReceipt {
  id: string
  bookingId: string
  amount: number
  currency: string
  status: string
  paypalTransactionId: string
  createdAt: string
  customerName: string
  providerName: string
  serviceDescription: string
}

interface ReceiptViewProps {
  receipt: PaymentReceipt
}

export function ReceiptView({ receipt }: ReceiptViewProps) {
  const handleDownloadReceipt = () => {
    // Generate PDF receipt
    const receiptContent = `
PAYMENT RECEIPT
===============
Receipt ID: ${receipt.id}
Booking ID: ${receipt.bookingId}
Transaction ID: ${receipt.paypalTransactionId}

Date: ${new Date(receipt.createdAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })}

DETAILS:
Customer: ${receipt.customerName}
Provider: ${receipt.providerName}
Service: ${receipt.serviceDescription}

Amount: £${receipt.amount.toFixed(2)} ${receipt.currency}
Status: ${receipt.status.toUpperCase()}

Payment Method: PayPal
    `

    const element = document.createElement('a')
    element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(receiptContent))
    element.setAttribute('download', `receipt-${receipt.id}.txt`)
    element.style.display = 'none'
    document.body.appendChild(element)
    element.click()
    document.body.removeChild(element)
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <FileText className="h-6 w-6 text-primary" />
            <div>
              <CardTitle>Payment Receipt</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Receipt ID: {receipt.id.slice(0, 8)}...
              </p>
            </div>
          </div>
          <Badge 
            className={receipt.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}
          >
            {receipt.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Amount */}
        <div className="bg-muted/50 rounded-lg p-4 border border-border">
          <div className="text-sm text-muted-foreground mb-1">Total Amount</div>
          <div className="text-3xl font-bold text-primary">
            £{receipt.amount.toFixed(2)}
          </div>
          <div className="text-xs text-muted-foreground mt-2">
            {receipt.currency}
          </div>
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-muted-foreground">Customer</label>
            <p className="text-foreground font-medium mt-1">{receipt.customerName}</p>
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground">Provider</label>
            <p className="text-foreground font-medium mt-1">{receipt.providerName}</p>
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground">Service</label>
            <p className="text-foreground font-medium mt-1">{receipt.serviceDescription}</p>
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground">Payment Method</label>
            <p className="text-foreground font-medium mt-1">PayPal</p>
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground">Transaction ID</label>
            <p className="text-foreground font-medium mt-1 text-sm font-mono">
              {receipt.paypalTransactionId.slice(0, 16)}...
            </p>
          </div>
          <div>
            <label className="text-sm font-medium text-muted-foreground">Date</label>
            <p className="text-foreground font-medium mt-1">
              {new Date(receipt.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>

        {/* Download Button */}
        <div className="flex gap-2">
          <Button 
            onClick={handleDownloadReceipt}
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            Download Receipt
          </Button>
        </div>

        {/* Payment Confirmation Message */}
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="text-sm text-green-800">
            ✓ Your payment has been processed successfully. The service provider has been notified and will contact you shortly to confirm the service details.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
