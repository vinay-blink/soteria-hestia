import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useAuth } from '@/contexts/AuthContext'
import { blink } from '@/lib/blink'
import { geocodePostcode } from '@/lib/maps'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { toast } from 'sonner'
import { Loader2, Camera } from 'lucide-react'
import { ImageCropper } from '@/components/ImageCropper'

const profileSchema = z.object({
  displayName: z.string().optional(),
  yourName: z.string().min(2, 'Your Name must be at least 2 characters'),
  email: z.string().email(), 
  phone: z.string().optional(),
  address: z.string().optional(),
  postCode: z.string().optional(),
  age: z.string().optional(),
  dateOfBirth: z.string().optional(),
  username: z.string().optional(),
  nickname: z.string().optional(),
  gender: z.enum(['male', 'female', 'rather_not_say']).optional(),
  keywords: z.string().optional()
})

type ProfileFormValues = z.infer<typeof profileSchema>

export function ProfileSettingsPage() {
  const { user, isAuthenticated, isLoading: authLoading, updateProfile } = useAuth()
  const navigate = useNavigate()
  const [isUploading, setIsUploading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showCropper, setShowCropper] = useState(false)
  const [selectedImageSrc, setSelectedImageSrc] = useState<string>('')
  const [avatarUrl, setAvatarUrl] = useState<string>('')
  const [selectedImageExt, setSelectedImageExt] = useState<string>('jpg')
  const [isLoadingProfile, setIsLoadingProfile] = useState(true)
  const [isProvider, setIsProvider] = useState(false)
  const [providerId, setProviderId] = useState<string>('')
  const [bankDetails, setBankDetails] = useState({
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    sortCode: '',
    referenceNumber: ''
  })

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: '',
      yourName: '',
      email: '',
      phone: '',
      address: '',
      postCode: '',
      age: '',
      dateOfBirth: '',
      username: '',
      nickname: '',
      gender: 'rather_not_say',
      keywords: ''
    }
  })

  useEffect(() => {
    if (authLoading) return

    if (!isAuthenticated) {
      navigate('/login')
      return
    }
  }, [authLoading, isAuthenticated, navigate])

  // Sync avatarUrl with user context when it changes
  useEffect(() => {
    if (user?.avatarUrl) {
      setAvatarUrl(user.avatarUrl)
    }
  }, [user?.avatarUrl])

  // Calculate age from date of birth
  const dateOfBirth = form.watch('dateOfBirth')
  useEffect(() => {
    if (dateOfBirth) {
      const today = new Date()
      const birthDate = new Date(dateOfBirth)
      let age = today.getFullYear() - birthDate.getFullYear()
      const m = today.getMonth() - birthDate.getMonth()
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--
      }
      form.setValue('age', age.toString())
    }
  }, [dateOfBirth, form])

  // Fetch profile data directly from database on page load and when user changes
  useEffect(() => {
    const loadProfile = async () => {
      if (!user) {
        setIsLoadingProfile(false)
        return
      }

      setIsLoadingProfile(true)
      try {
        // First, get the current authenticated user to ensure we have the latest
        const currentUser = await blink.auth.me()
        if (!currentUser) {
          setIsLoadingProfile(false)
          return
        }

        // Fetch profile from database using user ID
        const dbUser = await blink.db.users.get<any>(currentUser.id)
        
        // Parse metadata if it's a string
        let metadata: Record<string, any> = {}
        if (dbUser?.metadata) {
          if (typeof dbUser.metadata === 'string') {
            try {
              metadata = JSON.parse(dbUser.metadata)
            } catch {
              metadata = {}
            }
          } else {
            metadata = dbUser.metadata
          }
        }

        // Set avatar URL - check both camelCase and snake_case, prioritize DB
        const avatarFromDb = dbUser?.avatarUrl || dbUser?.avatar_url || currentUser.avatarUrl || user.avatarUrl || ''
        setAvatarUrl(avatarFromDb)

        // Set form values from database, with fallback to user context
        const formData = {
          displayName: dbUser?.displayName || dbUser?.display_name || currentUser.displayName || user.displayName || '',
          yourName: metadata.yourName || user.metadata?.yourName || dbUser?.displayName || dbUser?.display_name || currentUser.displayName || user.displayName || '',
          email: currentUser.email || user.email || '',
          phone: dbUser?.phone || currentUser.phone || user.phone || '',
          address: metadata.address || user.metadata?.address || '',
          postCode: metadata.postCode || user.metadata?.postCode || '',
          age: metadata.age || user.metadata?.age || '',
          dateOfBirth: metadata.dateOfBirth || metadata.date_of_birth || user.metadata?.dateOfBirth || '',
          username: metadata.username || user.metadata?.username || '',
          nickname: metadata.nickname || user.metadata?.nickname || '',
          gender: (metadata.gender || user.metadata?.gender || 'rather_not_say') as 'male' | 'female' | 'rather_not_say'
        }
        
        form.reset(formData)

        // Check if user is a provider and load bank details
        try {
          const providerData = await blink.db.serviceProviders.list<any>({
            where: { userId: currentUser.id }
          })
          
          if (providerData.length > 0) {
            setIsProvider(true)
            setProviderId(providerData[0].id)
            setBankDetails({
              bankName: providerData[0].bankName || providerData[0].bank_name || '',
              accountHolderName: providerData[0].accountHolderName || providerData[0].account_holder_name || '',
              accountNumber: providerData[0].accountNumber || providerData[0].account_number || '',
              sortCode: providerData[0].sortCode || providerData[0].sort_code || '',
              referenceNumber: providerData[0].referenceNumber || providerData[0].reference_number || ''
            })
            
            // Set keywords from provider data
            form.setValue('keywords', providerData[0].keywords || '')
          }
          } catch (providerError) {
          console.error('Error loading provider data:', providerError)
        }
      } catch (error) {
        console.error('Error loading profile:', error)
        // Fallback to user context data
        if (user) {
          setAvatarUrl(user.avatarUrl || '')
          form.reset({
            displayName: user.displayName || '',
            yourName: user.metadata?.yourName || user.displayName || '',
            email: user.email || '',
            phone: user.phone || '',
            address: user.metadata?.address || '',
            postCode: user.metadata?.postCode || '',
            age: user.metadata?.age || '',
            dateOfBirth: user.metadata?.dateOfBirth || '',
            username: user.metadata?.username || '',
            nickname: user.metadata?.nickname || '',
            gender: (user.metadata?.gender || 'rather_not_say') as 'male' | 'female' | 'rather_not_say'
          })
        }
      } finally {
        setIsLoadingProfile(false)
      }
    }

    loadProfile()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]) // Re-run when user ID changes

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
    setSelectedImageExt(ext)

    // Allow re-selecting the same file
    e.target.value = ''

    const reader = new FileReader()
    reader.onload = (event) => {
      const src = event.target?.result as string
      setSelectedImageSrc(src)
      setShowCropper(true)
    }
    reader.readAsDataURL(file)
  }

  const handleCropComplete = async (croppedBlob: Blob) => {
    if (!user) return

    try {
      setIsUploading(true)
      
      // Get the current authenticated user ID
      const currentUser = await blink.auth.me()
      if (!currentUser) {
        toast.error('Please sign in to upload profile picture')
        return
      }
      
      const safeExt = (selectedImageExt || 'jpg').replace(/[^a-z0-9]/gi, '') || 'jpg'
      const mime = croppedBlob.type || (safeExt === 'png' ? 'image/png' : 'image/jpeg')
      const file = new File([croppedBlob], `avatar-${Date.now()}.${safeExt}`, { type: mime })

      const safeUserId = currentUser.id.replace(/[^a-zA-Z0-9_-]/g, '_')
      const baseName = `${safeUserId}-${Date.now()}`
      const primaryPath = `avatars/${baseName}.${safeExt}`
      const fallbackPath = `avatar_${baseName}.${safeExt}`

      let publicUrl: string
      try {
        ;({ publicUrl } = await blink.storage.upload(file, primaryPath))
      } catch (err) {
        console.warn('Primary avatar upload failed, retrying with fallback path...', err)
        ;({ publicUrl } = await blink.storage.upload(file, fallbackPath))
      }

      // Update profile with new avatar (saves to auth API and users table)
      await updateProfile({ avatarUrl: publicUrl })

      // Sync to service provider profile if user is a provider
      if (isProvider && providerId) {
        try {
          await blink.db.serviceProviders.update(providerId, {
            profileImage: publicUrl
          })
        } catch (syncErr) {
          console.error('Failed to sync avatar to provider profile:', syncErr)
        }
      }
      
      // Close cropper dialog
      setShowCropper(false)
      setSelectedImageSrc('')
      
      toast.success('Profile picture updated successfully')
    } catch (error) {
      console.error('Error uploading avatar:', error)
      const message = error instanceof Error ? error.message : 'Unknown error'
      toast.error(`Failed to upload profile picture: ${message}`)
    } finally {
      setIsUploading(false)
    }
  }

  const saveBankDetails = async () => {
    if (!isProvider || !providerId) return

    try {
      setIsSaving(true)
      
      await blink.db.serviceProviders.update(providerId, {
        bankName: bankDetails.bankName,
        accountHolderName: bankDetails.accountHolderName,
        accountNumber: bankDetails.accountNumber,
        sortCode: bankDetails.sortCode,
        referenceNumber: bankDetails.referenceNumber
      })
      
      toast.success('Bank details updated successfully')
    } catch (error) {
      console.error('Error updating bank details:', error)
      toast.error('Failed to update bank details')
    } finally {
      setIsSaving(false)
    }
  }

  const onSubmit = async (data: ProfileFormValues) => {
    if (!user) return
    
    try {
      setIsSaving(true)
      
      // Get the current authenticated user ID
      const currentUser = await blink.auth.me()
      if (!currentUser) {
        toast.error('Please sign in to save your profile')
        return
      }
      
      const { displayName, yourName, phone, email, username, nickname, address, postCode, age, dateOfBirth, gender, keywords } = data

      // Merge with existing metadata to preserve other fields
      const existingMetadata = user?.metadata || {}
      const newMetadata = {
        ...existingMetadata,
        yourName: yourName || existingMetadata.yourName || '',
        username: username || existingMetadata.username || '',
        nickname: nickname || existingMetadata.nickname || '',
        address: address || existingMetadata.address || '',
        postCode: postCode || existingMetadata.postCode || '',
        age: age || existingMetadata.age || '',
        dateOfBirth: dateOfBirth || existingMetadata.dateOfBirth || '',
        gender: gender || existingMetadata.gender || 'rather_not_say'
      }

      // Update via auth context (which handles both auth API and users table)
      await updateProfile({
        displayName: displayName || '',
        email: email,
        phone: phone || '',
        metadata: newMetadata
      })
      
      // Sync to service provider profile if user is a provider
      if (isProvider && providerId) {
        try {
          // Geocode postcode if provided
          let geoUpdate = {};
          if (postCode) {
            const coords = await geocodePostcode(postCode);
            if (coords) {
              geoUpdate = {
                latitude: coords.lat,
                longitude: coords.lng,
                location: postCode // Update location field on provider as well
              };
            }
          }

          await blink.db.serviceProviders.update(providerId, {
            businessName: displayName || '',
            keywords: keywords || '',
            ...geoUpdate
          })
        } catch (syncErr) {
          console.error('Failed to sync display name to provider profile:', syncErr)
        }
      }

      // Reload profile data to confirm save
      const updatedMe = await blink.auth.me()
      if (updatedMe) {
        form.reset({
          ...data,
          email: updatedMe.email || data.email
        })
      }
      
      toast.success('Profile updated successfully')
    } catch (error) {
      console.error('Error updating profile:', error)
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      toast.error(`Failed to update profile: ${errorMessage}`)
    } finally {
      setIsSaving(false)
    }
  }

  if (authLoading || isLoadingProfile) {
    return (
      <div className="container max-w-4xl py-10 flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!isAuthenticated) return null

  return (
    <div className="container max-w-4xl py-10">
      <h1 className="text-3xl font-bold mb-8">Profile Settings</h1>
      
      <div className="grid gap-8 md:grid-cols-[250px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Profile Picture</CardTitle>
            <CardDescription>Click to upload a new photo</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <div className="relative group cursor-pointer">
              {/* Square image with rounded corners */}
              <div className="w-40 h-40 rounded-xl overflow-hidden bg-muted flex items-center justify-center border-4 border-background shadow-xl">
                {avatarUrl ? (
                  <img 
                    src={avatarUrl} 
                    alt="Profile" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center">
                    <div className="text-4xl font-bold text-muted-foreground">
                      {user.displayName?.charAt(0) || '?'}
                    </div>
                  </div>
                )}
              </div>
              <label 
                htmlFor="avatar-upload" 
                className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity rounded-xl cursor-pointer"
              >
                {isUploading ? (
                  <Loader2 className="w-8 h-8 animate-spin" />
                ) : (
                  <Camera className="w-8 h-8" />
                )}
              </label>
              <input 
                id="avatar-upload" 
                type="file" 
                className="hidden" 
                accept="image/*"
                onChange={handleAvatarSelect}
                disabled={isUploading}
              />
            </div>
            <div className="text-center space-y-1">
              <p className="font-medium">{form.watch('displayName') || user.displayName || 'User'}</p>
              <p className="text-sm text-muted-foreground capitalize">{user.role}</p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>Update your personal details here.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="displayName">{isProvider ? 'Business Name' : 'Business Name (Optional)'}</Label>
                    <Input id="displayName" {...form.register('displayName')} placeholder={isProvider ? "Your business name" : "Optional for customers"} />
                    {form.formState.errors.displayName && (
                      <p className="text-sm text-destructive">{form.formState.errors.displayName.message}</p>
                    )}
                  </div>

                  {isProvider && (
                    <div className="space-y-2">
                      <Label htmlFor="keywords">Service Keywords</Label>
                      <Input 
                        id="keywords" 
                        {...form.register('keywords')} 
                        placeholder="e.g. Bodyguard, Security, Chauffeur (comma separated)" 
                      />
                      <p className="text-xs text-muted-foreground">These will appear on your map profile bubble.</p>
                    </div>
                  )}
                  
                  <div className="space-y-2">
                    <Label htmlFor="yourName">Your Name</Label>
                    <Input id="yourName" {...form.register('yourName')} placeholder="Enter your full name" />
                    {form.formState.errors.yourName && (
                      <p className="text-sm text-destructive">{form.formState.errors.yourName.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <Input id="username" {...form.register('username')} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="nickname">Nickname</Label>
                    <Input id="nickname" {...form.register('nickname')} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" {...form.register('email')} />
                    <p className="text-xs text-muted-foreground">Changing your email will update your login credentials.</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input id="phone" {...form.register('phone')} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="dateOfBirth">Date of Birth</Label>
                    <Input id="dateOfBirth" type="date" {...form.register('dateOfBirth')} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="age">Age</Label>
                    <Input id="age" type="number" {...form.register('age')} readOnly className="bg-muted" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="address">Address</Label>
                    <Input id="address" {...form.register('address')} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="postCode">Post Code</Label>
                    <Input id="postCode" {...form.register('postCode')} placeholder="e.g. SW1A 1AA" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Gender</Label>
                  <RadioGroup 
                    onValueChange={(val) => form.setValue('gender', val as any)} 
                    value={form.watch('gender')}
                    className="flex flex-col space-y-1"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="male" id="male" />
                      <Label htmlFor="male">Male</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="female" id="female" />
                      <Label htmlFor="female">Female</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="rather_not_say" id="other" />
                      <Label htmlFor="other">Rather not say</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="flex justify-end pt-4">
                  <Button type="submit" loading={isSaving} className="bg-primary hover:bg-primary/90">
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Bank Details Card for Providers */}
          {isProvider && (
            <Card>
              <CardHeader>
                <CardTitle>Bank Details</CardTitle>
                <CardDescription>
                  These details will appear on invoices for Payment on Delivery bookings
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="bankName">Bank Name</Label>
                      <Input
                        id="bankName"
                        placeholder="e.g., Chase Bank"
                        value={bankDetails.bankName}
                        onChange={(e) => setBankDetails({ ...bankDetails, bankName: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="accountHolderName">Account Holder Name</Label>
                      <Input
                        id="accountHolderName"
                        placeholder="e.g., John Doe"
                        value={bankDetails.accountHolderName}
                        onChange={(e) => setBankDetails({ ...bankDetails, accountHolderName: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="accountNumber">Account Number</Label>
                      <Input
                        id="accountNumber"
                        placeholder="e.g., 12345678"
                        value={bankDetails.accountNumber}
                        onChange={(e) => setBankDetails({ ...bankDetails, accountNumber: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="sortCode">Sort Code</Label>
                      <Input
                        id="sortCode"
                        placeholder="e.g., 12-34-56"
                        value={bankDetails.sortCode}
                        onChange={(e) => setBankDetails({ ...bankDetails, sortCode: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="referenceNumber">Default Reference Number</Label>
                      <Input
                        id="referenceNumber"
                        placeholder="e.g., INV-PREFIX or leave empty for auto-generate"
                        value={bankDetails.referenceNumber}
                        onChange={(e) => setBankDetails({ ...bankDetails, referenceNumber: e.target.value })}
                      />
                      <p className="text-xs text-muted-foreground">
                        This will be shown to customers for EFT payments. Leave empty to use booking ID.
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end pt-4">
                    <Button 
                      onClick={saveBankDetails} 
                      loading={isSaving}
                      className="bg-primary hover:bg-primary/90"
                    >
                      Save Bank Details
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Image Cropper Dialog */}
      <ImageCropper
        imageSrc={selectedImageSrc}
        isOpen={showCropper}
        onClose={() => setShowCropper(false)}
        onCropComplete={handleCropComplete}
      />
    </div>
  )
}