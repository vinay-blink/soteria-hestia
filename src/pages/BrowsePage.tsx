import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Search, MapPin, Star, Shield as ShieldCheck, Send } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { blink, ServiceCategory, ServiceProvider } from '@/lib/blink'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { LoadingDots } from '@/components/ui/loading-dots'
import { useAuth } from '@/contexts/AuthContext'
import { Link } from 'react-router-dom'

interface ProviderWithServices extends ServiceProvider {
  serviceCount?: number
  categoryName?: string
  userAvatar?: string
}

export function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { isAuthenticated, userRole } = useAuth()
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [providers, setProviders] = useState<ProviderWithServices[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '')
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all')

  useEffect(() => {
    loadData()
  }, [selectedCategory])

  const loadData = async () => {
    setIsLoading(true)
    try {
      const [categoriesData, providersData] = await Promise.all([
        blink.db.serviceCategories.list<ServiceCategory>(),
        blink.db.serviceProviders.list<ServiceProvider>({
          where: { isActive: "1" }
        })
      ])
      
      setCategories(categoriesData)
      
      // Filter providers by category if selected
      let filteredProviders: ProviderWithServices[] = providersData
      
      if (selectedCategory !== 'all') {
        // Get services for this category
        const services = await blink.db.services.list({
          where: { categoryId: selectedCategory, isActive: "1" }
        })
        
        const providerIds = new Set(services.map((s: any) => s.providerId))
        filteredProviders = providersData.filter(p => providerIds.has(p.id))
      }

      // Fetch user avatars for providers missing profile images
      const providersMissingImage = filteredProviders.filter(p => !p.profileImage && p.userId)
      if (providersMissingImage.length > 0) {
        // We can't easily do IN query, so we'll try to fetch individual users in parallel
        // Limit to first 20 to avoid overwhelming DB if many missing
        const usersToFetch = providersMissingImage.slice(0, 20)
        
        const userAvatars = await Promise.all(
          usersToFetch.map(async (p) => {
            try {
              const u = await blink.db.users.get<any>(p.userId)
              return { userId: p.userId, avatar: u?.avatarUrl || u?.avatar_url }
            } catch {
              return null
            }
          })
        )

        const avatarMap = new Map(
          userAvatars.filter(u => u && u.avatar).map(u => [u!.userId, u!.avatar])
        )

        filteredProviders = filteredProviders.map(p => ({
          ...p,
          userAvatar: !p.profileImage && p.userId ? avatarMap.get(p.userId) : undefined
        }))
      }
      
      setProviders(filteredProviders)
    } catch (error) {
      console.error('Failed to load data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    // Update URL params
    if (searchQuery) {
      setSearchParams({ search: searchQuery, category: selectedCategory })
      // Simulate search loading for better UX
      setIsLoading(true)
      setTimeout(() => setIsLoading(false), 500)
    }
  }

  const handleCategoryChange = (value: string) => {
    setSelectedCategory(value)
    setSearchParams({ category: value, ...(searchQuery && { search: searchQuery }) })
  }

  const filteredProviders = providers.filter(provider => {
    if (!searchQuery) return true
    const query = searchQuery.toLowerCase()
    return (
      provider.businessName.toLowerCase().includes(query) ||
      provider.description?.toLowerCase().includes(query) ||
      provider.location?.toLowerCase().includes(query) ||
      provider.keywords?.toLowerCase().includes(query)
    )
  })

  return (
    <div className="min-h-screen bg-background">
      {/* Search Header */}
      <div className="bg-purple-deep py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-4xl font-bold text-white mb-6">Find Service Providers</h1>
          
          <div className="flex flex-col md:flex-row gap-4">
            <form onSubmit={handleSearch} className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search services, providers, location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-background"
                />
              </div>
              <Button type="submit">
                Search
              </Button>
            </form>
            
            <Select value={selectedCategory} onValueChange={handleCategoryChange}>
              <SelectTrigger className="w-full md:w-64 bg-background">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="mb-6">
          <h2 className="text-2xl font-semibold text-foreground flex items-center gap-3">
            {isLoading ? (
              <div className="flex items-center gap-2">
                <span>Searching</span>
                <LoadingDots dotClassName="bg-primary" />
              </div>
            ) : (
              <>
                {filteredProviders.length} {filteredProviders.length === 1 ? 'Provider' : 'Providers'} Found
              </>
            )}
          </h2>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-12 w-12 bg-muted rounded-full mb-4" />
                  <div className="h-6 bg-muted rounded w-3/4 mb-2" />
                  <div className="h-4 bg-muted rounded w-1/2" />
                </CardHeader>
                <CardContent>
                  <div className="h-20 bg-muted rounded" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredProviders.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <p className="text-muted-foreground text-lg">No providers found matching your criteria</p>
              <Button onClick={() => { setSelectedCategory('all'); setSearchQuery(''); }} className="mt-4" variant="outline">
                Clear Filters
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProviders.map((provider) => (
              <Card 
                key={provider.id}
                className="hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => navigate(`/provider/${provider.id}`)}
              >
                <CardHeader>
                  <div className="flex items-start justify-between mb-2">
                    <Avatar className="h-12 w-12">
                      <AvatarImage 
                        src={provider.profileImage || provider.userAvatar} 
                        alt={provider.businessName} 
                        className="object-cover" 
                      />
                      <AvatarFallback className="bg-primary/10 text-primary font-bold text-xl">
                        {provider.businessName.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    {Number(provider.isVerified) > 0 && (
                      <Badge variant="secondary" className="bg-accent/20 text-accent">
                        <ShieldCheck className="h-3 w-3 mr-1" />
                        Verified
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="text-xl">{provider.businessName}</CardTitle>
                  {provider.location && (
                    <CardDescription className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {provider.location}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {provider.description || 'Professional service provider'}
                  </p>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      <span className="text-sm font-medium">
                        {provider.rating.toFixed(1)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        ({provider.totalReviews})
                      </span>
                    </div>
                    <Button size="sm" variant="outline">
                      View Profile
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Post Job CTA */}
        <Card className="mt-12 bg-secondary border-primary/20 overflow-hidden relative">
          <div 
            className="absolute right-0 top-0 h-full w-1/2 bg-[url('/dreamstime_l_307615648.jpg')] bg-cover bg-center opacity-60 hidden md:block"
            style={{ maskImage: 'linear-gradient(to right, transparent, black)' }}
          />
          <CardContent className="py-12 relative z-10">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold mb-2">Can't find the perfect provider?</h2>
              <p className="text-muted-foreground mb-6">
                Post your job requirements and let qualified professionals send you custom quotes. 
                It's fast, free, and puts you in control.
              </p>
              <Button asChild className="btn-purple-gradient">
                <Link to="/post-job">
                  <Send className="h-4 w-4 mr-2" />
                  Post a Job Now
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
