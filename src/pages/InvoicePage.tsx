import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { blink } from '@/lib/blink'
import { InvoiceView } from '@/components/InvoiceView'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'

export function InvoicePage() {
  const { invoiceId } = useParams()
  const { user, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [invoice, setInvoice] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }

    loadInvoice()
  }, [invoiceId, isAuthenticated])

  const loadInvoice = async () => {
    if (!invoiceId) {
      toast.error('Invoice ID not found')
      navigate('/customer/dashboard')
      return
    }

    try {
      setIsLoading(true)
      
      // Get invoice data
      const inv = await blink.db.invoices.get<any>(invoiceId)

      if (!inv) {
        toast.error('Invoice not found')
        navigate('/customer/dashboard')
        return
      }

      // Get customer details
      const customerData = await blink.db.users.get<any>(inv.user_id || inv.userId)
      
      // Get provider details
      const providerData = await blink.db.serviceProviders.get<any>(inv.provider_id || inv.providerId)

      setInvoice({
        id: inv.id,
        invoiceNumber: inv.invoice_number || inv.invoiceNumber,
        amount: inv.amount,
        bookingId: inv.booking_id || inv.bookingId,
        status: inv.status,
        bankName: inv.bank_name || inv.bankName,
        accountHolderName: inv.account_holder_name || inv.accountHolderName,
        accountNumber: inv.account_number || inv.accountNumber,
        sortCode: inv.sort_code || inv.sortCode,
        referenceNumber: inv.reference_number || inv.referenceNumber,
        createdAt: inv.created_at || inv.createdAt,
        customerName: customerData?.displayName || customerData?.display_name || 'Customer',
        customerEmail: customerData?.email,
        providerName: providerData?.businessName || providerData?.business_name || 'Service Provider'
      })
    } catch (error) {
      console.error('Failed to load invoice:', error)
      toast.error('Failed to load invoice')
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-muted-foreground">Loading invoice...</p>
        </div>
      </div>
    )
  }

  if (!invoice) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">Invoice not found</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background py-8 px-4">
      <InvoiceView invoice={invoice} />
    </div>
  )
}
