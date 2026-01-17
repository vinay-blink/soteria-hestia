import { serve } from 'https://deno.land/std@0.208.0/http/server.ts'

const PAYPAL_API_URL_LIVE = 'https://api-m.paypal.com'
const PAYPAL_API_URL_SANDBOX = 'https://api-m.sandbox.paypal.com'
const PROJECT_ID = 'soteria-hestia-on-qxo4y99d'

async function getPayPalAccessToken(): Promise<{ accessToken: string; apiBase: string }> {
  const clientId = Deno.env.get('PAYPAL_CLIENT_ID')
  const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET')

  if (!clientId || !clientSecret) {
    throw new Error('PayPal credentials not configured')
  }

  const auth = btoa(`${clientId}:${clientSecret}`)

  const tryBase = async (apiBase: string) => {
    const tokenResponse = await fetch(`${apiBase}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    })

    if (!tokenResponse.ok) {
      const text = await tokenResponse.text().catch(() => '')
      throw new Error(`Failed to get PayPal access token (${tokenResponse.status}): ${text || tokenResponse.statusText}`)
    }

    const tokenData = await tokenResponse.json()
    const accessToken = tokenData.access_token as string | undefined
    if (!accessToken) {
      throw new Error('PayPal access token missing in response')
    }
    return { accessToken, apiBase }
  }

  // Try live first (in case live credentials are configured). If that fails,
  // fall back to sandbox (most common for testing).
  try {
    return await tryBase(PAYPAL_API_URL_LIVE)
  } catch (errLive) {
    console.warn('PayPal token (live) failed, retrying sandbox...', errLive)
    return await tryBase(PAYPAL_API_URL_SANDBOX)
  }
}

interface OrderRequest {
  bookingId: string
  amount: number
  userId: string
  providerId: string
  returnUrl?: string
  cancelUrl?: string
}

async function createPayPalOrder(orderData: OrderRequest): Promise<{ orderId: string, approveUrl: string }> {
  const { accessToken, apiBase } = await getPayPalAccessToken()

  const return_url = orderData.returnUrl || `https://${PROJECT_ID}.live.blink.new/customer/dashboard?bookingId=${orderData.bookingId}&status=success`
  const cancel_url = orderData.cancelUrl || `https://${PROJECT_ID}.live.blink.new/customer/dashboard?bookingId=${orderData.bookingId}&status=cancel`

  // Create order
  const orderResponse = await fetch(`${apiBase}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': `${orderData.bookingId}-${Date.now()}`
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          amount: {
            currency_code: 'GBP',
            value: orderData.amount.toFixed(2)
          },
          reference_id: orderData.bookingId,
          description: `Booking payment for ${orderData.bookingId}`
        }
      ],
      payment_source: {
        paypal: {
          experience_context: {
            return_url,
            cancel_url,
            user_action: 'PAY_NOW',
            brand_name: 'Mia App',
            shipping_preference: 'NO_SHIPPING'
          }
        }
      }
    })
  })

  if (!orderResponse.ok) {
    const text = await orderResponse.text().catch(() => '')
    console.error('PayPal order creation error:', text)
    throw new Error(`Failed to create PayPal order (${orderResponse.status}): ${text || orderResponse.statusText}`)
  }

  const order = await orderResponse.json()

  const links: Array<{ rel?: string; href?: string }> = Array.isArray(order?.links) ? order.links : []
  const approveLink =
    links.find((l) => l.rel === 'approve') ||
    links.find((l) => l.rel === 'payer-action') ||
    links.find((l) => (l.rel || '').includes('approve'))

  const approveUrl = approveLink?.href
  if (!approveUrl) {
    console.error('PayPal order links missing approve URL:', links)
    throw new Error('PayPal approval URL missing in PayPal response')
  }

  return { orderId: order.id, approveUrl }
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      }
    })
  }

  try {
    const body = await req.json() as OrderRequest

    // Validate input
    if (!body.bookingId || !body.amount || !body.userId || !body.providerId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        {
          status: 400,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        }
      )
    }

    // Create PayPal order
    const { orderId, approveUrl } = await createPayPalOrder(body)

    return new Response(
      JSON.stringify({ id: orderId, approveUrl: approveUrl }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      }
    )
  } catch (error) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      }
    )
  }
})