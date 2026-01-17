import { createClient } from "npm:@blinkdotnew/sdk";

const TRUSTID_API_URL = "https://api.trustid.co.uk/VPE";

// CORS headers - must be included in ALL responses
const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, x-requested-with",
  "Access-Control-Max-Age": "86400",
};

// Helper to create response with CORS headers
function createResponse(body: any, status: number = 200): Response {
  return new Response(
    JSON.stringify(body),
    { 
      status, 
      headers: { 
        ...corsHeaders, 
        "Content-Type": "application/json" 
      } 
    }
  );
}

interface CreateSessionRequest {
  action: "create-session";
  providerId: string;
  email: string;
  name: string;
  callbackUrl?: string;
}

interface CheckStatusRequest {
  action: "check-status";
  sessionId: string;
}

type RequestBody = CreateSessionRequest | CheckStatusRequest;

async function handler(req: Request): Promise<Response> {
  // Handle CORS preflight - MUST return 200/204 with all CORS headers
  if (req.method === "OPTIONS") {
    return new Response(null, { 
      status: 200, 
      headers: corsHeaders 
    });
  }
  
  // For non-OPTIONS requests, always include CORS headers in response

  try {
    const trustIdApiKey = Deno.env.get("TRUSTID_API_KEY");
    const projectId = Deno.env.get("BLINK_PROJECT_ID");
    const secretKey = Deno.env.get("BLINK_SECRET_KEY");

    // Check if TrustID is configured
    if (!trustIdApiKey) {
      console.log("TrustID API key not configured - returning TRUSTID_NOT_CONFIGURED");
      return createResponse({ 
        error: "TrustID not configured",
        code: "TRUSTID_NOT_CONFIGURED",
        message: "TrustID API key is not configured. Please use manual document upload instead."
      }, 400);
    }

    // Initialize Blink client for database operations if needed
    let blink = null;
    if (projectId && secretKey) {
      blink = createClient({ projectId, secretKey });
    }

    const body = await req.json() as RequestBody;

    if (body.action === "create-session") {
      const { providerId, email, name, callbackUrl } = body as CreateSessionRequest;
      
      if (!providerId || !email || !name) {
        return createResponse({ error: "Missing required fields: providerId, email, name" }, 400);
      }

      console.log(`Creating TrustID session for provider ${providerId}, email: ${email}`);

      // Create a TrustID guest link for Right to Work check
      // Reference: https://developer.trustid.co.uk/documentation/topics/workflow4_intro.html
      const guestLinkPayload = {
        Email: email,
        Name: name,
        CustomFields: {
          ProviderId: providerId,
          CheckType: "RightToWork",
        },
        SendEmail: false, // We'll handle showing the link ourselves
        Workflow: "RightToWork",
        CallbackUrl: callbackUrl || undefined,
      };

      console.log("Calling TrustID API with payload:", JSON.stringify(guestLinkPayload));

      const response = await fetch(`${TRUSTID_API_URL}/dataAccess/createGuestLink`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Tid-Api-Key": trustIdApiKey,
        },
        body: JSON.stringify(guestLinkPayload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("TrustID API error:", errorText);
        return createResponse({ 
          error: "Failed to create TrustID session",
          details: errorText 
        }, response.status);
      }

      const result = await response.json();
      console.log("TrustID API response:", JSON.stringify(result));

      // Update provider record with session ID if we have blink client
      if (blink && providerId) {
        try {
          await blink.db.serviceProviders.update(providerId, {
            rtwSessionId: result.GuestLinkId || result.Id,
            rtwStatus: 'pending'
          });
          console.log(`Updated provider ${providerId} with session ID`);
        } catch (dbError) {
          console.warn("Failed to update provider record:", dbError);
          // Non-blocking error - continue with response
        }
      }

      return createResponse({ 
        success: true,
        guestLink: result.GuestLink || result.Link,
        guestLinkId: result.GuestLinkId || result.Id,
      });
    }

    if (body.action === "check-status") {
      const { sessionId } = body as CheckStatusRequest;
      
      if (!sessionId) {
        return createResponse({ error: "Missing sessionId" }, 400);
      }

      console.log(`Checking TrustID status for session ${sessionId}`);

      const response = await fetch(`${TRUSTID_API_URL}/dataAccess/getApplicationStatus/${sessionId}`, {
        headers: {
          "Tid-Api-Key": trustIdApiKey,
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("TrustID status check error:", errorText);
        return createResponse({ error: "Failed to check status" }, response.status);
      }

      const result = await response.json();
      console.log("TrustID status response:", JSON.stringify(result));
      
      return createResponse({ 
        success: true,
        status: result.Status,
        details: result,
      });
    }

    return createResponse({ error: "Invalid action. Use 'create-session' or 'check-status'" }, 400);

  } catch (error) {
    console.error("TrustID RTW Error:", error);
    return createResponse({ 
      error: error instanceof Error ? error.message : "Internal server error",
      code: "INTERNAL_ERROR"
    }, 500);
  }
}

// REQUIRED: Use Deno.serve() to start the HTTP server
Deno.serve(handler);