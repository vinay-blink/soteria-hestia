/**
 * PayPal integration utilities
 * Handles payment processing and receipt generation
 */

export interface PayPalOrderData {
  bookingId: string
  amount: number
  userId: string
  providerId: string
}

export interface PayPalCaptureData {
  orderId: string
  bookingId: string
}

/**
 * Validate payment amount
 */
export function validatePaymentAmount(amount: number): boolean {
  // PayPal minimum is $0.01
  if (amount < 0.01) return false
  // Maximum reasonable amount
  if (amount > 999999.99) return false
  return true
}

/**
 * Format currency for PayPal
 */
export function formatCurrency(amount: number): string {
  return amount.toFixed(2)
}

/**
 * Generate payment receipt ID
 */
export function generateReceiptId(): string {
  return `rcpt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Generate payment ID
 */
export function generatePaymentId(): string {
  return `pay_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}
