import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { MapPin, Star, Phone, ShieldCheck, Clock, DollarSign } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { blink, ServiceProvider, Service, ServiceCategory } from '@/lib/blink'
import { notifications } from '@/lib/notifications'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

export function ProviderProfilePage() {
  const { providerId } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated, userRole } = useAuth()
  const [provider, setProvider] = useState<ServiceProvider | null>(null)
  const [services, setServices] = useState<(Service & { category?: ServiceCategory })[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showRequestDialog, setShowRequestDialog] = useState(false)
  const [requestTitle, setRequestTitle] = useState('')
  const [requestDescription, setRequestDescription] = useState('')
  const [requestBudget, setRequestBudget] = useState('')
  const [requestDate, setRequestDate] = useState('')
  const [requestLocation, setRequestLocation] = useState('')

  useEffect(() => {
    if (providerId) {
      loadProviderData()
    }
  }, [providerId])

  const openRequestDialog = (service?: Service) => {
    if (service) {
      setRequestTitle(service.title)
      // Optional: could pre-fill budget/description if needed, but title is the main requirement
    } else {
      setRequestTitle('')
    }
    setShowRequestDialog(true)
  }

  const loadProviderData = async () => {
    if (!providerId) return
    
    setIsLoading(true)
    try {
      const providerData = await blink.db.serviceProviders.get<ServiceProvider>(providerId)
      if (!providerData) {
        toast.error('Provider not found')
        navigate('/browse')
        return
      }
      setProvider(providerData)

      // Try to fetch user data to get avatar if provider image is missing
      if (!providerData.profileImage && providerData.userId) {
        try {
          const userData = await blink.db.users.get<any>(providerData.userId)
          const userAvatar = userData?.avatarUrl || userData?.avatar_url
          if (userAvatar) {
            setProvider(prev => prev ? { ...prev, profileImage: userAvatar } : null)
          }
        } catch (err) {
          console.warn('Failed to fetch user avatar fallback:', err)
        }
      }

      const servicesData = await blink.db.services.list<Service>({
        where: { providerId, isActive: "1" }
      })

      // Load category info for each service
      const servicesWithCategory = await Promise.all(
        servicesData.map(async (service) => {
          const category = await blink.db.serviceCategories.get<ServiceCategory>(service.categoryId)
          return { ...service, category }
        })
      )

      setServices(servicesWithCategory)
    } catch (error) {
      console.error('Failed to load provider:', error)
      toast.error('Failed to load provider details')
    } finally {
      setIsLoading(false)
    }
  }

  const handleRequestService = async () => {
    if (!isAuthenticated) {
      toast.error('Please sign in to request services')
      navigate('/login')
      return
    }

    if (userRole !== 'customer') {
      toast.error('Only customers can request services')
      return
    }

    try {
      setIsSubmitting(true)
      const user = await blink.auth.me()
      if (!user) {
        setIsSubmitting(false)
        return
      }

      // Use first service's category or default
      const categoryId = services[0]?.categoryId || 'cat_bodyguards'

      await blink.db.bookingRequests.create({
        id: `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: user.id,
        providerId: providerId ?? null,
        categoryId,
        title: requestTitle,
        description: requestDescription,
        location: requestLocation,
        preferredDate: requestDate,
        budget: requestBudget ? parseFloat(requestBudget) : null,
        status: 'open'
      })

      // Notify provider
      if (provider && provider.userId) {
        try {
          const providerUser = await blink.db.users.get<any>(provider.userId)
          if (providerUser?.email) {
            await notifications.sendNewRequestEmail(
              providerUser.email, 
              requestTitle, 
              user.displayName || 'A Customer'
            )
          }
        } catch (err) {
          console.error('Failed to notify provider:', err)
        }
      }

      toast.success('Service request sent! Provider will send you a quote.')
      setShowRequestDialog(false)
      setRequestTitle('') // Reset only after successful submission
      setRequestDescription('')
      setRequestBudget('')
      setRequestDate('')
      setRequestLocation('')
      navigate('/customer/dashboard')
    } catch (error) {
      console.error('Failed to create request:', error)
      toast.error('Failed to send request')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-muted-foreground">Loading provider details...</p>
        </div>
      </div>
    )
  }

  if (!provider) {
    return null
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-purple-deep py-12 px-4">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row gap-6 items-start">
            <Avatar className="h-24 w-24 border-4 border-background shadow-sm">
              <AvatarImage src={provider.profileImage} alt={provider.businessName} className="object-cover" />
              <AvatarFallback className="text-4xl font-bold text-primary bg-background">
                {provider.businessName.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-start gap-2 mb-2">
                <h1 className="text-3xl font-bold text-primary-foreground">{provider.businessName}</h1>
                {Number(provider.isVerified) > 0 && (
                  <Badge className="bg-accent/20 text-accent border-accent">
                    <ShieldCheck className="h-3 w-3 mr-1" />
                    Verified
                  </Badge>
                )}
              </div>
              {provider.location && (
                <p className="text-primary-foreground/90 flex items-center gap-1 mb-2">
                  <MapPin className="h-4 w-4" />
                  {provider.location}
                </p>
              )}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1">
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                  <span className="text-primary-foreground font-medium">
                    {provider.rating.toFixed(1)}
                  </span>
                  <span className="text-primary-foreground/80">
                    ({provider.totalReviews} reviews)
                  </span>
                </div>
                {provider.phone && (
                  <div className="flex items-center gap-1 text-primary-foreground/80">
                    <Phone className="h-4 w-4" />
                    {provider.phone}
                  </div>
                )}
              </div>
            </div>
            <Dialog open={showRequestDialog} onOpenChange={setShowRequestDialog}>
              <DialogTrigger asChild>
                <Button size="lg" className="bg-accent hover:bg-accent/90" onClick={() => openRequestDialog()}>
                  Request Service
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Request Service</DialogTitle>
                  <DialogDescription>
                    Describe your needs and the provider will send you a quote
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Service Title</Label>
                    <Input
                      id="title"
                      placeholder="e.g., Personal Protection for Event"
                      value={requestTitle}
                      onChange={(e) => setRequestTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      placeholder="Describe your requirements..."
                      value={requestDescription}
                      onChange={(e) => setRequestDescription(e.target.value)}
                      rows={3}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="budget">Budget</Label>
                      <Input
                        id="budget"
                        type="number"
                        placeholder="500"
                        value={requestBudget}
                        onChange={(e) => setRequestBudget(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="date">Preferred Date</Label>
                      <Input
                        id="date"
                        type="date"
                        value={requestDate}
                        onChange={(e) => setRequestDate(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      placeholder="Event location or address"
                      value={requestLocation}
                      onChange={(e) => setRequestLocation(e.target.value)}
                    />
                  </div>
                  <Button onClick={handleRequestService} className="w-full" loading={isSubmitting}>
                    Send Request
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-8">
        {/* About */}
        <Card>
          <CardHeader>
            <CardTitle>About</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground whitespace-pre-line mb-6">
              {provider.description || 'Professional service provider'}
            </p>

            {provider.keywords && (
              <div className="flex flex-wrap gap-2 pt-2">
                {provider.keywords.split(',').map((kw, i) => (
                  <Badge key={i} variant="outline" className="bg-primary/5 text-primary border-primary/20">
                    {kw.trim()}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Services */}
        <Card>
          <CardHeader>
            <CardTitle>Services Offered</CardTitle>
            <CardDescription>Available services from this provider</CardDescription>
          </CardHeader>
          <CardContent>
            {services.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No services listed yet
              </p>
            ) : (
              <div className="space-y-4">
                {services.map((service) => (
                  <div key={service.id} className="flex flex-col sm:flex-row sm:items-start gap-4 p-4 rounded-lg border">
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="font-semibold text-lg">{service.title}</h3>
                          {service.category && (
                            <Badge variant="secondary" className="mt-1">
                              {service.category.name}
                            </Badge>
                          )}
                        </div>
                        {service.basePrice && (
                          <div className="text-right">
                            <div className="text-2xl font-bold text-primary">
                              £{service.basePrice}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {service.priceType}
                            </div>
                          </div>
                        )}
                      </div>
                      {service.description && (
                        <p className="text-sm text-muted-foreground mb-2">
                          {service.description}
                        </p>
                      )}
                      {service.durationMinutes && (
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          {Math.floor(service.durationMinutes / 60)}h {service.durationMinutes % 60}m
                        </div>
                      )}
                    </div>
                    <div className="flex sm:flex-col justify-center sm:border-l sm:pl-4 gap-2">
                       <Button 
                         variant="default" 
                         size="sm"
                         onClick={() => openRequestDialog(service)}
                       >
                         Request this Service
                       </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}