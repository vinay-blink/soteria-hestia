import { blink } from './blink'

// SendGrid Edge Function URL - update this with your project ID
const SENDGRID_FUNCTION_URL = 'https://qxo4y99d--sendgrid-email.functions.blink.new/'

export const notifications = {
  /**
   * Send a branded Mia App verification email via SendGrid
   * @param email - User's email address
   * @param name - User's name for personalization
   * @param verificationUrl - The verification URL from blink.auth.generateEmailVerificationToken()
   */
  async sendVerificationEmail(email: string, name: string, verificationUrl: string): Promise<boolean> {
    try {
      console.log(`Sending verification email to ${email} via SendGrid edge function...`)

      const response = await fetch(SENDGRID_FUNCTION_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'send-verification',
          to: email,
          toName: name,
          verificationUrl: verificationUrl
        })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        console.error('SendGrid email failed:', errorData)

        // If SendGrid not configured, fall back to blink.notifications.email
        if (errorData.code === 'SENDGRID_NOT_CONFIGURED') {
          console.log('SendGrid not configured, falling back to Blink notifications...')
          return await notifications.sendVerificationEmailFallback(email, name, verificationUrl)
        }

        return false
      }

      const result = await response.json()
      console.log('Verification email sent successfully:', result)
      return true
    } catch (error) {
      console.error('Failed to send verification email via SendGrid:', error)

      // Fallback to Blink notifications
      console.log('Falling back to Blink notifications email...')
      return await notifications.sendVerificationEmailFallback(email, name, verificationUrl)
    }
  },

  /**
   * Fallback method using Blink's built-in notifications if SendGrid fails
   */
  async sendVerificationEmailFallback(email: string, name: string, verificationUrl: string): Promise<boolean> {
    try {
      const result = await blink.notifications.email({
        to: email,
        subject: 'Verify Your Mia App Account',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a1a; color: #fff; padding: 40px;">
            <div style="text-align: center; margin-bottom: 30px;">
              <img src="https://www.mia-app.co.uk/wp/wp-content/uploads/2023/06/mia-app-logo.png" alt="Mia App" style="width: 80px; height: 80px; border-radius: 50%; border: 2px solid #d4af37;" />
            </div>
            <h1 style="color: #d4af37; text-align: center; margin-bottom: 20px;">Welcome to Mia App!</h1>
            <p style="color: #ccc; font-size: 16px; line-height: 1.6; text-align: center;">
              Hi ${name || 'there'},<br><br>
              Thank you for registering. Please verify your email address to complete your registration.
            </p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${verificationUrl}" 
                 style="background: linear-gradient(135deg, #d4af37, #b8960c); 
                        color: #1a1a1a; 
                        padding: 16px 40px; 
                        text-decoration: none; 
                        border-radius: 8px; 
                        font-weight: bold;
                        font-size: 16px;
                        display: inline-block;">
                Verify My Email
              </a>
            </div>
            <p style="font-size: 13px; color: #888; text-align: center;">
              This link expires in 24 hours. If you didn't create an account, you can ignore this email.
            </p>
            <hr style="border: none; border-top: 1px solid #333; margin: 30px 0;" />
            <p style="font-size: 12px; color: #666; text-align: center;">
              © ${new Date().getFullYear()} Mia App. All rights reserved.<br/>
              Premium services for discerning clients.
            </p>
          </div>
        `,
        text: `Welcome to Mia App, ${name || 'there'}!\n\nPlease verify your email by clicking this link: ${verificationUrl}\n\nThis link expires in 24 hours.\n\n© ${new Date().getFullYear()} Mia App`
      })

      return result.success || false
    } catch (error) {
      console.error('Fallback email also failed:', error)
      return false
    }
  },

  async sendNewRequestEmail(providerEmail: string, requestTitle: string, customerName: string) {
    try {
      await blink.notifications.email({
        to: providerEmail,
        subject: `New Service Request: ${requestTitle}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">New Service Request</h2>
            <p>Hello,</p>
            <p>You have received a new service request from <strong>${customerName}</strong>.</p>
            <div style="background: #f5f5f5; padding: 20px; margin: 20px 0; border-radius: 8px;">
              <h3 style="margin-top: 0;">${requestTitle}</h3>
              <p>Please log in to your dashboard to view details and submit a quote.</p>
            </div>
            <p><a href="${window.location.origin}/provider/dashboard">Go to Dashboard</a></p>
          </div>
        `,
        text: `New Service Request from ${customerName}: ${requestTitle}. Log in to your dashboard to view details.`
      })
    } catch (error) {
      console.error('Failed to send new request email:', error)
    }
  },

  async sendQuoteSubmittedEmail(customerEmail: string, requestTitle: string, providerName: string, amount: number) {
    try {
      await blink.notifications.email({
        to: customerEmail,
        subject: `New Quote: ${requestTitle}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">New Quote Received</h2>
            <p>Hello,</p>
            <p><strong>${providerName}</strong> has submitted a quote for your request: <strong>${requestTitle}</strong>.</p>
            <div style="background: #f5f5f5; padding: 20px; margin: 20px 0; border-radius: 8px;">
              <h3 style="margin-top: 0;">Quote Amount: £${amount}</h3>
              <p>Please log in to your dashboard to view the full quote and accept it.</p>
            </div>
            <p><a href="${window.location.origin}/customer/dashboard">Go to Dashboard</a></p>
          </div>
        `,
        text: `New Quote from ${providerName} for ${requestTitle}: £${amount}. Log in to your dashboard to view details.`
      })
    } catch (error) {
      console.error('Failed to send quote email:', error)
    }
  },

  async sendBookingConfirmedEmail(providerEmail: string, bookingId: string, customerName: string) {
    try {
      await blink.notifications.email({
        to: providerEmail,
        subject: `Booking Confirmed: #${bookingId.slice(-8)}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Booking Confirmed</h2>
            <p>Hello,</p>
            <p>Your quote has been accepted by <strong>${customerName}</strong>.</p>
            <div style="background: #f5f5f5; padding: 20px; margin: 20px 0; border-radius: 8px;">
              <h3 style="margin-top: 0;">Booking #${bookingId.slice(-8)}</h3>
              <p>The customer has confirmed the booking. Please wait for payment completion or invoice settlement.</p>
            </div>
            <p><a href="${window.location.origin}/provider/dashboard">Go to Dashboard</a></p>
          </div>
        `,
        text: `Booking Confirmed by ${customerName}. Booking #${bookingId.slice(-8)}. Log in to your dashboard for details.`
      })
    } catch (error) {
      console.error('Failed to send booking confirmation email:', error)
    }
  },

  async sendPaymentReceivedEmail(providerEmail: string, bookingId: string, amount: number) {
    try {
      await blink.notifications.email({
        to: providerEmail,
        subject: `Payment Received: Booking #${bookingId.slice(-8)}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Payment Received</h2>
            <p>Hello,</p>
            <p>Payment has been received for booking <strong>#${bookingId.slice(-8)}</strong>.</p>
            <div style="background: #e6fffa; padding: 20px; margin: 20px 0; border-radius: 8px; border-left: 4px solid #38b2ac;">
              <h3 style="margin-top: 0;">Amount: £${amount}</h3>
              <p>The service is now fully paid and confirmed.</p>
            </div>
            <p><a href="${window.location.origin}/provider/dashboard">Go to Dashboard</a></p>
          </div>
        `,
        text: `Payment Received for Booking #${bookingId.slice(-8)}: £${amount}.`
      })
    } catch (error) {
      console.error('Failed to send payment received email:', error)
    }
  },

  async sendQuoteDeclinedEmail(providerEmail: string, requestTitle: string, customerName: string) {
    try {
      await blink.notifications.email({
        to: providerEmail,
        subject: `Quote Declined: ${requestTitle}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Quote Declined</h2>
            <p>Hello,</p>
            <p>Your quote for <strong>${requestTitle}</strong> has been declined by <strong>${customerName}</strong>.</p>
            <div style="background: #fff5f5; padding: 20px; margin: 20px 0; border-radius: 8px; border-left: 4px solid #f56565;">
              <p style="margin: 0;">The customer has chosen not to proceed with this quote.</p>
            </div>
            <p><a href="${window.location.origin}/provider/dashboard">Go to Dashboard</a></p>
          </div>
        `,
        text: `Quote Declined for ${requestTitle} by ${customerName}.`
      })
    } catch (error) {
      console.error('Failed to send quote declined email:', error)
    }
  }
}