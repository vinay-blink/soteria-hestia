import React, { useState, useEffect } from 'react';
import { blink } from '@/lib/blink';
import { whmcs, serializeWHMCSLineItems, serializeWHMCSPriceOverrides } from '@/lib/whmcs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2, CheckCircle2, AlertCircle, RefreshCw, Info, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

interface SyncStats {
  users: { total: number; synced: number; failed: number };
  quotes: { total: number; synced: number; failed: number };
  bookings: { total: number; synced: number; failed: number };
}

type ConnectionStatus = 'checking' | 'connected' | 'ip_blocked' | 'permission_error' | 'error';

export default function SyncPage() {
  const { userRole, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [isSyncing, setIsSyncing] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('checking');
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [stats, setStats] = useState<SyncStats>({
    users: { total: 0, synced: 0, failed: 0 },
    quotes: { total: 0, synced: 0, failed: 0 },
    bookings: { total: 0, synced: 0, failed: 0 },
  });

  const addLog = (message: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${message}`, ...prev].slice(0, 100));
  };

  useEffect(() => {
    if (!authLoading && userRole !== 'admin') {
      navigate('/admin/login');
    }
  }, [userRole, authLoading, navigate]);

  // Check WHMCS connection on mount
  useEffect(() => {
    const checkConnection = async () => {
      try {
        // Try a simple WHMCS API call to test connectivity
        const result = await whmcs.getSystemUrl();
        if (result.result === 'success') {
          setConnectionStatus('connected');
        } else if (result.message?.includes('Invalid IP')) {
          setConnectionStatus('ip_blocked');
        } else if (result.message?.includes('Invalid Permissions') || result.message?.includes('not allowed')) {
          setConnectionStatus('permission_error');
          setPermissionError(result.message);
        } else {
          setConnectionStatus('error');
        }
      } catch (error: any) {
        if (error.message?.includes('Invalid IP')) {
          setConnectionStatus('ip_blocked');
        } else if (error.message?.includes('Invalid Permissions') || error.message?.includes('not allowed')) {
          setConnectionStatus('permission_error');
          setPermissionError(error.message);
        } else {
          setConnectionStatus('error');
        }
      }
    };
    checkConnection();
  }, []);

  const handleSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setLogs([]);
    setStats({
      users: { total: 0, synced: 0, failed: 0 },
      quotes: { total: 0, synced: 0, failed: 0 },
      bookings: { total: 0, synced: 0, failed: 0 },
    });

    // Track IP block and permission errors locally
    let ipBlockDetected = false;
    let permissionErrorDetected = false;
    let detectedPermissionError = '';

    try {
      addLog('Starting synchronization process...');

      // 1. Sync Users
      addLog('Fetching users...');
      const users = await blink.db.users.list();
      setStats(prev => ({ ...prev, users: { ...prev.users, total: users.length } }));

      for (const user of users) {
        try {
          let whmcsClientId = user.whmcsClientId;

          if (!whmcsClientId) {
            addLog(`Syncing WHMCS client for ${user.email}...`);

            const names = (user.displayName || 'User').split(' ');
            const firstName = names[0] || 'User';
            const lastName = names.slice(1).join(' ') || 'Client';

            // Use the robust getOrCreateClient method that handles duplicates gracefully
            const result = await whmcs.getOrCreateClient({
              firstname: firstName,
              lastname: lastName,
              email: user.email,
              phonenumber: user.phone || '',
            });

            if (result.result === 'success' && result.clientid) {
              whmcsClientId = result.clientid;
              await blink.db.users.update(user.id, { whmcsClientId });
              addLog(`✓ ${result.isNew ? 'Created' : 'Linked'} client ${whmcsClientId} for ${user.email}`);
              setStats(prev => ({ ...prev, users: { ...prev.users, synced: prev.users.synced + 1 } }));
            } else {
              throw new Error(result.message || 'Failed to create/link client');
            }
          } else {
            addLog(`✓ Skipping ${user.email} (already has WHMCS ID: ${whmcsClientId})`);
            setStats(prev => ({ ...prev, users: { ...prev.users, synced: prev.users.synced + 1 } }));
          }
        } catch (error: any) {
          const errorMsg = error.message || 'Unknown error';
          if (errorMsg.includes('Invalid IP')) {
            ipBlockDetected = true;
            addLog(`❌ Error syncing user ${user.email}: ${errorMsg}`);
            addLog(`⚠️ WHMCS is blocking this IP. Add 34.94.136.133 to your WHMCS API IP whitelist.`);
            addLog(`⚠️ Go to: WHMCS Admin → Setup → General Settings → Security`);
          } else if (errorMsg.includes('Invalid Permissions') || errorMsg.includes('not allowed')) {
            permissionErrorDetected = true;
            detectedPermissionError = errorMsg;
            addLog(`❌ Error syncing user ${user.email}: ${errorMsg}`);
          } else {
            addLog(`❌ Error syncing user ${user.email}: ${errorMsg}`);
            setStats(prev => ({ ...prev, users: { ...prev.users, failed: prev.users.failed + 1 } }));
          }

          if (!ipBlockDetected && !permissionErrorDetected) {
            // Only increment failed if not already incremented
          }
        }
      }

      // Check if any users failed due to IP restriction
      if (ipBlockDetected) {
        addLog('');
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        addLog('⚠️  IP WHITELIST REQUIRED');
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        addLog('Your WHMCS server is blocking API requests from Blink.');
        addLog('');
        addLog('SOLUTION 1: Whitelist the Blink IP Address');
        addLog('Current IP: 34.94.136.133');
        addLog('');
        addLog('Steps:');
        addLog('  1. Log into your WHMCS Admin Panel');
        addLog('  2. Navigate to: Setup → General Settings → Security');
        addLog('  3. Find "API IP Access Restriction"');
        addLog('  4. Add this IP: 34.94.136.133');
        addLog('  5. Save changes and return to this page');
        addLog('');
        addLog('SOLUTION 2: Use WHMCS Access Key (Recommended)');
        addLog('  1. Log into your WHMCS Admin Panel');
        addLog('  2. Go to: Setup → Staff Management → API Credentials');
        addLog('  3. Create or use an access key instead of password');
        addLog('  4. Update your Blink environment with the access key');
        addLog('');
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        addLog('');

        // Stop sync early if IP is blocked
        setIsSyncing(false);
        setConnectionStatus('ip_blocked');
        toast.error('Sync failed: IP not whitelisted in WHMCS');
        return;
      }

      // Check if any users failed due to permission errors
      if (permissionErrorDetected) {
        addLog('');
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        addLog('⚠️ API PERMISSIONS ERROR');
        addLog(`Error: ${detectedPermissionError}`);
        addLog('');
        addLog('Your WHMCS API Role does not have the required permissions.');
        addLog('');
        addLog('To fix this:');
        addLog('1. Log into your WHMCS Admin Panel');
        addLog('2. Go to: Setup → Staff Management → API Credentials');
        addLog('3. Click on your API Credential to edit it');
        addLog('4. In the "API Permissions" section, enable these actions:');
        addLog('   • AddClient');
        addLog('   • GetClients');
        addLog('   • CreateQuote');
        addLog('   • AddOrder');
        addLog('   • GetSystemURL (for connection test)');
        addLog('5. Save changes and try syncing again');
        addLog('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        addLog('');

        // Stop sync early if permissions are wrong
        setIsSyncing(false);
        setConnectionStatus('permission_error');
        setPermissionError(detectedPermissionError);
        toast.error('Sync failed: API permissions not configured');
        return;
      }

      // 2. Fetch available payment methods first
      addLog('Fetching available WHMCS payment methods...');
      let availablePaymentMethods: string[] = [];
      try {
        const paymentMethodsResult = await whmcs.getPaymentMethods();
        if (paymentMethodsResult.result === 'success' && paymentMethodsResult.paymentmethods?.paymentmethod) {
          const methods = paymentMethodsResult.paymentmethods.paymentmethod;
          if (Array.isArray(methods)) {
            availablePaymentMethods = methods.map((m: any) => m.module);
          } else if (methods.module) {
            availablePaymentMethods = [methods.module];
          }
          addLog(`✓ Found payment methods: ${availablePaymentMethods.join(', ') || 'none'}`);
        }
      } catch (pmError: any) {
        addLog(`⚠️ Could not fetch payment methods: ${pmError.message}`);
      }

      // Determine the best payment method to use (prefer common ones)
      const preferredMethods = ['mailin', 'banktransfer', 'paypal', 'stripe', 'other'];
      let defaultPaymentMethod = availablePaymentMethods.find(m => preferredMethods.includes(m)) || availablePaymentMethods[0] || 'mailin';
      addLog(`Using payment method: ${defaultPaymentMethod}`);

      // 3. Batch Sync Quotes
      addLog('Fetching unsynced quotes...');
      const quotes = await blink.db.quotes.list({
        where: { whmcsId: null }
      });
      setStats(prev => ({ ...prev, quotes: { ...prev.quotes, total: quotes.length } }));

      for (const quote of quotes) {
        try {
          // Find the user who created the request for this quote
          const request = await blink.db.bookingRequests.get(quote.bookingRequestId);
          if (!request) throw new Error(`Request not found for quote ${quote.id}`);

          const user = await blink.db.users.get(request.userId);
          if (!user || !user.whmcsClientId) throw new Error(`User not found or not synced for quote ${quote.id}`);

          addLog(`Syncing quote ${quote.id} to WHMCS for ${user.email}...`);

          // Ensure description is not empty/null - WHMCS requires it
          // Build a comprehensive description from available data
          let description = '';
          if (quote.description && quote.description.trim()) {
            description = quote.description.trim();
          } else if (request.title && request.title.trim()) {
            description = request.title.trim();
          } else if (request.description && request.description.trim()) {
            description = request.description.trim();
          }
          // Final fallback - WHMCS DB requires non-null description
          if (!description) {
            description = 'Professional Service - Quote ' + quote.id.slice(-8);
          }

          const lineItems = serializeWHMCSLineItems([{
            description: description,
            amount: quote.amount || 0
          }]);

          addLog(`Quote description: "${description.substring(0, 50)}..."`);

          const result = await whmcs.createQuote({
            subject: `Quote for ${request.title || 'Service Request'}`,
            stage: 'Delivered',
            date: new Date().toISOString().split('T')[0],
            validuntil: quote.validUntil || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            userid: Number(user.whmcsClientId),
            lineitems: lineItems
          });

          if (result.result === 'success') {
            await blink.db.quotes.update(quote.id, { whmcsId: String(result.quoteid) });
            addLog(`Success: Created WHMCS quote ${result.quoteid} for quote ${quote.id}`);
            setStats(prev => ({ ...prev, quotes: { ...prev.quotes, synced: prev.quotes.synced + 1 } }));
          } else {
            throw new Error(result.message || 'Failed to create quote');
          }
        } catch (error: any) {
          addLog(`Error syncing quote ${quote.id}: ${error.message}`);
          setStats(prev => ({ ...prev, quotes: { ...prev.quotes, failed: prev.quotes.failed + 1 } }));
        }
      }

      // 4. Batch Sync Bookings
      addLog('Fetching unsynced bookings...');
      const bookings = await blink.db.bookings.list({
        where: { whmcsOrderId: null }
      });
      setStats(prev => ({ ...prev, bookings: { ...prev.bookings, total: bookings.length } }));

      for (const booking of bookings) {
        try {
          const user = await blink.db.users.get(booking.userId);
          if (!user || !user.whmcsClientId) throw new Error(`User not found or not synced for booking ${booking.id}`);

          addLog(`Syncing booking ${booking.id} as order to WHMCS for ${user.email}...`);

          // Use the discovered payment method
          let result = await whmcs.addOrder({
            clientid: Number(user.whmcsClientId),
            pid: 1, // Default product ID
            paymentmethod: defaultPaymentMethod,
            priceoverride: serializeWHMCSPriceOverrides([booking.amount]),
          });

          // If result indicates an error with payment method, try alternatives
          if (result.result === 'error' && (result.message?.includes('Invalid Payment Method') || result.message?.includes('Valid options'))) {
            // Extract valid options from error message if available
            const validOptionsMatch = result.message?.match(/Valid options include[:\s]*([^.]+)/i);
            if (validOptionsMatch) {
              const suggestedMethods = validOptionsMatch[1].split(',').map((s: string) => s.trim().toLowerCase());
              addLog(`⚠️ WHMCS suggested methods: ${suggestedMethods.join(', ')}`);
              
              // Try the first suggested method
              if (suggestedMethods.length > 0 && suggestedMethods[0]) {
                addLog(`Retrying with payment method: ${suggestedMethods[0]}`);
                result = await whmcs.addOrder({
                  clientid: Number(user.whmcsClientId),
                  pid: 1,
                  paymentmethod: suggestedMethods[0],
                  priceoverride: serializeWHMCSPriceOverrides([booking.amount]),
                });
              }
            }
            
            // If still failing, try common fallbacks
            if (result.result === 'error') {
              for (const fallbackMethod of ['mailin', 'banktransfer', 'offline']) {
                if (fallbackMethod !== defaultPaymentMethod) {
                  addLog(`Trying fallback payment method: ${fallbackMethod}...`);
                  result = await whmcs.addOrder({
                    clientid: Number(user.whmcsClientId),
                    pid: 1,
                    paymentmethod: fallbackMethod,
                    priceoverride: serializeWHMCSPriceOverrides([booking.amount]),
                  });
                  if (result.result === 'success') break;
                }
              }
            }
          }

          if (result.result === 'success') {
            await blink.db.bookings.update(booking.id, { whmcsOrderId: String(result.orderid) });
            addLog(`Success: Created WHMCS order ${result.orderid} for booking ${booking.id}`);
            setStats(prev => ({ ...prev, bookings: { ...prev.bookings, synced: prev.bookings.synced + 1 } }));
          } else {
            throw new Error(result.message || 'Failed to create order');
          }
        } catch (error: any) {
          addLog(`Error syncing booking ${booking.id}: ${error.message}`);
          setStats(prev => ({ ...prev, bookings: { ...prev.bookings, failed: prev.bookings.failed + 1 } }));
        }
      }

      addLog('Synchronization complete!');
      toast.success('Synchronization complete!');
    } catch (error: any) {
      addLog(`FATAL ERROR: ${error.message}`);
      toast.error(`Sync failed: ${error.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  if (authLoading || userRole !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container max-w-4xl py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">WHMCS Sync</h1>
          <p className="text-muted-foreground">Synchronize users, quotes, and bookings with WHMCS.</p>
        </div>
        <Button onClick={handleSync} disabled={isSyncing}>
          {isSyncing ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          {connectionStatus === 'permission_error' || connectionStatus === 'ip_blocked' ? 'Retry Sync' : 'Start Sync'}
        </Button>
      </div>

      {/* Connection Status Banner */}
      {connectionStatus === 'checking' && (
        <Alert className="mb-6">
          <Loader2 className="h-4 w-4 animate-spin" />
          <AlertTitle>Checking WHMCS Connection</AlertTitle>
          <AlertDescription>Verifying API connectivity...</AlertDescription>
        </Alert>
      )}

      {connectionStatus === 'ip_blocked' && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>IP Address Not Whitelisted</AlertTitle>
          <AlertDescription className="mt-2">
            <p className="mb-3">
              Your WHMCS server is blocking API requests from Blink's servers (IP: <code className="bg-destructive/20 px-1 rounded">34.94.136.133</code>).
            </p>
            <p className="font-semibold mb-2">To fix this:</p>
            <ol className="list-decimal list-inside space-y-1 mb-3">
              <li>Log into your WHMCS Admin Panel</li>
              <li>Go to <strong>Setup → General Settings → Security</strong></li>
              <li>Find <strong>"API IP Access Restriction"</strong></li>
              <li>Add this IP: <code className="bg-destructive/20 px-1 rounded">34.94.136.133</code></li>
              <li>Save changes and refresh this page</li>
            </ol>
            <p className="text-sm opacity-80">
              Alternatively, you can set up a WHMCS Access Key to bypass IP restrictions.
            </p>
          </AlertDescription>
        </Alert>
      )}

      {connectionStatus === 'connected' && (
        <Alert className="mb-6 border-green-500/50 bg-green-500/10">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          <AlertTitle className="text-green-500">WHMCS Connected</AlertTitle>
          <AlertDescription>API connection verified. Ready to sync.</AlertDescription>
        </Alert>
      )}

      {connectionStatus === 'permission_error' && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>API Permissions Error</AlertTitle>
          <AlertDescription className="mt-2">
            <p className="mb-3">
              Your WHMCS API credentials don't have the required permissions to perform sync operations.
              {permissionError && <span className="block mt-1 text-xs opacity-80">Error: {permissionError}</span>}
            </p>
            <p className="font-semibold mb-2">To fix this:</p>
            <ol className="list-decimal list-inside space-y-1 mb-3">
              <li>Log into your <strong>WHMCS Admin Panel</strong></li>
              <li>Go to <strong>Setup → Staff Management → API Credentials</strong></li>
              <li>Click on your API Credential to edit it</li>
              <li>In the <strong>"API Permissions"</strong> section, enable these actions:</li>
            </ol>
            <ul className="list-disc list-inside ml-4 mb-3 space-y-0.5">
              <li><code className="bg-destructive/20 px-1 rounded">AddClient</code> - Create new clients</li>
              <li><code className="bg-destructive/20 px-1 rounded">GetClients</code> - Retrieve client info</li>
              <li><code className="bg-destructive/20 px-1 rounded">CreateQuote</code> - Create quotes</li>
              <li><code className="bg-destructive/20 px-1 rounded">AddOrder</code> - Create orders</li>
              <li><code className="bg-destructive/20 px-1 rounded">GetSystemURL</code> - Test connection</li>
            </ul>
            <p className="text-sm">Save changes in WHMCS and refresh this page to try again.</p>
          </AlertDescription>
        </Alert>
      )}

      {connectionStatus === 'error' && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Connection Error</AlertTitle>
          <AlertDescription>
            Could not connect to WHMCS. Please check your WHMCS URL and credentials in the secrets configuration.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-3 mb-8">
        <StatCard title="Users" stats={stats.users} />
        <StatCard title="Quotes" stats={stats.quotes} />
        <StatCard title="Bookings" stats={stats.bookings} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sync Logs</CardTitle>
          <CardDescription>Real-time updates of the synchronization process.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-slate-950 text-slate-50 p-4 rounded-lg font-mono text-sm h-[400px] overflow-y-auto">
            {logs.length === 0 ? (
              <p className="text-slate-500 italic text-center py-20">No logs yet. Click "Start Sync" to begin.</p>
            ) : (
              logs.map((log, i) => (
                <div key={i} className={`mb-1 ${log.includes('Error') || log.includes('FATAL') ? 'text-red-400' : log.includes('Success') ? 'text-green-400' : ''}`}>
                  {log}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ title, stats }: { title: string; stats: SyncStats['users'] }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs">Total</span>
            <span className="font-bold">{stats.total}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-green-500 text-xs flex items-center">
              <CheckCircle2 className="mr-1 h-3 w-3" /> Synced
            </span>
            <span className="font-bold text-green-500">{stats.synced}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-red-500 text-xs flex items-center">
              <AlertCircle className="mr-1 h-3 w-3" /> Failed
            </span>
            <span className="font-bold text-red-500">{stats.failed}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
