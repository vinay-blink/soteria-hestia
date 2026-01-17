import { Link, useNavigate } from 'react-router-dom'
import { Shield, Menu, User, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/contexts/AuthContext'
import { useState } from 'react'

export function Navbar() {
  const { isAuthenticated, user, userRole, signOut } = useAuth()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  return (
    <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex items-center gap-3">
              <img src="/mia-app-logo-v2.png" alt="Mia App" className="h-12 w-12 rounded-full object-cover border-2 border-accent" />
              <span className="text-xl font-bold text-foreground">Mia App</span>
            </Link>
            
            <div className="hidden md:flex ml-10 gap-6">
              <Link to="/services" className="text-foreground hover:text-primary transition-colors">
                Our Services
              </Link>
              <Link to="/browse" className="text-foreground hover:text-primary transition-colors">
                Browse Providers
              </Link>
              <Link to="/how-it-works" className="text-foreground hover:text-primary transition-colors">
                How It Works
              </Link>
              {(userRole === 'customer' || !isAuthenticated) && (
                <Link to="/post-job" className="text-foreground hover:text-primary transition-colors font-medium text-accent">
                  Post a Job
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <Button asChild variant="ghost" className="hidden md:flex">
                  <Link to={userRole === 'provider' ? '/provider/dashboard' : '/customer/dashboard'}>
                    Dashboard
                  </Link>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="rounded-full overflow-hidden">
                      {user?.avatarUrl ? (
                        <img 
                          src={user.avatarUrl} 
                          alt={user.displayName || 'User'} 
                          className="h-full w-full object-cover" 
                        />
                      ) : (
                        <User className="h-5 w-5" />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>{user?.displayName || user?.email}</DropdownMenuLabel>
                    <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                      {userRole === 'provider' ? 'Service Provider' : 'Customer'}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to={userRole === 'provider' ? '/provider/dashboard' : '/customer/dashboard'}>
                        Dashboard
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/profile">Profile Settings</Link>
                    </DropdownMenuItem>
                    {userRole === 'admin' && (
                      <DropdownMenuItem asChild>
                        <Link to="/admin/sync">WHMCS Sync</Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to={userRole === 'provider' ? '/customer/dashboard' : '/provider/dashboard'}>
                        {userRole === 'provider' ? 'Switch to Customer' : 'Switch to Provider'}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                      <LogOut className="mr-2 h-4 w-4" />
                      Sign Out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" className="hidden md:flex">
                  <Link to="/login">Sign In</Link>
                </Button>
                <Button asChild className="hidden md:flex">
                  <Link to="/register">Get Started</Link>
                </Button>
              </>
            )}
            
            <Button 
              variant="ghost" 
              size="icon" 
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t">
          <div className="px-4 py-4 space-y-2">
            <Link 
              to="/services" 
              className="block py-2 text-foreground hover:text-primary"
              onClick={() => setMobileMenuOpen(false)}
            >
              Our Services
            </Link>
            <Link 
              to="/browse" 
              className="block py-2 text-foreground hover:text-primary"
              onClick={() => setMobileMenuOpen(false)}
            >
              Browse Providers
            </Link>
            <Link 
              to="/how-it-works" 
              className="block py-2 text-foreground hover:text-primary"
              onClick={() => setMobileMenuOpen(false)}
            >
              How It Works
            </Link>
            {isAuthenticated ? (
              <>
                <Link 
                  to={userRole === 'provider' ? '/provider/dashboard' : '/customer/dashboard'} 
                  className="block py-2 text-foreground hover:text-primary"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Dashboard
                </Link>
                <button 
                  onClick={() => { handleSignOut(); setMobileMenuOpen(false); }}
                  className="block w-full text-left py-2 text-destructive"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link 
                  to="/login" 
                  className="block py-2 text-foreground hover:text-primary"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Sign In
                </Link>
                <Link 
                  to="/register" 
                  className="block py-2 text-primary font-semibold"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  )
}
