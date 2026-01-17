import { Button } from '@/components/ui/button'
import { Link } from 'react-router-dom'
import { Download, UserPlus, Search, FileText, CreditCard, Star } from 'lucide-react'

export function HowItWorksPage() {
  const steps = [
    {
      id: 1,
      title: "Download the Mia App or Sign Up online",
      description: "Get started by downloading our mobile app or visiting our website to begin your journey with premium on-demand services.",
      icon: <Download className="h-6 w-6 text-primary" />,
    },
    {
      id: 2,
      title: "Create an Account & Set Preferences",
      description: "Sign up in seconds and customize your profile preferences to ensure every service is tailored to your specific needs.",
      icon: <UserPlus className="h-6 w-6 text-primary" />,
    },
    {
      id: 3,
      title: "Request a Service via the App",
      description: "Browse through our curated list of luxury offerings—from personal protection to concierge services—and submit your request.",
      icon: <Search className="h-6 w-6 text-primary" />,
    },
    {
      id: 4,
      title: "Receive a Personalized Quote",
      description: "Our vetted service providers will review your request and send you a custom quote tailored to your requirements.",
      icon: <FileText className="h-6 w-6 text-primary" />,
    },
    {
      id: 5,
      title: "Accept the Quote and Make Payment",
      description: "Review the quote details, accept the one that fits best, and securely complete your payment through our platform.",
      icon: <CreditCard className="h-6 w-6 text-primary" />,
    },
    {
      id: 6,
      title: "Enjoy Seamless, VIP Service",
      description: "Sit back and relax while our professionals deliver the exceptional, high-quality service you deserve at your convenience.",
      icon: <Star className="h-6 w-6 text-primary" />,
    },
  ]

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Hero Section */}
      <section className="relative bg-muted/30 py-20 md:py-32 overflow-hidden">
        <div 
          className="absolute inset-0 z-0"
          style={{
            backgroundImage: "url('/chauffeur-service-dreamstime_xl_329393908.jpg')",
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: 0.3,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none z-0" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6">
            How It Works
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
            Your gateway to premium, on-demand services in just a few simple steps. 
            Experience safety, luxury, and convenience like never before.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild>
              <Link to="/register">Get Started</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/browse">Browse Services</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Steps Section */}
      <section className="py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="space-y-12 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-muted-foreground/20 before:to-transparent">
            {steps.map((step, index) => (
              <div key={step.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                
                {/* Icon Marker */}
                <div className="flex items-center justify-center w-10 h-10 rounded-full border-2 border-background bg-muted shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                  {step.icon}
                </div>
                
                {/* Content Card */}
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-card p-6 rounded-xl border shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center gap-4 mb-2">
                    <span className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-sm">
                      {step.id}
                    </span>
                    <h3 className="font-bold text-xl">{step.title}</h3>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-primary/5">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-6">Ready to Experience Excellence?</h2>
          <p className="text-lg text-muted-foreground mb-8">
            Join thousands of satisfied clients who trust Mia App for their security and lifestyle needs.
          </p>
          <Button size="lg" className="h-12 px-8 text-lg" asChild>
            <Link to="/register">Create Your Account</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
