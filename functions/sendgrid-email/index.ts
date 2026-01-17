// SendGrid Email Edge Function for Mia App
// This function sends branded emails via SendGrid API

const SENDGRID_API_URL = "https://api.sendgrid.com/v3/mail/send";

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

interface SendEmailRequest {
  action: "send-verification" | "send-custom";
  to: string;
  toName?: string;
  subject?: string;
  htmlContent?: string;
  textContent?: string;
  verificationUrl?: string;
}

// Branded Mia App verification email template
function getVerificationEmailHtml(toName: string, verificationUrl: string): string {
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
              <h2 style="color: #ffffff; font-size: 24px; margin: 0 0 20px 0; text-align: center;">Welcome, ${toName || 'Service Provider'}!</h2>
              <p style="color: #cccccc; font-size: 16px; line-height: 1.6; margin: 0 0 25px 0; text-align: center;">
                Thank you for registering as a service provider with Mia App. Please verify your email address to complete your registration and start offering your premium services.
              </p>
              
              <!-- Verification Button -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" style="padding: 20px 0;">
                    <a href="${verificationUrl}" style="display: inline-block; background: linear-gradient(135deg, #d4af37 0%, #b8960c 100%); color: #0a0a0a; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-weight: 700; font-size: 16px; letter-spacing: 0.5px; box-shadow: 0 4px 15px rgba(212, 175, 55, 0.4); transition: all 0.3s ease;">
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
                      <li>Complete your business profile</li>
                      <li>Verify your Right to Work status</li>
                      <li>Start receiving booking requests</li>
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
                ⏰ This verification link expires in <strong style="color: #d4af37;">24 hours</strong>. If you didn't create an account, you can safely ignore this email.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 30px 40px; background: #0d0d0d; border-top: 1px solid #222;">
              <p style="color: #666; font-size: 12px; text-align: center; margin: 0 0 10px 0;">
                © ${new Date().getFullYear()} Mia App. All rights reserved.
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

function getVerificationEmailText(toName: string, verificationUrl: string): string {
  return `
Welcome to Mia App, ${toName || 'Service Provider'}!

Thank you for registering as a service provider with Mia App.

Please verify your email address by clicking the link below:
${verificationUrl}

What's Next?
- Complete your business profile
- Verify your Right to Work status
- Start receiving booking requests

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

  try {
    const sendgridApiKey = Deno.env.get("SENDGRID_API_KEY");

    // Check if SendGrid is configured
    if (!sendgridApiKey) {
      console.log("SendGrid API key not configured");
      return createResponse({ 
        error: "SendGrid not configured",
        code: "SENDGRID_NOT_CONFIGURED",
        message: "SendGrid API key is not configured. Please add SENDGRID_API_KEY to your secrets."
      }, 400);
    }

    const body = await req.json() as SendEmailRequest;
    const { action, to, toName, subject, htmlContent, textContent, verificationUrl } = body;

    if (!to) {
      return createResponse({ error: "Missing required field: to (email address)" }, 400);
    }

    let emailSubject = subject;
    let emailHtml = htmlContent;
    let emailText = textContent;

    // Generate verification email content
    if (action === "send-verification") {
      if (!verificationUrl) {
        return createResponse({ error: "Missing verificationUrl for verification email" }, 400);
      }
      emailSubject = "Verify Your Mia App Account";
      emailHtml = getVerificationEmailHtml(toName || "", verificationUrl);
      emailText = getVerificationEmailText(toName || "", verificationUrl);
    }

    if (!emailSubject || (!emailHtml && !emailText)) {
      return createResponse({ error: "Missing required fields: subject and content" }, 400);
    }

    console.log(`Sending email to ${to} via SendGrid...`);

    // Build SendGrid payload
    const sendgridPayload: any = {
      personalizations: [{
        to: [{ email: to, name: toName || undefined }],
      }],
      from: {
        email: "noreply@mia-app.co.uk",
        name: "Mia App"
      },
      subject: emailSubject,
      content: []
    };

    // Add text content first (for better deliverability)
    if (emailText) {
      sendgridPayload.content.push({
        type: "text/plain",
        value: emailText
      });
    }

    // Add HTML content
    if (emailHtml) {
      sendgridPayload.content.push({
        type: "text/html",
        value: emailHtml
      });
    }

    // Send via SendGrid API
    const response = await fetch(SENDGRID_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${sendgridApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(sendgridPayload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("SendGrid API error:", response.status, errorText);
      
      // Parse error for more details
      let errorDetails = errorText;
      try {
        const errorJson = JSON.parse(errorText);
        errorDetails = errorJson.errors?.[0]?.message || errorText;
      } catch {}

      return createResponse({ 
        error: "Failed to send email via SendGrid",
        details: errorDetails,
        status: response.status
      }, response.status);
    }

    console.log(`Email sent successfully to ${to}`);

    return createResponse({ 
      success: true,
      message: "Email sent successfully",
      to: to
    });

  } catch (error) {
    console.error("SendGrid Email Error:", error);
    return createResponse({ 
      error: error instanceof Error ? error.message : "Internal server error",
      code: "INTERNAL_ERROR"
    }, 500);
  }
}

// REQUIRED: Use Deno.serve() to start the HTTP server
Deno.serve(handler);
