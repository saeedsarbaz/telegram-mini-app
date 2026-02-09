const axios = require('axios');

// Configure axios to use proxy for external API calls
const axiosInstance = axios.create({
  proxy: {
    protocol: 'http',
    host: '204.9.38.239',
    port: 6560,
    auth: {
      username: 'citswmic',
      password: 'epihmza9ixz7'
    }
  },
  timeout: 30000 // 30 second timeout
});

/**
 * SMS Provider Configuration
 * You can switch between different SMS providers by changing the implementation
 */

// Twilio SMS Provider - Removed (using Kavenegar instead)

// Kavenegar Verification Service (Iranian OTP provider)
async function sendSMSWithKavenegarVerification(phoneNumber, code) {
  try {
    const apiKey = process.env.KAVENEGAR_API_KEY;
    const template = process.env.KAVENEGAR_TEMPLATE || '574365'; // Your verified template ID

    if (!apiKey) {
      throw new Error('Kavenegar API key not configured');
    }

    const url = `https://api.kavenegar.com/v1/${apiKey}/verify/lookup.json`;

    const response = await axiosInstance.post(url, {
      receptor: phoneNumber,
      token: code,
      template: template
    });

    if (response.data.return.status === 200) {
      return {
        success: true,
        messageId: response.data.entries[0].messageid,
        status: 'sent',
        message: response.data.entries[0].message
      };
    } else {
      throw new Error(`Kavenegar verification error: ${response.data.return.message}`);
    }

  } catch (error) {
    console.error('Kavenegar Verification Error:', error);
    return {
      success: false,
      error: error.response?.data?.return?.message || error.message
    };
  }
}

// Kavenegar Lookup SMS (correct implementation according to documentation)
async function sendSMSWithKavenegarLookup(phoneNumber, message) {
  try {
    const apiKey = process.env.KAVENEGAR_API_KEY;

    if (!apiKey) {
      throw new Error('Kavenegar API key not configured');
    }

    // Extract verification code from message (assuming format: "کد تایید پینار: 123456")
    const codeMatch = message.match(/(\d{6})/);
    if (!codeMatch) {
      throw new Error('Invalid message format for lookup');
    }

    const code = codeMatch[1];

    // Convert phone number to Iranian format for Kavenegar API
    // According to working example: use 09xxxxxxxxx format directly
    let iranianNumber = phoneNumber;
    if (iranianNumber.startsWith('00989') && iranianNumber.length === 14) {
      // International format: 00989xxxxxxxxx -> 09xxxxxxxxx
      iranianNumber = '0' + iranianNumber.substring(4);
    } else if (iranianNumber.startsWith('989') && iranianNumber.length === 12) {
      // Country code format: 989xxxxxxxxx -> 09xxxxxxxxx
      iranianNumber = '0' + iranianNumber.substring(2);
    } else if (iranianNumber.startsWith('09') && iranianNumber.length === 11) {
      // Already in correct Iranian format
      iranianNumber = iranianNumber;
    }

    // Build URL with query parameters exactly like the working example
    const template = process.env.KAVENEGAR_TEMPLATE || 'Verify';
    const fullUrl = `https://api.kavenegar.com/v1/${apiKey}/verify/lookup.json?receptor=${iranianNumber}&token=${code}&template=${template}`;

    // Log SMS sending for monitoring (can be removed in production)
    console.log(`SMS sent to: ${iranianNumber}`);

    // Use GET method with query parameters (exactly like working example)
    const response = await axiosInstance.get(fullUrl);

    // Log only essential information in production
    if (response.data.return.status !== 200) {
      console.error('Kavenegar API Error:', response.data.return.message);
    }

    if (response.data.return.status === 200) {
      return {
        success: true,
        messageId: response.data.entries ? response.data.entries[0].messageid : 'lookup-sent',
        status: 'sent',
        message: `Verification code ${code} sent via lookup`
      };
    } else {
      throw new Error(`Kavenegar lookup error: ${response.data.return.message}`);
    }

  } catch (error) {
    console.error('SMS sending failed:', error.message);
    return {
      success: false,
      error: error.response?.data?.return?.message || error.message
    };
  }
}

// Iranian SMS Provider (Kavenegar, SMSIR, etc.)
async function sendSMSWithKavenegar(phoneNumber, message) {
  try {
    const apiKey = process.env.KAVENEGAR_API_KEY;
    const sender = process.env.KAVENEGAR_SENDER || '10004346';

    if (!apiKey) {
      throw new Error('Kavenegar API key not configured');
    }

    const url = `https://api.kavenegar.com/v1/${apiKey}/sms/send.json`;
    
    const response = await axiosInstance.post(url, {
      receptor: phoneNumber,
      sender: sender,
      message: message
    });

    if (response.data.return.status === 200) {
      return {
        success: true,
        messageId: response.data.entries[0].messageid,
        status: response.data.entries[0].status
      };
    } else {
      throw new Error(`Kavenegar error: ${response.data.return.message}`);
    }

  } catch (error) {
    console.error('Kavenegar SMS Error:', error);
    return {
      success: false,
      error: error.response?.data?.return?.message || error.message
    };
  }
}

// SMS.ir Provider
async function sendSMSWithSMSIR(phoneNumber, message) {
  try {
    const apiKey = process.env.SMSIR_API_KEY;
    const lineNumber = process.env.SMSIR_LINE_NUMBER || '30007732';

    if (!apiKey) {
      throw new Error('SMS.ir API key not configured');
    }

    const url = 'https://api.sms.ir/v1/send';
    
    const response = await axiosInstance.post(url, {
      lineNumber: lineNumber,
      mobile: phoneNumber,
      message: message
    }, {
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json'
      }
    });

    if (response.data.status === 1) {
      return {
        success: true,
        messageId: response.data.data.messageId,
        status: 'sent'
      };
    } else {
      throw new Error(`SMS.ir error: ${response.data.message}`);
    }

  } catch (error) {
    console.error('SMS.ir Error:', error);
    return {
      success: false,
      error: error.response?.data?.message || error.message
    };
  }
}

// Mock SMS for development
async function sendSMSMock(phoneNumber, message) {
  console.log(`📱 Mock SMS to ${phoneNumber}: ${message}`);
  
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  return {
    success: true,
    messageId: `mock_${Date.now()}`,
    status: 'delivered'
  };
}

/**
 * Main SMS sending function
 * Automatically chooses the best available provider
 */
async function sendSMS(phoneNumber, message) {
  try {
    // Validate and normalize phone number
    if (!phoneNumber) {
      throw new Error('Phone number is required');
    }

    // Clean phone number
    let cleanPhoneNumber = phoneNumber.replace(/\D/g, '');

    // Convert to Iranian format for Kavenegar (09xxxxxxxxx)
    if (cleanPhoneNumber.startsWith('98') && cleanPhoneNumber.length === 12) {
      // 989xxxxxxxxx -> 09xxxxxxxxx
      cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
    } else if (cleanPhoneNumber.startsWith('9') && cleanPhoneNumber.length === 10) {
      // 9xxxxxxxxx -> 09xxxxxxxxx
      cleanPhoneNumber = '0' + cleanPhoneNumber;
    } else if (cleanPhoneNumber.startsWith('09') && cleanPhoneNumber.length === 11) {
      // Already in correct format
      cleanPhoneNumber = cleanPhoneNumber;
    } else {
      throw new Error('Invalid phone number format for SMS');
    }

    // Final validation
    if (!cleanPhoneNumber.match(/^09\d{9}$/)) {
      throw new Error('Phone number must be in Iranian format: 09xxxxxxxxx');
    }

    // Use the cleaned phone number
    phoneNumber = cleanPhoneNumber;

    // Choose SMS provider based on environment and available credentials
    let result;

    if (process.env.NODE_ENV === 'development') {
      // Use mock in development
      result = await sendSMSMock(phoneNumber, message);
    } else if (process.env.KAVENEGAR_API_KEY) {
      // Prefer Kavenegar lookup for Iranian numbers (better for verification codes)
      result = await sendSMSWithKavenegarLookup(phoneNumber, message);
    } else if (process.env.SMSIR_API_KEY) {
      // Use SMS.ir as alternative
      result = await sendSMSWithSMSIR(phoneNumber, message);
    } else {
      // No SMS provider configured
      throw new Error('No SMS provider configured');
    }

    // Log the result
    if (result.success) {
      console.log(`✅ SMS sent successfully to ${phoneNumber} (ID: ${result.messageId})`);
    } else {
      console.error(`❌ SMS failed to ${phoneNumber}: ${result.error}`);
    }

    return result;

  } catch (error) {
    console.error('SMS Error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Send verification code SMS with template
 */
async function sendVerificationCode(phoneNumber, code) {
  try {
    // Normalize phone number first
    let cleanPhoneNumber = phoneNumber.replace(/\D/g, '');

    // Convert to Iranian format for Kavenegar (09xxxxxxxxx)
    if (cleanPhoneNumber.startsWith('98') && cleanPhoneNumber.length === 12) {
      cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
    } else if (cleanPhoneNumber.startsWith('9') && cleanPhoneNumber.length === 10) {
      cleanPhoneNumber = '0' + cleanPhoneNumber;
    } else if (cleanPhoneNumber.startsWith('09') && cleanPhoneNumber.length === 11) {
      cleanPhoneNumber = cleanPhoneNumber;
    }

    phoneNumber = cleanPhoneNumber;

    // Use Kavenegar verification service if available (highest priority)
    if (process.env.KAVENEGAR_API_KEY && process.env.NODE_ENV !== 'development') {
      console.log(`🔐 Using Kavenegar verification service for ${phoneNumber}`);
      return await sendSMSWithKavenegarVerification(phoneNumber, code);
    }

    // Fallback to regular SMS or mock
    const message = `کد تایید پینار آنلاین شاپ: ${code}\nاین کد تا 5 دقیقه معتبر است.`;
    return await sendSMS(phoneNumber, message);

  } catch (error) {
    console.error('Verification code sending error:', error);
    // Fallback to regular SMS
    const message = `کد تایید پینار آنلاین شاپ: ${code}\nاین کد تا 5 دقیقه معتبر است.`;
    return await sendSMS(phoneNumber, message);
  }
}

/**
 * Send order status update SMS
 */
async function sendOrderUpdate(phoneNumber, orderNumber, status, trackingNumber = null) {
  let message = `پینار آنلاین شاپ\nسفارش ${orderNumber}\nوضعیت: ${status}`;
  
  if (trackingNumber) {
    message += `\nکد رهگیری: ${trackingNumber}`;
  }
  
  return await sendSMS(phoneNumber, message);
}

/**
 * Send delivery notification SMS
 */
async function sendDeliveryNotification(phoneNumber, orderNumber) {
  const message = `پینار آنلاین شاپ\nسفارش ${orderNumber} با موفقیت تحویل داده شد.\nاز خرید شما متشکریم.`;
  return await sendSMS(phoneNumber, message);
}

/**
 * Get SMS provider status
 */
function getSMSProviderStatus() {
  const providers = [];
  
  if (process.env.KAVENEGAR_API_KEY) {
    providers.push({ name: 'Kavenegar', configured: true, priority: 1 });
  }
  
  if (process.env.SMSIR_API_KEY) {
    providers.push({ name: 'SMS.ir', configured: true, priority: 2 });
  }
  
  // Twilio removed - using Kavenegar as primary provider
  
  if (providers.length === 0) {
    providers.push({ name: 'Mock', configured: true, priority: 999 });
  }
  
  return {
    availableProviders: providers,
    activeProvider: providers[0]?.name || 'None',
    isDevelopment: process.env.NODE_ENV === 'development'
  };
}

module.exports = {
  sendSMS,
  sendSMSWithKavenegarVerification,
  sendVerificationCode,
  sendOrderUpdate,
  sendDeliveryNotification,
  getSMSProviderStatus
};

