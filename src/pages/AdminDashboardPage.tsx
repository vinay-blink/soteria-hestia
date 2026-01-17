import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Shield, RefreshCw, Users, Settings, Database, ExternalLink } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'

export function AdminDashboardPage() {
  const { user, userRole, isLoading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading && userRole !== 'admin') {
      navigate('/admin/login')
    }
  }, [userRole, isLoading, navigate])

  if (isLoading || userRole !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <RefreshCw className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  const adminTools = [
    {
      title: 'WHMCS Sync',
      description: 'Sync clients, services, and invoices with WHMCS platform.',
      icon: RefreshCw,
      link: '/admin/sync',
      color: 'bg-blue-500/10 text-blue-500',
    },
    {
      title: 'User Management',
      description: 'Manage customers and service providers profiles and status.',
      icon: Users,
      link: '#',
      color: 'bg-green-500/10 text-green-500',
    },
    {
      title: 'Database Tools',
      description: 'Raw database access and maintenance tools.',
      icon: Database,
      link: '#',
      color: 'bg-purple-500/10 text-purple-500',
    },
    {
      title: 'App Settings',
      description: 'Configure global application parameters and integrations.',
      icon: Settings,
      link: '#',
      color: 'bg-primary/10 text-primary',
    },
  ]

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Admin Portal</h1>
            <p className="text-muted-foreground mt-2">
              Welcome back, {user?.displayName || 'Administrator'}. Access your management tools below.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono bg-muted p-2 rounded border border-border">
            <Shield className="h-4 w-4 text-accent" />
            <span className="text-accent uppercase font-bold">Admin Privileges Active</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {adminTools.map((tool) => (
            <Card key={tool.title} className="hover:shadow-lg transition-shadow border-border/50">
              <CardHeader>
                <div className={`h-12 w-12 rounded-lg flex items-center justify-center mb-4 ${tool.color}`}>
                  <tool.icon className="h-6 w-6" />
                </div>
                <CardTitle>{tool.title}</CardTitle>
                <CardDescription>{tool.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild variant="outline" className="w-full group">
                  <Link to={tool.link}>
                    Access Tool
                    <ExternalLink className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="border-accent/20 bg-accent/5">
          <CardHeader>
            <CardTitle className="text-lg">System Health</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-background rounded-lg border border-border">
                <p className="text-sm text-muted-foreground">Database Connectivity</p>
                <p className="text-xl font-bold text-green-500">Connected</p>
              </div>
              <div className="p-4 bg-background rounded-lg border border-border">
                <p className="text-sm text-muted-foreground">Sync Engine</p>
                <p className="text-xl font-bold text-green-500">Idle</p>
              </div>
              <div className="p-4 bg-background rounded-lg border border-border">
                <p className="text-sm text-muted-foreground">WHMCS API Status</p>
                <p className="text-xl font-bold text-green-500">Operational</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
