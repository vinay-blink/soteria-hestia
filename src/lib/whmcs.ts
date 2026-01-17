import { blink } from './blink';

const WHMCS_FUNCTION_URL = 'https://tvkman3n--whmcs-api.functions.blink.new';

/**
 * Normalize phone number to valid WHMCS format
 * WHMCS validates phone numbers strictly - must be digits only
 */
function normalizePhoneNumber(phone: string): string {
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, '');
  
  // If we have at least 10 digits, use them
  if (digits.length >= 10) {
    return digits;
  }
  
  // If less than 10 digits, pad with zeros
  if (digits.length > 0) {
    return digits.padEnd(10, '0');
  }
  
  // Fallback: use a valid 10-digit number
  return '2025551234'; // Valid US number format
}

/**
 * Extract WHMCS client ID from GetClientsDetails response
 * WHMCS returns client data in various formats depending on the API version
 */
function extractClientId(result: any): string | null {
  // Direct clientid field
  if (result.clientid) {
    return String(result.clientid);
  }
  
  // Check if result has client object
  if (result.client?.id) {
    return String(result.client.id);
  }
  
  // Check userid field (some API versions)
  if (result.userid) {
    return String(result.userid);
  }
  
  // Check clients array/object 
  if (result.clients) {
    if (Array.isArray(result.clients) && result.clients.length > 0) {
      return String(result.clients[0].id || result.clients[0].clientid);
    }
    // Handle object format
    if (typeof result.clients === 'object') {
      const keys = Object.keys(result.clients);
      if (keys.length > 0) {
        const firstClient = result.clients[keys[0]];
        if (firstClient?.id) {
          return String(firstClient.id);
        }
        // Keys might be the client IDs themselves
        return keys[0];
      }
    }
  }
  
  return null;
}

/**
 * Generate a secure random password
 */
function generateSecurePassword(): string {
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const special = '!@#$%^&*_-+=';
  
  const allChars = uppercase + lowercase + numbers + special;
  let password = '';
  
  // Ensure at least one of each type
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];
  
  // Fill the rest randomly
  for (let i = password.length; i < 16; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }
  
  // Shuffle the password
  return password.split('').sort(() => Math.random() - 0.5).join('');
}

export async function callWHMCS(action: string, params: Record<string, any> = {}) {
  try {
    const response = await fetch(WHMCS_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action, params }),
    });

    if (!response.ok) {
      throw new Error(`WHMCS API call failed: ${response.statusText}`);
    }

    const data = await response.json();
    if (data.result === 'error') {
      throw new Error(data.message || 'Unknown WHMCS error');
    }

    return data;
  } catch (error) {
    console.error('WHMCS Utility Error:', error);
    throw error;
  }
}

/**
 * Ensure a string is valid and non-empty for WHMCS
 * CRITICAL: WHMCS tblquoteitems.description column is NOT NULL
 */
function ensureValidDescription(description: string | null | undefined, fallbackIndex: number = 1): string {
  // Check if we have a valid non-empty string
  if (description && typeof description === 'string') {
    const trimmed = description.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  
  // Return a meaningful fallback
  return `Professional Service - Item ${fallbackIndex}`;
}

/**
 * Simple PHP-style serializer for WHMCS line items
 * Creates properly formatted PHP serialized arrays for WHMCS.
 * Handles UTF-8 characters correctly using byte length.
 * 
 * CRITICAL: WHMCS tblquoteitems.description column is NOT NULL
 * We must ensure a valid non-empty string is always provided.
 */
export function serializeWHMCSLineItems(items: { description?: string | null; amount: number; taxed?: boolean }[]) {
  const encodeString = (str: string) => {
    const byteLength = new TextEncoder().encode(str).length;
    return `s:${byteLength}:"${str}";`;
  };

  let result = `a:${items.length}:{`;
  
  items.forEach((item, i) => {
    // CRITICAL: Force a valid description - WHMCS DB column tblquoteitems.description is NOT NULL
    // Use the helper function for robust validation
    const description = ensureValidDescription(item.description, i + 1);
    
    const amount = (item.amount || 0).toFixed(2);
    const taxed = item.taxed ? '1' : '0';
    
    // a:5 is more robust as it includes all fields shown in the SQL error log
    result += `i:${i};a:5:{`;
    result += `s:11:"description";${encodeString(description)}`;
    result += `s:6:"amount";${encodeString(amount)}`;
    result += `s:8:"quantity";i:1;`; // Integer quantity
    result += `s:9:"unitprice";${encodeString(amount)}`;
    result += `s:5:"taxed";s:1:"${taxed}";`;
    result += `}`;
  });
  result += `}`;
  
  // Safe Base64 encoding for UTF-8 strings
  const bytes = new TextEncoder().encode(result);
  let binary = '';
  for (let j = 0; j < bytes.byteLength; j++) {
    binary += String.fromCharCode(bytes[j]);
  }
  return btoa(binary);
}

/**
 * Simple PHP-style serializer for WHMCS price overrides
 * Format: a:1:{i:0;d:10.00;}
 */
export function serializeWHMCSPriceOverrides(prices: number[]) {
  let result = `a:${prices.length}:{`;
  prices.forEach((price, i) => {
    result += `i:${i};d:${price.toFixed(2)};`;
  });
  result += `}`;
  
  // Safe Base64 encoding
  const bytes = new TextEncoder().encode(result);
  let binary = '';
  for (let j = 0; j < bytes.byteLength; j++) {
    binary += String.fromCharCode(bytes[j]);
  }
  return btoa(binary);
}

export const whmcs = {
  // System check - used to verify API connectivity
  getSystemUrl: () => callWHMCS('GetWhmcsDetails', {}),
  
  // Client management
  addClient: (clientData: {
    firstname: string;
    lastname: string;
    email: string;
    address1?: string;
    city?: string;
    state?: string;
    postcode?: string;
    country?: string;
    phonenumber?: string;
    password?: string;
  }) => {
    // Generate a secure random password if not provided
    const password = clientData.password || generateSecurePassword();
    
    // Validate and normalize phone number - WHMCS requires digits only
    let phonenumber = clientData.phonenumber?.trim() || '';
    phonenumber = normalizePhoneNumber(phonenumber);
    
    return callWHMCS('AddClient', {
      // WHMCS requires phonenumber, address1, city, state, postcode, country - provide defaults
      phonenumber: phonenumber,
      address1: clientData.address1 || 'Not provided',
      city: clientData.city || 'Not provided',
      state: clientData.state || 'Not provided',
      postcode: clientData.postcode || '00000',
      country: clientData.country || 'US',
      firstname: clientData.firstname,
      lastname: clientData.lastname,
      email: clientData.email,
      password: password,
      password2: password, // WHMCS requires password confirmation field
    });
  },

  /**
   * Get or create a WHMCS client - handles duplicate email scenarios gracefully
   * This is the RECOMMENDED way to ensure a client exists in WHMCS
   * 
   * Strategies:
   * 1. First try GetClientsDetails by email
   * 2. If not found, try GetClients search by email
   * 3. If not found, create new client
   * 4. If creation fails due to duplicate, retry lookup
   * 
   * @returns { result: 'success', clientid: string, isNew: boolean } on success
   */
  getOrCreateClient: async (clientData: {
    firstname: string;
    lastname: string;
    email: string;
    address1?: string;
    city?: string;
    state?: string;
    postcode?: string;
    country?: string;
    phonenumber?: string;
    password?: string;
  }): Promise<{ result: string; clientid: string; isNew: boolean; message?: string }> => {
    const email = clientData.email.toLowerCase().trim();
    
    console.log(`[WHMCS:getOrCreateClient] Starting for email: ${email}`);
    
    // Helper function to search for client
    const searchForClient = async (): Promise<string | null> => {
      // Method 1: GetClientsDetails with email
      try {
        console.log(`[WHMCS:getOrCreateClient] Trying GetClientsDetails for ${email}`);
        const detailsResult = await callWHMCS('GetClientsDetails', { email });
        
        if (detailsResult.result === 'success') {
          const clientId = extractClientId(detailsResult);
          if (clientId) {
            console.log(`[WHMCS:getOrCreateClient] Found via GetClientsDetails: ${clientId}`);
            return clientId;
          }
        }
      } catch (e: any) {
        console.log(`[WHMCS:getOrCreateClient] GetClientsDetails failed: ${e.message}`);
      }
      
      // Method 2: GetClients search
      try {
        console.log(`[WHMCS:getOrCreateClient] Trying GetClients search for ${email}`);
        const searchResult = await callWHMCS('GetClients', { 
          search: email, 
          limitstart: 0, 
          limitnum: 10 
        });
        
        if (searchResult.result === 'success' && searchResult.clients?.client) {
          const clients = Array.isArray(searchResult.clients.client) 
            ? searchResult.clients.client 
            : [searchResult.clients.client];
          
          // Find exact email match (case insensitive)
          const matchingClient = clients.find((c: any) => 
            c.email?.toLowerCase() === email
          );
          
          if (matchingClient?.id) {
            console.log(`[WHMCS:getOrCreateClient] Found via GetClients search: ${matchingClient.id}`);
            return String(matchingClient.id);
          }
        }
      } catch (e: any) {
        console.log(`[WHMCS:getOrCreateClient] GetClients search failed: ${e.message}`);
      }
      
      return null;
    };
    
    // Step 1: Check if client already exists
    const existingClientId = await searchForClient();
    if (existingClientId) {
      return { result: 'success', clientid: existingClientId, isNew: false };
    }
    
    console.log(`[WHMCS:getOrCreateClient] No existing client found, creating new`);
    
    // Step 2: Try to create new client
    try {
      const password = clientData.password || generateSecurePassword();
      let phonenumber = clientData.phonenumber?.trim() || '';
      phonenumber = normalizePhoneNumber(phonenumber);
      
      // Ensure names are not empty
      const firstname = clientData.firstname?.trim() || 'Customer';
      const lastname = clientData.lastname?.trim() || 'User';
      
      const createResult = await callWHMCS('AddClient', {
        phonenumber: phonenumber,
        address1: clientData.address1 || 'Not provided',
        city: clientData.city || 'Not provided',
        state: clientData.state || 'Not provided',
        postcode: clientData.postcode || '00000',
        country: clientData.country || 'US',
        firstname: firstname,
        lastname: lastname,
        email: email,
        password: password,
        password2: password,
      });
      
      if (createResult.result === 'success' && createResult.clientid) {
        console.log(`[WHMCS:getOrCreateClient] Created new client: ${createResult.clientid}`);
        return { result: 'success', clientid: String(createResult.clientid), isNew: true };
      }
      
      // If creation failed due to duplicate email, retry lookup
      const errorMessage = createResult.message?.toLowerCase() || '';
      const isDuplicateError = 
        errorMessage.includes('already exists') || 
        errorMessage.includes('duplicate') ||
        errorMessage.includes('email address is already');
      
      if (isDuplicateError) {
        console.log(`[WHMCS:getOrCreateClient] Duplicate detected, retrying lookup`);
        
        // Wait a moment then retry search
        await new Promise(resolve => setTimeout(resolve, 500));
        
        const retryClientId = await searchForClient();
        if (retryClientId) {
          return { result: 'success', clientid: retryClientId, isNew: false };
        }
      }
      
      // Return the error from WHMCS
      console.error(`[WHMCS:getOrCreateClient] Failed to create: ${createResult.message}`);
      return { 
        result: 'error', 
        clientid: '', 
        isNew: false, 
        message: createResult.message || 'Failed to create client' 
      };
    } catch (error: any) {
      console.error(`[WHMCS:getOrCreateClient] Exception: ${error.message}`);
      
      // Handle duplicate email error in exception
      const errorMessage = error.message?.toLowerCase() || '';
      const isDuplicateError = 
        errorMessage.includes('already exists') || 
        errorMessage.includes('duplicate') ||
        errorMessage.includes('email address is already');
      
      if (isDuplicateError) {
        console.log(`[WHMCS:getOrCreateClient] Duplicate in exception, retrying lookup`);
        
        const retryClientId = await searchForClient();
        if (retryClientId) {
          return { result: 'success', clientid: retryClientId, isNew: false };
        }
      }
      
      return { 
        result: 'error', 
        clientid: '', 
        isNew: false, 
        message: error.message || 'Unknown error' 
      };
    }
  },

  getClient: (email: string) => callWHMCS('GetClientsDetails', { email }),
  
  getClients: (searchterm?: string) => callWHMCS('GetClients', searchterm ? { search: searchterm, limitstart: 0, limitnum: 100 } : { limitstart: 0, limitnum: 1 }),

  updateClient: (clientid: number, clientData: any) => 
    callWHMCS('UpdateClient', { clientid, ...clientData }),

  // Get available payment methods from WHMCS
  getPaymentMethods: () => callWHMCS('GetPaymentMethods', {}),

  // Orders and Products
  addOrder: (orderData: {
    clientid: number;
    pid: string | number;
    paymentmethod?: string;
    promocode?: string;
    affid?: number;
    priceoverride?: string; // base64 encoded serialized array
    customfields?: string; // base64 encoded serialized array
  }) => callWHMCS('AddOrder', orderData),

  getProducts: (pid?: string | number) => callWHMCS('GetProducts', pid ? { pid } : {}),

  // Quotes
  createQuote: (quoteData: {
    subject: string;
    stage: 'Draft' | 'Delivered' | 'On Hold' | 'Accepted' | 'Lost' | 'Dead';
    date: string; // YYYY-MM-DD
    validuntil: string; // YYYY-MM-DD
    userid: number;
    lineitems: string; // base64 encoded serialized array
  }) => callWHMCS('CreateQuote', quoteData),

  // Tickets (optional, useful for support)
  openTicket: (ticketData: {
    clientid?: number;
    deptid: number;
    subject: string;
    message: string;
    priority?: 'Low' | 'Medium' | 'High';
    name?: string;
    email?: string;
  }) => callWHMCS('OpenTicket', ticketData),
};
