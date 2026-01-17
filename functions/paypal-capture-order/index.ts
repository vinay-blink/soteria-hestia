import { serve } from 'https://deno.land/std@0.208.0/http/server.ts'

const PAYPAL_API_URL_LIVE = 'https://api-m.paypal.com'
const PAYPAL_API_URL_SANDBOX = 'https://api-m.sandbox.paypal.com'

interface CaptureRequest {
  orderId?: string
  orderID?: string
  bookingId?: string
}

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

  try {
    return await tryBase(PAYPAL_API_URL_LIVE)
  } catch (errLive) {
    console.warn('PayPal token (live) failed, retrying sandbox...', errLive)
    return await tryBase(PAYPAL_API_URL_SANDBOX)
  }
}

async function capturePayPalOrder(orderId: string, bookingId: string): Promise<{
  paypalOrderId: string
  transactionId: string
}> {
  const { accessToken, apiBase } = await getPayPalAccessToken()

  // Capture order
  const captureResponse = await fetch(`${apiBase}/v2/checkout/orders/${orderId}/capture`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    }
  })

  if (!captureResponse.ok) {
    const text = await captureResponse.text().catch(() => '')
    console.error('PayPal capture error:', text)
    throw new Error(`Failed to capture PayPal order (${captureResponse.status}): ${text || captureResponse.statusText}`)
  }

  const capture = await captureResponse.json()

  // Extract transaction ID from capture
  let transactionId = ''
  if (capture.purchase_units && capture.purchase_units[0]) {
    const payments = capture.purchase_units[0].payments
    if (payments && payments.captures && payments.captures[0]) {
      transactionId = payments.captures[0].id
    }
  }

  return {
    paypalOrderId: orderId,
    transactionId: transactionId || 'N/A'
  }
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
    const body = await req.json() as CaptureRequest

    const orderId = body.orderId || body.orderID
    const bookingId = body.bookingId

    // Validate input
    if (!orderId || !bookingId) {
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

    // Capture PayPal order
    const result = await capturePayPalOrder(orderId, bookingId)

    return new Response(
      JSON.stringify(result),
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