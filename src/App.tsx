import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'sonner'
import { Suspense, lazy } from 'react'
import { AuthProvider } from './contexts/AuthContext'
import { Navbar } from './components/layout/Navbar'

// Eagerly load critical pages
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { AdminLoginPage } from './pages/AdminLoginPage'
import { AdminDashboardPage } from './pages/AdminDashboardPage'

// Lazy load other pages for faster initial load
const ServicesPage = lazy(() => import('./pages/ServicesPage').then(m => ({ default: m.ServicesPage })))
const ProviderRegisterPage = lazy(() => import('./pages/ProviderRegisterPage').then(m => ({ default: m.ProviderRegisterPage })))
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage').then(m => ({ default: m.VerifyEmailPage })))
const BrowsePage = lazy(() => import('./pages/BrowsePage').then(m => ({ default: m.BrowsePage })))
const ProviderProfilePage = lazy(() => import('./pages/ProviderProfilePage').then(m => ({ default: m.ProviderProfilePage })))
const CustomerDashboardPage = lazy(() => import('./pages/CustomerDashboardPage').then(m => ({ default: m.CustomerDashboardPage })))
const ProviderDashboardPage = lazy(() => import('./pages/ProviderDashboardPage').then(m => ({ default: m.ProviderDashboardPage })))
const ReceiptPage = lazy(() => import('./pages/ReceiptPage').then(m => ({ default: m.ReceiptPage })))
const InvoicePage = lazy(() => import('./pages/InvoicePage').then(m => ({ default: m.InvoicePage })))
const ProfileSettingsPage = lazy(() => import('./pages/ProfileSettingsPage').then(m => ({ default: m.ProfileSettingsPage })))
const HowItWorksPage = lazy(() => import('./pages/HowItWorksPage').then(m => ({ default: m.HowItWorksPage })))
const PostJobPage = lazy(() => import('./pages/PostJobPage').then(m => ({ default: m.PostJobPage })))
const ProviderOnboardingPage = lazy(() => import('./pages/ProviderOnboardingPage').then(m => ({ default: m.ProviderOnboardingPage })))
const SyncPage = lazy(() => import('./pages/SyncPage'))

// Loading fallback component
function PageLoader() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-muted-foreground">Loading...</p>
      </div>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-background">
          <Navbar />
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Eagerly loaded routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/verify-email/new" element={<VerifyEmailPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
              
              {/* Lazy loaded routes */}
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/provider/register" element={<ProviderRegisterPage />} />
              <Route path="/browse" element={<BrowsePage />} />
              <Route path="/provider/:providerId" element={<ProviderProfilePage />} />
              <Route path="/customer/dashboard" element={<CustomerDashboardPage />} />
              <Route path="/provider/dashboard" element={<ProviderDashboardPage />} />
              <Route path="/receipt/:receiptId" element={<ReceiptPage />} />
              <Route path="/invoice/:invoiceId" element={<InvoicePage />} />
              <Route path="/profile" element={<ProfileSettingsPage />} />
              <Route path="/provider/onboarding" element={<ProviderOnboardingPage />} />
              <Route path="/post-job" element={<PostJobPage />} />
              <Route path="/admin/sync" element={<SyncPage />} />
            </Routes>
          </Suspense>
          <Toaster position="top-center" />
        </div>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
