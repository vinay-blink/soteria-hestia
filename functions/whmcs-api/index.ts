const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const WHMCS_URL = Deno.env.get("WHMCS_URL");
    const WHMCS_IDENTIFIER = Deno.env.get("WHMCS_IDENTIFIER");
    const WHMCS_SECRET = Deno.env.get("WHMCS_SECRET");
    const WHMCS_ACCESS_KEY = Deno.env.get("WHMCS_ACCESS_KEY");

    if (!WHMCS_URL || !WHMCS_IDENTIFIER || !WHMCS_SECRET) {
      console.error("[WHMCS] Configuration incomplete:", {
        hasUrl: !!WHMCS_URL,
        hasIdentifier: !!WHMCS_IDENTIFIER,
        hasSecret: !!WHMCS_SECRET,
      });
      return new Response(
        JSON.stringify({ error: "WHMCS configuration is incomplete", result: "error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { action, params = {} } = await req.json();

    console.log(`[WHMCS] Action: ${action}`, JSON.stringify(params, null, 2));

    if (!action) {
      return new Response(
        JSON.stringify({ error: "Action is required", result: "error" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const formData = new URLSearchParams();
    formData.append("identifier", WHMCS_IDENTIFIER);
    formData.append("secret", WHMCS_SECRET);
    formData.append("action", action);
    formData.append("responsetype", "json");
    
    if (WHMCS_ACCESS_KEY) {
      formData.append("accesskey", WHMCS_ACCESS_KEY);
    }

    Object.entries(params).forEach(([key, value]) => {
      // Handle null/undefined values
      if (value !== null && value !== undefined) {
        formData.append(key, String(value));
      }
    });

    console.log(`[WHMCS] Calling WHMCS API: ${WHMCS_URL}`);

    const response = await fetch(WHMCS_URL, {
      method: "POST",
      body: formData,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    // Handle non-JSON responses gracefully
    const contentType = response.headers.get("content-type") || "";
    let data: any;

    if (contentType.includes("application/json")) {
      data = await response.json();
    } else {
      // Try to parse as JSON anyway, fallback to text
      const text = await response.text();
      try {
        data = JSON.parse(text);
      } catch {
        console.error(`[WHMCS] Non-JSON response for ${action}:`, text.substring(0, 500));
        return new Response(
          JSON.stringify({ 
            error: "WHMCS returned non-JSON response", 
            result: "error",
            rawResponse: text.substring(0, 200)
          }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    console.log(`[WHMCS] Response for ${action}:`, JSON.stringify(data, null, 2));

    // Return the data as-is from WHMCS
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[WHMCS] Error:", error.message, error.stack);
    return new Response(
      JSON.stringify({ 
        error: error.message || "Internal server error", 
        result: "error" 
      }), 
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
}

Deno.serve(handler);