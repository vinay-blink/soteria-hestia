import { 
  Building2, 
  Car, 
  Sparkles, 
  Scissors, 
  Hammer, 
  HeartHandshake, 
  ShieldCheck 
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const services = [
  {
    title: 'Premium Rentals',
    description: 'From luxurious vacation homes to exclusive event spaces, we offer a curated selection of rentals that cater to your unique preferences and requirements.',
    icon: Building2,
  },
  {
    title: 'Executive Chauffeur Services',
    description: 'Travel in style and comfort with our professional chauffeur services. Our experienced drivers ensure a smooth and punctual journey, making every ride a pleasure.',
    icon: Car,
  },
  {
    title: 'Expert Cleaning Services',
    description: 'Experience immaculate cleanliness with our professional cleaning teams. We handle everything from regular maintenance to deep cleaning, ensuring your space always feels fresh and inviting.',
    icon: Sparkles,
  },
  {
    title: 'Hair and Beauty Services',
    description: 'Indulge in personalised hair and beauty treatments delivered by top industry professionals. From haircuts to spa services, we bring luxury right to your doorstep.',
    icon: Scissors,
  },
  {
    title: 'Artisan Management',
    description: 'Elevate your events or projects with our skilled artisans. We manage the finest talents to bring your vision to life.',
    icon: Hammer,
  },
  {
    title: 'Special Needs Care for Children',
    description: 'Our compassionate and highly trained caregivers provide exceptional support for children with special needs. We focus on creating a safe and nurturing environment tailored to each child\'s individual needs.',
    icon: HeartHandshake,
  },
  {
    title: 'Close Protection Services',
    description: 'Our executive protection service offers personal security for individuals who may be exposed to elevated risks due to their occupation, status, or public visibility.',
    icon: ShieldCheck,
  },
]

export function ServicesPage() {
  return (
    <div className="container py-12 px-4 md:px-6 max-w-7xl mx-auto">
      <div className="text-center mb-12 space-y-4">
        <h1 className="text-4xl font-bold tracking-tight text-foreground">Our Services</h1>
        <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
          Discover our comprehensive range of premium services designed to cater to your every need with excellence and professionalism.
        </p>
      </div>
      
      <div className="mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {services.map((service, index) => {
          const Icon = service.icon
          return (
            <Card key={index} className="border-border/40 bg-card/50 backdrop-blur-sm hover:bg-card/80 transition-colors">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <Icon className="w-6 h-6 text-primary" />
                </div>
                <CardTitle className="text-xl text-primary">{service.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-base text-muted-foreground leading-relaxed">
                  {service.description}
                </CardDescription>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
