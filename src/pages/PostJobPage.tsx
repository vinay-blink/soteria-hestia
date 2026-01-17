import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Shield, Sparkles, Briefcase, Car, ChefHat, Dumbbell, MapPin, Calendar, DollarSign, Send, Building2, PartyPopper, Waves, Hammer, Home, ShoppingBag, Coffee } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { blink, ServiceCategory } from '@/lib/blink'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'
import { notifications } from '@/lib/notifications'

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

export function PostJobPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, isAuthenticated, userRole } = useAuth()
  
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  const [formData, setFormData] = useState({
    categoryId: searchParams.get('category') || '',
    title: '',
    description: '',
    location: '',
    preferredDate: '',
    budget: ''
  })

  useEffect(() => {
    if (!isAuthenticated) {
      toast.error('Please sign in to post a job')
      navigate('/login?redirect=/post-job')
      return
    }

    if (userRole !== 'customer') {
      toast.error('Only customers can post jobs')
      navigate('/')
      return
    }

    loadCategories()
  }, [isAuthenticated, userRole])

  const loadCategories = async () => {
    try {
      const result = await blink.db.serviceCategories.list<ServiceCategory>()
      setCategories(result)
    } catch (error) {
      console.error('Failed to load categories:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.categoryId || !formData.title || !formData.description) {
      toast.error('Please fill in all required fields')
      return
    }

    setIsSubmitting(true)
    try {
      const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      
      await blink.db.bookingRequests.create({
        id: requestId,
        userId: user!.id,
        providerId: null, // General job for all providers in this category
        categoryId: formData.categoryId,
        title: formData.title,
        description: formData.description,
        location: formData.location,
        preferredDate: formData.preferredDate,
        budget: formData.budget ? parseFloat(formData.budget) : null,
        status: 'open'
      })

      // Notify providers in this category
      try {
        const providersInCat = await blink.db.services.list<any>({
          where: { categoryId: formData.categoryId }
        })
        const providerIds = [...new Set(providersInCat.map(s => s.providerId))]
        
        if (providerIds.length > 0) {
          const providerUsers = await Promise.all(
            providerIds.map(async (pid) => {
              const p = await blink.db.serviceProviders.get<any>(pid)
              if (p?.userId) {
                return await blink.db.users.get<any>(p.userId)
              }
              return null
            })
          )
          
          const validEmails = providerUsers.filter(u => u?.email).map(u => u.email)
          
          for (const email of validEmails) {
            await notifications.sendNewRequestEmail(email, formData.title, user!.display_name || user!.name || 'A customer')
          }
        }
      } catch (notifyErr) {
        console.error('Failed to notify providers:', notifyErr)
      }
      
      toast.success('Job posted successfully! Providers will be notified and can send you quotes.')
      navigate('/customer/dashboard')
    } catch (error) {
      console.error('Failed to post job:', error)
      toast.error('Failed to post job. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-4">Post a New Job</h1>
          <p className="text-muted-foreground text-lg">
            Describe what you need and get quotes from professional providers
          </p>
        </div>

        <Card className="border-primary/20 shadow-xl overflow-hidden">
          <div className="h-2 bg-purple-deep" />
          <CardHeader>
            <CardTitle>Job Details</CardTitle>
            <CardDescription>Give us as much detail as possible to get accurate quotes</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="category">Service Category *</Label>
                  <Select 
                    value={formData.categoryId} 
                    onValueChange={(val) => setFormData(prev => ({ ...prev, categoryId: val }))}
                  >
                    <SelectTrigger id="category">
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          <div className="flex items-center gap-2">
                            {cat.name}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="title">Job Title *</Label>
                  <Input
                    id="title"
                    placeholder="e.g., Weekly Cleaning for 3 Bedroom Apartment"
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Detailed Description *</Label>
                <Textarea
                  id="description"
                  placeholder="Describe your requirements, special instructions, etc..."
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  rows={5}
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="location" className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" /> Location
                  </Label>
                  <Input
                    id="location"
                    placeholder="e.g., London, SW1"
                    value={formData.location}
                    onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="date" className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" /> Preferred Date
                  </Label>
                  <Input
                    id="date"
                    type="date"
                    value={formData.preferredDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, preferredDate: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="budget" className="flex items-center gap-1">
                    <DollarSign className="h-4 w-4" /> Budget (£)
                  </Label>
                  <Input
                    id="budget"
                    type="number"
                    placeholder="Optional"
                    value={formData.budget}
                    onChange={(e) => setFormData(prev => ({ ...prev, budget: e.target.value }))}
                  />
                </div>
              </div>

              <div className="pt-4">
                <Button 
                  type="submit" 
                  className="w-full h-12 text-lg btn-purple-gradient"
                  loading={isSubmitting}
                >
                  <Send className="h-5 w-5 mr-2" />
                  Post Job & Get Quotes
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-4">
                  By posting this job, you agree to our terms of service.
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
