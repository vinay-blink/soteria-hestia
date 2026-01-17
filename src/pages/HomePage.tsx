import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Shield, Sparkles, Briefcase, Car, ChefHat, Dumbbell, Search, ArrowRight, CheckCircle2, ShieldCheck, Star, Building2, PartyPopper, Waves, Hammer, Calendar, Home, ShoppingBag, Coffee } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { blink, ServiceCategory } from '@/lib/blink'
import { useAuth } from '@/contexts/AuthContext'
import { ProviderMap } from '@/components/ProviderMap'
import { motion } from 'framer-motion'
import { Badge } from '@/components/ui/badge'

const iconMap: Record<string, any> = {
  Shield,
  Sparkles,
  Briefcase,
  Car,
  ChefHat,
  Dumbbell,
  Building2,
  PartyPopper,
  Waves,
  Hammer,
  Calendar,
  Home,
  ShoppingBag,
  Coffee
}

export function HomePage() {
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const navigate = useNavigate()
  const { isAuthenticated, userRole } = useAuth()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    // If we have payment params on the home page, redirect to the dashboard
    // This handles the redirect from PayPal to root / to avoid 404s
    const status = searchParams.get('status')
    const bookingId = searchParams.get('bookingId')
    const token = searchParams.get('token')

    if (status && bookingId && token) {
      navigate(`/customer/dashboard?${searchParams.toString()}`, { replace: true })
      return
    }

    loadCategories()
  }, [searchParams, navigate])

  const loadCategories = async () => {
    try {
      const result = await blink.db.serviceCategories.list<ServiceCategory>()
      setCategories(result)
    } catch (error) {
      console.error('Failed to load categories:', error)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/browse?search=${encodeURIComponent(searchQuery)}`)
    }
  }

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden">
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center"
          style={{ 
            backgroundImage: "url('https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=2070&auto=format&fit=crop')",
            filter: 'brightness(0.4)'
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-background z-0" />
        
        <div className="relative z-10 max-w-6xl mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-5xl md:text-8xl mb-6 font-serif">
              <span className="text-purple-gradient block">Multi Skilled Services</span>
              <span className="text-white block tracking-tighter">By Professional Contractors</span>
            </h1>
            <p className="text-xl md:text-2xl text-white/80 mb-10 max-w-3xl mx-auto leading-relaxed">
              Mia App connects qualified service providers with customers who need a job done fast!
            </p>
            
            {/* Search Bar */}
            <form onSubmit={handleSearch} className="max-w-2xl mx-auto mb-12">
              <div className="flex flex-col sm:flex-row gap-2 p-2 bg-white/10 backdrop-blur-md rounded-xl border border-white/20">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-white/60" />
                  <Input
                    type="text"
                    placeholder="What service do you need?"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 h-14 text-lg bg-transparent border-none text-white placeholder:text-white/40 focus-visible:ring-0"
                  />
                </div>
                <Button type="submit" size="lg" className="h-14 px-8 btn-purple-gradient shadow-lg shadow-primary/20">
                  Search
                </Button>
              </div>
            </form>

            <div className="flex flex-wrap gap-4 justify-center">
              <Button asChild size="lg" variant="outline" className="h-14 px-8 border-white/20 text-white hover:bg-white/10 backdrop-blur-sm">
                <Link to="/browse">Browse Providers</Link>
              </Button>
              {isAuthenticated && userRole === 'customer' && (
                <Button asChild size="lg" className="h-14 px-8 btn-purple-gradient">
                  <Link to="/post-job">Post a Job</Link>
                </Button>
              )}
              {!isAuthenticated && (
                <Button asChild size="lg" className="h-14 px-8 btn-purple-gradient">
                  <Link to="/post-job">Post a Job</Link>
                </Button>
              )}
            </div>
          </motion.div>
        </div>

        {/* Floating Stats */}
        <div className="absolute bottom-10 left-0 w-full hidden md:block">
          <div className="max-w-6xl mx-auto px-4 flex justify-between text-white/60 text-sm tracking-widest uppercase">
            <div className="flex items-center gap-2">
              <div className="h-[1px] w-8 bg-purple-deep" />
              <span>500+ Verified Providers</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-[1px] w-8 bg-purple-deep" />
              <span>24/7 Premium Support</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-[1px] w-8 bg-purple-deep" />
              <span>Global Service Network</span>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Banner */}
      <section className="py-12 bg-secondary/50 border-y border-white/5">
        <div className="max-w-6xl mx-auto px-4 overflow-hidden">
          <p className="text-center text-sm text-white/40 mb-8 tracking-[0.2em] uppercase">Trusted by clients worldwide</p>
          <div className="flex justify-around items-center opacity-30 grayscale contrast-200">
            <div className="text-2xl font-bold tracking-tighter uppercase">MIA APP</div>
            <div className="text-2xl font-serif italic uppercase">Cleaning</div>
            <div className="text-2xl font-mono uppercase">Reliable</div>
            <div className="text-2xl font-bold uppercase">EXPERIENCE</div>
            <div className="text-2xl tracking-[0.3em] uppercase">LONDON</div>
          </div>
        </div>
      </section>

      <ProviderMap />

      {/* Categories Section */}
      <section className="relative py-32 px-4 bg-background overflow-hidden">
        <div 
          className="absolute inset-0 z-0 opacity-20 bg-cover bg-center pointer-events-none"
          style={{
            backgroundImage: "url('https://firebasestorage.googleapis.com/v0/b/blink-451505.firebasestorage.app/o/user-uploads%2FJKy3kba2sINcYc0Jxagj5Yrsjua2%2Fretailshopofficecleaning__631d2a2a.jpg?alt=media&token=9cceb136-81c6-4e90-8d20-b09e7a483d19')"
          }}
        />
        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="text-center mb-20">
            <Badge className="bg-purple-deep/10 text-primary border-primary/20 mb-4 px-4 py-1">Service Portfolio</Badge>
            <h2 className="text-4xl md:text-6xl font-serif text-foreground mb-6">Domestic Cleaning Services</h2>
            <p className="text-xl text-white/60 max-w-2xl mx-auto">CIS registered, members of the British Institute of Cleaning Science and the Institute of Directors.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {categories.map((category, idx) => {
              const Icon = iconMap[category.icon || 'Briefcase']
              return (
                <motion.div
                  key={category.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.1 }}
                >
                  <Card
                    className="h-full bg-white/[0.03] border-white/5 hover:border-primary/30 transition-all duration-500 cursor-pointer group hover:bg-white/[0.05]"
                    onClick={() => navigate(`/browse?category=${category.id}`)}
                  >
                    <CardHeader className="p-8 pb-0">
                      <div className="h-16 w-16 rounded-2xl bg-purple-deep/10 flex items-center justify-center mb-8 transition-transform duration-500 group-hover:scale-110 group-hover:bg-purple-deep/20 border border-primary/10">
                        <Icon className="h-8 w-8 text-primary" />
                      </div>
                      <CardTitle className="text-2xl mb-4 font-serif group-hover:text-primary transition-colors">{category.name}</CardTitle>
                      <CardDescription className="text-base text-white/50 leading-relaxed line-clamp-3">
                        {category.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-8 pt-6">
                      <div className="flex items-center text-primary text-sm font-bold tracking-widest uppercase gap-2 group-hover:gap-4 transition-all">
                        Explore <ArrowRight className="h-4 w-4" />
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-32 px-4 relative overflow-hidden" style={{ backgroundColor: '#0a0a0a' }}>
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-deep/5 rounded-full blur-[120px] -mr-64 -mt-64" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-purple-deep/5 rounded-full blur-[120px] -ml-64 -mb-64" />
        
        <div className="max-w-6xl mx-auto relative z-10">
          <div className="text-center mb-20">
            <h2 className="text-4xl md:text-5xl font-serif mb-4">How It Works</h2>
            <div className="h-1 w-20 bg-purple-deep mx-auto mb-6" />
            <p className="text-xl text-white/60">Seamless luxury service at your fingertips</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {[
              {
                step: '01',
                title: 'Browse & Request',
                desc: 'Find the perfect specialist or post a general job request with your specific needs.',
                icon: Search
              },
              {
                step: '02',
                title: 'Receive Quotes',
                desc: 'Get personalized, competitive quotes from our hand-picked network of elite providers.',
                icon: Sparkles
              },
              {
                step: '03',
                title: 'Secure & Done',
                desc: 'Approve the best quote, pay securely, and enjoy world-class service delivered.',
                icon: ShieldCheck
              }
            ].map((item, idx) => (
              <motion.div 
                key={idx}
                whileHover={{ y: -10 }}
                className="relative p-8 rounded-2xl bg-white/[0.02] border border-white/5 backdrop-blur-sm"
              >
                <div className="text-6xl font-serif text-primary/10 absolute top-4 right-8 font-bold">
                  {item.step}
                </div>
                <div className="h-14 w-14 rounded-xl bg-purple-deep/10 flex items-center justify-center mb-6 border border-primary/20">
                  <item.icon className="h-7 w-7 text-primary" />
                </div>
                <h3 className="text-2xl font-semibold mb-4">{item.title}</h3>
                <p className="text-white/60 leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="py-32 px-4 bg-background">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div className="relative">
              <div className="aspect-[4/5] rounded-2xl overflow-hidden shadow-2xl">
                <img 
                  src="https://firebasestorage.googleapis.com/v0/b/blink-451505.firebasestorage.app/o/user-uploads%2FJKy3kba2sINcYc0Jxagj5Yrsjua2%2Fvacuuminghomedomesticcleanerslondon__d2434c8f.jpg?alt=media&token=54134d03-ee47-4714-82ba-75b102332fef" 
                  alt="Premium Service" 
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="absolute -bottom-8 -right-8 p-8 bg-purple-deep rounded-2xl shadow-2xl hidden md:block">
                <div className="flex items-center gap-4">
                  <div className="text-4xl font-serif font-bold text-black">100%</div>
                  <div className="text-xs text-black/60 uppercase tracking-widest font-bold">
                    Satisfaction<br />Guaranteed
                  </div>
                </div>
              </div>
            </div>
            
            <div className="space-y-8">
              <div>
                <Badge className="bg-purple-deep/10 text-primary border-primary/20 mb-4 px-4 py-1">Premium Excellence</Badge>
                <h2 className="text-4xl md:text-5xl font-serif mb-6 leading-tight">
                  Why Discerning Clients Choose Mia App
                </h2>
                <p className="text-lg text-white/60">
                  We bridge the gap between high-net-worth requirements and elite service professionals, ensuring privacy, safety, and uncompromising quality.
                </p>
              </div>

              <div className="space-y-6">
                {[
                  { title: 'Vetted Professionals', desc: 'Every provider undergoes rigorous background checks and quality audits.' },
                  { title: 'Secure Transactions', desc: 'Payments are held securely and only released upon your satisfaction.' },
                  { title: 'Bespoke Matching', desc: 'Our platform learns your preferences to provide better recommendations.' }
                ].map((item, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="mt-1">
                      <CheckCircle2 className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h4 className="text-xl font-semibold mb-1">{item.title}</h4>
                      <p className="text-white/60">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <Button asChild size="lg" className="btn-purple-gradient px-10 h-14">
                <Link to="/register">Join the Elite Network</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section 
        className="py-40 px-4 relative overflow-hidden"
        style={{ 
          backgroundImage: "url('https://firebasestorage.googleapis.com/v0/b/blink-451505.firebasestorage.app/o/user-uploads%2FJKy3kba2sINcYc0Jxagj5Yrsjua2%2Fendoftenancymovingoutcleaningboxesdreamstime_xl_178083322__e1bef247.jpg?alt=media&token=ccb38ffa-bfb5-46de-8471-9e02f4da5c77')",
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      >
        <div className="absolute inset-0 bg-black/60 z-0" />
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
          >
            <h2 className="text-5xl md:text-7xl font-serif text-white mb-8">
              Find Service Providers Fast
            </h2>
            <p className="text-xl md:text-2xl text-white/80 mb-12 max-w-2xl mx-auto">
              Join the world's most exclusive marketplace for premium on-demand services.
            </p>
            <div className="flex gap-6 justify-center flex-wrap">
              <Button asChild size="lg" className="btn-purple-gradient text-lg px-10 h-16 shadow-2xl shadow-primary/20">
                <Link to="/post-job">Request Service</Link>
              </Button>
              {!isAuthenticated && (
                <Button asChild size="lg" variant="outline" className="text-lg px-10 h-16 border-white/20 text-white hover:bg-white/10 backdrop-blur-md">
                  <Link to="/register">Create Account</Link>
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  )
}
