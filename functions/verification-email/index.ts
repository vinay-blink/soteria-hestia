// Email Verification Edge Function using Blink SDK Notifications
// This function sends branded verification emails via Blink's built-in email service

import { createClient } from "npm:@blinkdotnew/sdk";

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

interface SendVerificationRequest {
  action: "send-verification" | "send-custom";
  email: string;
  userName?: string;
  verificationToken?: string;
  customSubject?: string;
  customHtml?: string;
  customText?: string;
}

// Generate verification URL
function getVerificationUrl(token: string): string {
  // Use the live app URL - hardcoded for reliability
  const baseUrl = "https://miaapp.live.blink.new";
  return `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;
}

// Branded Mia App verification email template
function getVerificationEmailHtml(userName: string, verificationUrl: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify Your Mia App Account</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0a0a0a; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0a0a0a;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background: linear-gradient(145deg, #1a1a1a 0%, #0d0d0d 100%); border-radius: 16px; overflow: hidden; border: 1px solid #333;">
          <!-- Header with Logo -->
          <tr>
            <td align="center" style="padding: 40px 40px 20px 40px; background: linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%);">
              <img src="https://www.mia-app.co.uk/wp/wp-content/uploads/2023/06/mia-app-logo.png" alt="Mia App" width="80" height="80" style="border-radius: 50%; border: 3px solid #d4af37; box-shadow: 0 4px 20px rgba(212, 175, 55, 0.3);">
              <h1 style="color: #d4af37; font-size: 28px; margin: 20px 0 0 0; font-weight: 600; letter-spacing: 1px;">MIA APP</h1>
              <p style="color: #888; font-size: 14px; margin: 8px 0 0 0; letter-spacing: 2px;">PREMIUM SERVICES</p>
            </td>
          </tr>
          
          <!-- Main Content -->
          <tr>
            <td style="padding: 30px 40px;">
              <h2 style="color: #ffffff; font-size: 24px; margin: 0 0 20px 0; text-align: center;">Welcome, ${userName || 'there'}!</h2>
              <p style="color: #cccccc; font-size: 16px; line-height: 1.6; margin: 0 0 25px 0; text-align: center;">
                Thank you for registering with Mia App. Please verify your email address to complete your registration and access all features.
              </p>
              
              <!-- Verification Button -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" style="padding: 20px 0;">
                    <a href="${verificationUrl}" style="display: inline-block; background: linear-gradient(135deg, #d4af37 0%, #b8960c 100%); color: #0a0a0a; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-weight: 700; font-size: 16px; letter-spacing: 0.5px; box-shadow: 0 4px 15px rgba(212, 175, 55, 0.4);">
                      VERIFY MY EMAIL
                    </a>
                  </td>
                </tr>
              </table>
              
              <!-- Alternative Link -->
              <p style="color: #888; font-size: 13px; line-height: 1.5; margin: 25px 0 0 0; text-align: center;">
                If the button doesn't work, copy and paste this link into your browser:
              </p>
              <p style="color: #d4af37; font-size: 12px; word-break: break-all; margin: 10px 0 0 0; text-align: center; background: rgba(212, 175, 55, 0.1); padding: 12px; border-radius: 6px;">
                ${verificationUrl}
              </p>
            </td>
          </tr>
          
          <!-- Info Section -->
          <tr>
            <td style="padding: 0 40px 30px 40px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background: rgba(212, 175, 55, 0.05); border-radius: 8px; border: 1px solid rgba(212, 175, 55, 0.2);">
                <tr>
                  <td style="padding: 20px;">
                    <p style="color: #d4af37; font-size: 14px; margin: 0 0 10px 0; font-weight: 600;">What's Next?</p>
                    <ul style="color: #aaa; font-size: 14px; line-height: 1.8; margin: 0; padding-left: 20px;">
                      <li>Complete your profile</li>
                      <li>Browse available services</li>
                      <li>Start booking or offering services</li>
                    </ul>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Expiry Notice -->
          <tr>
            <td style="padding: 0 40px 30px 40px;">
              <p style="color: #666; font-size: 13px; text-align: center; margin: 0;">
                This verification link expires in <strong style="color: #d4af37;">24 hours</strong>. If you didn't create an account, you can safely ignore this email.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 30px 40px; background: #0d0d0d; border-top: 1px solid #222;">
              <p style="color: #666; font-size: 12px; text-align: center; margin: 0 0 10px 0;">
                &copy; ${new Date().getFullYear()} Mia App. All rights reserved.
              </p>
              <p style="color: #555; font-size: 11px; text-align: center; margin: 0;">
                Premium services for discerning clients.<br>
                <a href="https://mia-app.co.uk" style="color: #d4af37; text-decoration: none;">www.mia-app.co.uk</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

function getVerificationEmailText(userName: string, verificationUrl: string): string {
  return `
Welcome to Mia App, ${userName || 'there'}!

Thank you for registering with Mia App.

Please verify your email address by clicking the link below:
${verificationUrl}

What's Next?
- Complete your profile
- Browse available services
- Start booking or offering services

This verification link expires in 24 hours.

If you didn't create an account with Mia App, you can safely ignore this email.

---
© ${new Date().getFullYear()} Mia App. All rights reserved.
Premium services for discerning clients.
www.mia-app.co.uk
  `.trim();
}

async function handler(req: Request): Promise<Response> {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { 
      status: 200, 
      headers: corsHeaders 
    });
  }

  console.log("[VerificationEmail] Received request:", req.method);

  try {
    const projectId = Deno.env.get("BLINK_PROJECT_ID");
    const secretKey = Deno.env.get("BLINK_SECRET_KEY");

    console.log("[VerificationEmail] Config check - projectId:", projectId ? "SET" : "MISSING");
    console.log("[VerificationEmail] Config check - secretKey:", secretKey ? "SET" : "MISSING");

    if (!projectId || !secretKey) {
      console.error("[VerificationEmail] Missing BLINK_PROJECT_ID or BLINK_SECRET_KEY");
      return createResponse({ 
        error: "Server configuration error",
        code: "CONFIG_MISSING"
      }, 500);
    }

    // Initialize Blink client with server credentials
    const blink = createClient({ projectId, secretKey });

    const body = await req.json() as SendVerificationRequest;
    console.log("[VerificationEmail] Request body:", JSON.stringify({ 
      action: body.action, 
      email: body.email, 
      userName: body.userName,
      hasToken: !!body.verificationToken 
    }));

    const { action, email, userName, verificationToken, customSubject, customHtml, customText } = body;

    if (!email) {
      console.error("[VerificationEmail] Missing email field");
      return createResponse({ error: "Missing required field: email" }, 400);
    }

    let emailSubject: string;
    let emailHtml: string;
    let emailText: string;

    if (action === "send-verification") {
      if (!verificationToken) {
        console.error("[VerificationEmail] Missing verificationToken");
        return createResponse({ error: "Missing verificationToken for verification email" }, 400);
      }
      
      const verificationUrl = getVerificationUrl(verificationToken);
      emailSubject = "Verify Your Mia App Account";
      emailHtml = getVerificationEmailHtml(userName || "", verificationUrl);
      emailText = getVerificationEmailText(userName || "", verificationUrl);
      
      console.log("[VerificationEmail] Generated verification URL:", verificationUrl);
      
    } else if (action === "send-custom") {
      if (!customSubject || (!customHtml && !customText)) {
        return createResponse({ error: "Missing subject or content for custom email" }, 400);
      }
      emailSubject = customSubject;
      emailHtml = customHtml || "";
      emailText = customText || "";
    } else {
      return createResponse({ error: "Invalid action. Use 'send-verification' or 'send-custom'" }, 400);
    }

    console.log(`[VerificationEmail] Attempting to send email to ${email} with subject: ${emailSubject}`);

    // Send email using Blink SDK notifications
    try {
      const result = await blink.notifications.email({
        to: email,
        subject: emailSubject,
        html: emailHtml,
        text: emailText,
        replyTo: "support@mia-app.co.uk"
      });

      console.log(`[VerificationEmail] Blink SDK response:`, JSON.stringify(result));

      if (result.success) {
        console.log(`[VerificationEmail] Email sent successfully to ${email}, messageId: ${result.messageId}`);
        return createResponse({ 
          success: true,
          message: "Email sent successfully",
          to: email,
          messageId: result.messageId
        });
      } else {
        console.error(`[VerificationEmail] Blink SDK returned failure:`, result);
        return createResponse({ 
          error: "Email sending failed",
          details: result,
          code: "BLINK_SEND_FAILED"
        }, 500);
      }
    } catch (blinkError) {
      console.error("[VerificationEmail] Blink SDK error:", blinkError);
      throw blinkError;
    }

  } catch (error) {
    console.error("[VerificationEmail] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error("[VerificationEmail] Error stack:", errorStack);
    
    return createResponse({ 
      error: errorMessage,
      code: "INTERNAL_ERROR"
    }, 500);
  }
}

// REQUIRED: Use Deno.serve() to start the HTTP server
Deno.serve(handler);
