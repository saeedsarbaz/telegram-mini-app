const axios = require('axios');

// Bigin API Configuration
const BIGIN_CONFIG = {
  clientId: process.env.BIGIN_CLIENT_ID,
  clientSecret: process.env.BIGIN_CLIENT_SECRET,
  refreshToken: process.env.BIGIN_REFRESH_TOKEN,
  tokenUrl: process.env.BIGIN_TOKEN_URL || 'https://accounts.zoho.eu/oauth/v2/token',
  baseUrl: process.env.BIGIN_API_BASE_URL || 'https://www.zohoapis.eu/crm/v2',
  // Alternative Bigin-specific endpoints
  biginBaseUrl: process.env.BIGIN_API_BASE_URL?.includes('bigin.')
    ? process.env.BIGIN_API_BASE_URL
    : (process.env.BIGIN_BASE_URL || 'https://bigin.zoho.eu/api/v1')
};

function ensureConfig() {
  const missing = [];
  if (!BIGIN_CONFIG.clientId) missing.push('BIGIN_CLIENT_ID');
  if (!BIGIN_CONFIG.clientSecret) missing.push('BIGIN_CLIENT_SECRET');
  if (!BIGIN_CONFIG.refreshToken) missing.push('BIGIN_REFRESH_TOKEN');

  if (missing.length) {
    throw new Error(`Missing required Bigin configuration: ${missing.join(', ')}`);
  }
}

// Global access token cache
let accessToken = null;
let tokenExpiry = null;

const REQUEST_TIMEOUT = parseInt(process.env.BIGIN_TIMEOUT_MS || '30000', 10);

function buildProxyConfig() {
  const proxyUrl = process.env.BIGIN_PROXY_URL || process.env.HTTP_PROXY || process.env.http_proxy;
  if (!proxyUrl) return null;

  try {
    const parsed = new URL(proxyUrl);
    const proxyConfig = {
      protocol: parsed.protocol.replace(':', ''),
      host: parsed.hostname,
      port: parsed.port ? parseInt(parsed.port, 10) : (parsed.protocol === 'https:' ? 443 : 80)
    };

    if (parsed.username) {
      proxyConfig.auth = {
        username: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password || '')
      };
    }

    return proxyConfig;
  } catch (error) {
    console.warn('⚠️  Invalid Bigin proxy configuration:', error.message);
    return null;
  }
}

const proxyConfig = buildProxyConfig();
const defaultRequestConfig = {
  timeout: REQUEST_TIMEOUT,
  ...(proxyConfig ? { proxy: proxyConfig } : { proxy: false })
};

// Configure axios instance with optional proxy for Bigin API calls
const biginAxios = axios.create(defaultRequestConfig);

/**
 * Refresh access token using refresh token
 */
async function refreshAccessToken() {
  try {
    ensureConfig();
    console.log('🔄 Refreshing Bigin access token...');

    const response = await biginAxios.post(BIGIN_CONFIG.tokenUrl, null, {
      params: {
        client_id: BIGIN_CONFIG.clientId,
        client_secret: BIGIN_CONFIG.clientSecret,
        refresh_token: BIGIN_CONFIG.refreshToken,
        grant_type: 'refresh_token'
      }
    });

    accessToken = response.data.access_token;
    // Set expiry to 1 hour from now (tokens typically last 1 hour)
    tokenExpiry = Date.now() + (55 * 60 * 1000); // 55 minutes to be safe

    console.log('✅ Bigin access token refreshed successfully');
    return accessToken;
  } catch (error) {
    console.error('❌ Failed to refresh Bigin access token:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Get valid access token (refresh if needed)
 */
async function getAccessToken() {
  ensureConfig();
  // If we don't have a token or it's expired/expiring soon
  if (!accessToken || !tokenExpiry || Date.now() >= tokenExpiry) {
    await refreshAccessToken();
  }
  return accessToken;
}

/**
 * Make authenticated API call to Bigin
 */
async function makeBiginApiCall(endpoint, method = 'GET', data = null) {
  try {
    ensureConfig();
    const token = await getAccessToken();
    const url = `${BIGIN_CONFIG.baseUrl}${endpoint}`;

    const config = {
      method,
      url,
      headers: {
        'Authorization': `Zoho-oauthtoken ${token}`,
        'Content-Type': 'application/json'
      }
    };

    if (data && (method === 'POST' || method === 'PUT')) {
      config.data = data;
    }

    const response = await biginAxios(config);
    return response.data;
  } catch (error) {
    if (error.response?.status === 401) {
      // Token might be expired, try refreshing once
      console.log('🔄 Token expired, refreshing...');
      accessToken = null;
      tokenExpiry = null;

      const token = await getAccessToken();
      const url = `${BIGIN_CONFIG.baseUrl}${endpoint}`;

      const config = {
        method,
        url,
        headers: {
          'Authorization': `Zoho-oauthtoken ${token}`,
          'Content-Type': 'application/json'
        }
      };

      if (data && (method === 'POST' || method === 'PUT')) {
        config.data = data;
      }

      const response = await biginAxios(config);
      return response.data;
    }

    console.error('❌ Bigin API call failed:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Get all contacts from Bigin using COQL
 */
async function getContacts(params = {}) {
  try {
    ensureConfig();
    const token = await getAccessToken();

    // Build COQL query for contacts
    let query = 'SELECT id, Full_Name, Email, Mobile, Phone FROM Contacts';

    // Add WHERE clause if searching by phone
    if (params.phone) {
      query += ` WHERE Mobile = '${params.phone}' OR Phone = '${params.phone}'`;
    }

    // Add LIMIT for pagination
    const limit = params.per_page || 10;
    query += ` LIMIT ${limit}`;

    const coqlQuery = { select_query: query };

    const response = await axios.post('https://www.zohoapis.eu/bigin/v2/coql', coqlQuery, {
      ...defaultRequestConfig,
      headers: {
        'Authorization': `Zoho-oauthtoken ${token}`,
        'Content-Type': 'application/json'
      }
    });

    return {
      data: response.data?.data || [],
      info: { count: response.data?.data?.length || 0 }
    };
  } catch (error) {
    console.error('❌ Failed to get Bigin contacts:', error.message);
    throw error;
  }
}

/**
 * Get deals/pipelines from Bigin using COQL
 */
async function getDeals(params = {}) {
  try {
    ensureConfig();
    const token = await getAccessToken();

    // Build COQL query for deals/pipelines
    let query = 'SELECT id, Deal_Name, Stage, Contact_Name, Contact_Name.Full_Name, field21 FROM Pipelines';

    // Add WHERE clause if searching by order number
    if (params.orderNumber) {
      query += ` WHERE field21 = '${params.orderNumber}'`;
    }

    // Add LIMIT for pagination
    const limit = params.per_page || 10;
    query += ` LIMIT ${limit}`;

    const coqlQuery = { select_query: query };

    const response = await axios.post('https://www.zohoapis.eu/bigin/v2/coql', coqlQuery, {
      ...defaultRequestConfig,
      headers: {
        'Authorization': `Zoho-oauthtoken ${token}`,
        'Content-Type': 'application/json'
      }
    });

    return {
      data: response.data?.data || [],
      info: { count: response.data?.data?.length || 0 }
    };
  } catch (error) {
    console.error('❌ Failed to get Bigin deals:', error.message);
    throw error;
  }
}

/**
 * Get pipeline stages using COQL
 */
async function getPipelineStages() {
  try {
    ensureConfig();
    const token = await getAccessToken();

    // Query for pipeline stages
    const query = 'SELECT id, Deal_Name, Stage FROM Pipelines LIMIT 50';
    const coqlQuery = { select_query: query };

    const response = await axios.post('https://www.zohoapis.eu/bigin/v2/coql', coqlQuery, {
      headers: {
        'Authorization': `Zoho-oauthtoken ${token}`,
        'Content-Type': 'application/json'
      },
      proxy: {
        protocol: 'http',
        host: '204.9.38.239',
        port: 6560,
        auth: {
          username: 'citswmic',
          password: 'epihmza9ixz7'
        }
      },
      timeout: 30000
    });

    // Extract unique stages
    const stages = [...new Set(response.data?.data?.map(item => item.Stage).filter(Boolean))];
    return stages;
  } catch (error) {
    console.error('❌ Failed to get pipeline stages:', error.message);
    throw error;
  }
}

/**
 * Get activities/tasks for a contact
 */
async function getActivities(contactId, params = {}) {
  try {
    ensureConfig();
    const token = await getAccessToken();
    const queryParams = new URLSearchParams();

    // Add pagination
    if (params.page) queryParams.append('page', params.page);
    if (params.per_page) queryParams.append('per_page', params.per_page);

    queryParams.append('fields', 'id,subject,start_datetime,end_datetime,status,type,owner_id,created_time,modified_time');

    const response = await axios.get(`https://bigin.zoho.eu/api/v1/contacts/${contactId}/activities?${queryParams.toString()}`, {
      ...defaultRequestConfig,
      headers: {
        'Authorization': `Zoho-oauthtoken ${token}`
      }
    });

    return {
      data: response.data?.data || [],
      info: response.data?.info || {}
    };
  } catch (error) {
    console.error('❌ Failed to get activities:', error.message);
    throw error;
  }
}

/**
 * Get contact details with associated deals and activities
 */
async function getContactDetails(contactId) {
  try {
    ensureConfig();
    const token = await getAccessToken();

    const [contactResponse, dealsResponse, activitiesResponse] = await Promise.all([
      axios.get(`https://bigin.zoho.eu/api/v1/contacts/${contactId}`, {
        ...defaultRequestConfig,
        headers: { 'Authorization': `Zoho-oauthtoken ${token}` }
      }),
      axios.get(`https://bigin.zoho.eu/api/v1/contacts/${contactId}/deals`, {
        ...defaultRequestConfig,
        headers: { 'Authorization': `Zoho-oauthtoken ${token}` }
      }),
      getActivities(contactId, { per_page: 10 })
    ]);

    return {
      contact: contactResponse.data?.data?.[0] || null,
      deals: dealsResponse.data?.data || [],
      activities: activitiesResponse.data || []
    };
  } catch (error) {
    console.error('❌ Failed to get contact details:', error.message);
    throw error;
  }
}

/**
 * Test basic Bigin connectivity using COQL
 */
async function testConnection() {
  try {
    ensureConfig();
    // Test with a simple COQL query that should always work
    const token = await getAccessToken();
    const query = 'SELECT id, Full_Name FROM Contacts LIMIT 1';
    const coqlQuery = { select_query: query };

    const response = await axios.post('https://www.zohoapis.eu/bigin/v2/coql', coqlQuery, {
      ...defaultRequestConfig,
      headers: {
        'Authorization': `Zoho-oauthtoken ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const contactsFound = response.data?.data?.length || 0;

    return {
      success: true,
      hasContacts: contactsFound > 0,
      totalContacts: contactsFound,
      message: contactsFound > 0 ? `Bigin connection successful - ${contactsFound} contact(s) found` : 'Bigin connection successful - No contacts found'
    };
  } catch (error) {
    console.error('❌ Connection test failed:', error.message);
    return {
      success: false,
      error: error.message,
      details: error.response?.data
    };
  }
}

/**
 * Get basic organization info
 */
async function getOrganizationInfo() {
  try {
    ensureConfig();
    const token = await getAccessToken();

    // Try to get organization info from Bigin settings
    const response = await axios.get('https://bigin.zoho.eu/api/v1/settings', {
      ...defaultRequestConfig,
      headers: {
        'Authorization': `Zoho-oauthtoken ${token}`
      }
    });

    return {
      success: true,
      settings: response.data?.data || {},
      message: 'Organization info retrieved successfully'
    };
  } catch (error) {
    console.error('❌ Failed to get organization info:', error.message);
    throw error;
  }
}

/**
 * Simple contacts test
 */
async function testContactsAccess() {
  try {
    ensureConfig();
    const result = await getContacts({ per_page: 1 });
    return {
      success: true,
      count: result.data?.length || 0,
      hasAccess: (result.data?.length || 0) >= 0 // Even empty result means access works
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      hasAccess: false
    };
  }
}

module.exports = {
  getAccessToken,
  getContacts,
  getDeals,
  getPipelineStages,
  getActivities,
  getContactDetails,
  makeBiginApiCall,
  testConnection,
  getOrganizationInfo,
  testContactsAccess
};
