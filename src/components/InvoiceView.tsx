import { FileText, Printer, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

interface InvoiceData {
  id: string
  invoiceNumber: string
  amount: number
  bookingId: string
  status: string
  bankName?: string
  accountHolderName?: string
  accountNumber?: string
  sortCode?: string
  referenceNumber?: string
  createdAt: string
  customerName?: string
  customerEmail?: string
  providerName?: string
}

interface InvoiceViewProps {
  invoice: InvoiceData
  showActions?: boolean
}

export function InvoiceView({ invoice, showActions = true }: InvoiceViewProps) {
  const handlePrint = () => {
    window.print()
  }

  const handleDownload = () => {
    // Create a print-friendly version
    window.print()
  }

  return (
    <div className="max-w-4xl mx-auto">
      {showActions && (
        <div className="flex justify-end gap-2 mb-4 print:hidden">
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            Print
          </Button>
          <Button variant="outline" onClick={handleDownload}>
            <Download className="h-4 w-4 mr-2" />
            Download PDF
          </Button>
        </div>
      )}

      <Card className="print:shadow-none print:border-0">
        <CardContent className="p-8">
          {/* Header */}
          <div className="flex justify-between items-start mb-8">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-2">INVOICE</h1>
              <p className="text-muted-foreground">
                Invoice #{invoice.invoiceNumber}
              </p>
            </div>
            <div className="text-right">
              <FileText className="h-12 w-12 text-primary mb-2" />
              <p className="text-sm text-muted-foreground">
                Date: {new Date(invoice.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          <Separator className="my-6" />

          {/* Bill To / From */}
          <div className="grid grid-cols-2 gap-8 mb-8">
            <div>
              <h3 className="font-semibold text-lg mb-2">Bill To:</h3>
              <p className="text-muted-foreground">
                {invoice.customerName || 'Customer'}
              </p>
              {invoice.customerEmail && (
                <p className="text-sm text-muted-foreground">{invoice.customerEmail}</p>
              )}
            </div>
            <div>
              <h3 className="font-semibold text-lg mb-2">From:</h3>
              <p className="text-muted-foreground">
                {invoice.providerName || 'Service Provider'}
              </p>
            </div>
          </div>

          <Separator className="my-6" />

          {/* Invoice Details */}
          <div className="mb-8">
            <h3 className="font-semibold text-lg mb-4">Service Details</h3>
            <div className="bg-muted/50 p-4 rounded-lg">
              <div className="flex justify-between mb-2">
                <span className="text-muted-foreground">Booking ID:</span>
                <span className="font-medium">{invoice.bookingId}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-muted-foreground">Status:</span>
                <span className="font-medium capitalize">{invoice.status}</span>
              </div>
              <Separator className="my-4" />
              <div className="flex justify-between text-xl font-bold">
                <span>Total Amount:</span>
                <span className="text-primary">£{invoice.amount.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <Separator className="my-6" />

          {/* Payment Details */}
          <div className="bg-primary/10 dark:bg-primary/20 p-6 rounded-lg border-l-4 border-primary text-foreground">
            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2 text-[#121212]">
              <FileText className="h-5 w-5" />
              Payment Details (EFT)
            </h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <span className="text-[#121212]/70">Bank Name:</span>
                <span className="font-medium">{invoice.bankName || 'Not provided'}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <span className="text-[#121212]/70">Account Holder:</span>
                <span className="font-medium">{invoice.accountHolderName || 'Not provided'}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <span className="text-[#121212]/70">Account Number:</span>
                <span className="font-medium">{invoice.accountNumber || 'Not provided'}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <span className="text-[#121212]/70">Sort Code:</span>
                <span className="font-medium">{invoice.sortCode || 'Not provided'}</span>
              </div>
              <Separator className="my-2 bg-amber-200" />
              <div className="grid grid-cols-2 gap-2">
                <span className="text-[#121212] font-semibold">Payment Reference:</span>
                <span className="font-bold text-[#121212]">{invoice.referenceNumber || invoice.bookingId}</span>
              </div>
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-8 p-4 bg-muted rounded-lg">
            <p className="text-sm text-muted-foreground">
              <strong>Payment Instructions:</strong> Please make your payment via Electronic Funds Transfer (EFT) using the bank details provided above. 
              <strong className="text-foreground"> Important:</strong> When making your payment, please use the Payment Reference number to ensure your payment is properly allocated to this invoice.
            </p>
          </div>

          {/* Footer */}
          <div className="mt-8 pt-6 border-t text-center text-sm text-muted-foreground">
            <p>Thank you for your business!</p>
            <p className="mt-2">For any questions regarding this invoice, please contact the service provider.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
