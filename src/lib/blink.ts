import { createClient } from '@blinkdotnew/sdk'

export type UserRole = 'customer' | 'provider' | 'admin'

export interface ServiceCategory {
  id: string
  name: string
  description: string | null
  icon: string | null
  createdAt: string
}

export interface ServiceProvider {
  id: string
  userId: string
  businessName: string
  description: string | null
  profileImage: string | null
  phone: string | null
  location: string | null
  latitude: number | null
  longitude: number | null
  keywords: string | null
  rating: number
  totalReviews: number
  isVerified: string | number
  isActive: string | number
  createdAt: string
  updatedAt: string
}

export interface Service {
  id: string
  providerId: string
  categoryId: string
  title: string
  description: string | null
  basePrice: number | null
  priceType: string
  durationMinutes: number | null
  isActive: string | number
  createdAt: string
}

export interface BookingRequest {
  id: string
  userId: string
  providerId: string | null
  categoryId: string
  title: string
  description: string | null
  location: string | null
  preferredDate: string | null
  budget: number | null
  status: string
  createdAt: string
  updatedAt: string
}

export interface Quote {
  id: string
  bookingRequestId: string
  providerId: string
  serviceId: string | null
  amount: number
  description: string | null
  estimatedDuration: string | null
  status: string
  validUntil: string | null
  createdAt: string
  updatedAt: string
}

export interface Booking {
  id: string
  userId: string
  providerId: string
  quoteId: string
  serviceId: string | null
  amount: number
  scheduledDate: string | null
  status: string
  paymentStatus: string
  paymentId: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface Payment {
  id: string
  userId: string
  bookingId: string
  providerId: string
  amount: number
  currency: string
  paypalOrderId: string | null
  paypalTransactionId: string | null
  status: string
  paymentMethod: string
  receiptUrl: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface Invoice {
  id: string
  bookingId: string
  userId: string
  providerId: string
  amount: number
  invoiceNumber: string
  status: string
  paymentMethod: string
  bankName: string | null
  accountHolderName: string | null
  accountNumber: string | null
  sortCode: string | null
  referenceNumber: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface BlinkDB {
  serviceCategories: ServiceCategory
  serviceProviders: ServiceProvider
  services: Service
  bookingRequests: BookingRequest
  quotes: Quote
  bookings: Booking
  payments: Payment
  invoices: Invoice
}

// Mock type to allow generic methods on any table
interface MockRepo {
  list<T = any>(options?: any): Promise<T[]>
  create<T = any>(data: any): Promise<T>
  update<T = any>(id: string, data: any): Promise<T>
  delete(id: string): Promise<void>
  get<T = any>(id: string): Promise<T | null>
  count(options?: any): Promise<number>
  exists(options?: any): Promise<boolean>
  upsert<T = any>(data: any): Promise<T>
  createMany(data: any[]): Promise<any>
  updateMany(data: any[]): Promise<any>
  deleteMany(options?: any): Promise<any>
}

interface MockClient {
  auth: any
  storage: any
  db: {
    [tableName: string]: MockRepo
  } & {
    sql<T = any>(query: string, values?: any[]): Promise<{ rows: T[] }>
    raw<T = any>(query: string, values?: any[]): Promise<T[]> // Assume raw returns array directly based on usage
  }
}

// Re-export blink with type
export const blink = createClient({
  projectId: import.meta.env.VITE_BLINK_PROJECT_ID || 'soteria-hestia-on-qxo4y99d',
  publishableKey: import.meta.env.VITE_BLINK_PUBLISHABLE_KEY,
  authRequired: false,
  auth: { mode: 'headless' }
}) as any