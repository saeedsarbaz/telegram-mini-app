const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const axios = require('axios');
const { getBiginContactByPhone, upsertBiginContact, getBiginDealsByContact,
        upsertBiginDeal, getBiginActivitiesByContact, upsertBiginActivity } = require('../models/database');
const { getContacts, getDeals, getPipelineStages, getActivities,
        getContactDetails, makeBiginApiCall, testConnection,
        getOrganizationInfo, testContactsAccess, getAccessToken } = require('../utils/bigin');

// Rate limiting for Bigin API calls
const biginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    error: 'Too many Bigin API requests, please try again later',
    message: 'تعداد درخواست‌های زیاد، لطفاً بعداً دوباره امتحان کنید'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * GET /api/begin/contact/:phoneNumber
 * Get Bigin contact information by phone number
 */
router.get('/contact/:phoneNumber', biginLimiter, async (req, res) => {
  try {
    const { phoneNumber } = req.params;

    // Normalize phone number (ensure Iranian format for database lookup)
    let cleanPhoneNumber = phoneNumber.replace(/\D/g, '');
    if (cleanPhoneNumber.startsWith('98') && cleanPhoneNumber.length === 12) {
      cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
    }

    console.log(`🔍 Looking up Bigin contact for phone: ${cleanPhoneNumber}`);

    // First check local database
    let contact = await getBiginContactByPhone(cleanPhoneNumber);

    if (!contact) {
      // If not in local DB, try to fetch from Bigin API
      console.log('📡 Contact not found locally, fetching from Bigin API...');

      try {
        // Search contacts by phone number in Bigin using Bigin-specific API
        const token = await getAccessToken();
        const searchResult = await axios.get(`https://bigin.zoho.eu/api/v1/contacts?phone=${cleanPhoneNumber}`, {
          headers: {
            'Authorization': `Zoho-oauthtoken ${token}`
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

        if (searchResult.data?.data && searchResult.data.data.length > 0) {
          const biginContact = searchResult.data.data[0];

          // Save to local database
          await upsertBiginContact(biginContact);
          contact = await getBiginContactByPhone(cleanPhoneNumber);

          console.log('✅ Contact synced from Bigin to local database');
        }
      } catch (apiError) {
        console.error('❌ Failed to fetch from Bigin API:', apiError.message);
        // Continue without throwing - we'll return null contact
      }
    }

    if (!contact) {
      return res.json({
        success: true,
        contact: null,
        message: 'Contact not found in Bigin'
      });
    }

    // Get associated deals and activities
    const [deals, activities] = await Promise.all([
      getBiginDealsByContact(contact.bigin_id),
      getBiginActivitiesByContact(contact.bigin_id, 10)
    ]);

    res.json({
      success: true,
      contact: {
        id: contact.id,
        bigin_id: contact.bigin_id,
        first_name: contact.first_name,
        last_name: contact.last_name,
        full_name: `${contact.first_name || ''} ${contact.last_name || ''}`.trim(),
        email: contact.email,
        phone: contact.phone,
        mobile: contact.mobile,
        company: contact.company,
        owner_id: contact.owner_id,
        created_time: contact.created_time,
        modified_time: contact.modified_time,
        raw_data: JSON.parse(contact.raw_data || '{}')
      },
      deals: deals.map(deal => ({
        id: deal.id,
        bigin_id: deal.bigin_id,
        deal_name: deal.deal_name,
        stage: deal.stage,
        amount: deal.amount,
        closing_date: deal.closing_date,
        contact_name: deal.contact_name,
        owner_id: deal.owner_id,
        created_time: deal.created_time,
        modified_time: deal.modified_time
      })),
      activities: activities.map(activity => ({
        id: activity.id,
        bigin_id: activity.bigin_id,
        subject: activity.subject,
        start_datetime: activity.start_datetime,
        end_datetime: activity.end_datetime,
        status: activity.status,
        type: activity.type,
        owner_id: activity.owner_id,
        created_time: activity.created_time,
        modified_time: activity.modified_time
      })),
      total_deals: deals.length,
      total_activities: activities.length
    });

  } catch (error) {
    console.error('❌ Error fetching Bigin contact:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch contact information',
      message: 'خطا در دریافت اطلاعات تماس'
    });
  }
});

/**
 * GET /api/begin/sync/contact/:phoneNumber
 * Force sync contact data from Bigin API
 */
router.get('/sync/contact/:phoneNumber', biginLimiter, async (req, res) => {
  try {
    const { phoneNumber } = req.params;

    // Normalize phone number
    let cleanPhoneNumber = phoneNumber.replace(/\D/g, '');
    if (cleanPhoneNumber.startsWith('98') && cleanPhoneNumber.length === 12) {
      cleanPhoneNumber = '0' + cleanPhoneNumber.substring(2);
    }

    console.log(`🔄 Force syncing Bigin contact for phone: ${cleanPhoneNumber}`);

    // Fetch from Bigin API using Bigin-specific endpoint
    const token = await getAccessToken();
    const searchResult = await axios.get(`https://bigin.zoho.eu/api/v1/contacts?phone=${cleanPhoneNumber}`, {
      headers: {
        'Authorization': `Zoho-oauthtoken ${token}`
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

    if (!searchResult.data?.data || searchResult.data.data.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Contact not found in Bigin',
        message: 'تماس در بیگین یافت نشد'
      });
    }

    const biginContact = searchResult.data.data[0];

    // Save to local database
    await upsertBiginContact(biginContact);

    // Get contact details with deals and activities
    const contactDetails = await getContactDetails(biginContact.id);

    // Save deals and activities to local database
    if (contactDetails.deals && contactDetails.deals.length > 0) {
      for (const deal of contactDetails.deals) {
        await upsertBiginDeal(deal);
      }
    }

    if (contactDetails.activities && contactDetails.activities.length > 0) {
      for (const activity of contactDetails.activities) {
        await upsertBiginActivity(activity);
      }
    }

    console.log('✅ Contact and related data synced successfully');

    res.json({
      success: true,
      message: 'Contact synced successfully',
      synced_data: {
        contact: true,
        deals: contactDetails.deals?.length || 0,
        activities: contactDetails.activities?.length || 0
      }
    });

  } catch (error) {
    console.error('❌ Error syncing Bigin contact:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to sync contact data',
      message: 'خطا در همگام‌سازی اطلاعات تماس'
    });
  }
});

/**
 * GET /api/begin/pipeline/stages
 * Get pipeline stages from Bigin
 */
router.get('/pipeline/stages', biginLimiter, async (req, res) => {
  try {
    console.log('📊 Fetching Bigin pipeline stages...');

    const stages = await getPipelineStages();

    res.json({
      success: true,
      stages: stages
    });

  } catch (error) {
    console.error('❌ Error fetching pipeline stages:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch pipeline stages',
      message: 'خطا در دریافت مراحل خط لوله'
    });
  }
});

/**
 * GET /api/begin/contacts
 * Get all contacts from Bigin (admin endpoint)
 */
router.get('/contacts', biginLimiter, async (req, res) => {
  try {
    const { page = 1, per_page = 10 } = req.query;

    console.log(`📋 Fetching Bigin contacts (page: ${page}, per_page: ${per_page})`);

    const result = await getContacts({ page: parseInt(page), per_page: parseInt(per_page) });

    // Optionally save contacts to local database
    if (result.data && result.data.length > 0) {
      for (const contact of result.data) {
        try {
          await upsertBiginContact(contact);
        } catch (dbError) {
          console.error('Error saving contact to DB:', dbError.message);
        }
      }
    }

    res.json({
      success: true,
      contacts: result.data || [],
      pagination: result.info || {},
      synced_count: result.data?.length || 0
    });

  } catch (error) {
    console.error('❌ Error fetching Bigin contacts:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch contacts',
      message: 'خطا در دریافت لیست تماس‌ها'
    });
  }
});

/**
 * GET /api/begin/deals
 * Get all deals from Bigin (admin endpoint)
 */
router.get('/deals', biginLimiter, async (req, res) => {
  try {
    const { page = 1, per_page = 10 } = req.query;

    console.log(`💼 Fetching Bigin deals (page: ${page}, per_page: ${per_page})`);

    const result = await getDeals({ page: parseInt(page), per_page: parseInt(per_page) });

    // Optionally save deals to local database
    if (result.data && result.data.length > 0) {
      for (const deal of result.data) {
        try {
          await upsertBiginDeal(deal);
        } catch (dbError) {
          console.error('Error saving deal to DB:', dbError.message);
        }
      }
    }

    res.json({
      success: true,
      deals: result.data || [],
      pagination: result.info || {},
      synced_count: result.data?.length || 0
    });

  } catch (error) {
    console.error('❌ Error fetching Bigin deals:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch deals',
      message: 'خطا در دریافت لیست معاملات'
    });
  }
});

/**
 * GET /api/begin/test-connection
 * Test Bigin API connection
 */
router.get('/test-connection', biginLimiter, async (req, res) => {
  try {
    console.log('🔗 Testing Bigin API connection...');

    const connectionTest = await testConnection();

    res.json({
      success: connectionTest.success,
      message: connectionTest.message || 'Connection test completed',
      hasContacts: connectionTest.hasContacts,
      totalContacts: connectionTest.totalContacts,
      error: connectionTest.error,
      details: connectionTest.details
    });

  } catch (error) {
    console.error('❌ Connection test failed:', error);
    res.status(500).json({
      success: false,
      error: 'Connection test failed',
      message: 'خطا در تست اتصال'
    });
  }
});

/**
 * GET /api/begin/test-contacts
 * Test Bigin contacts access
 */
router.get('/test-contacts', biginLimiter, async (req, res) => {
  try {
    console.log('👥 Testing Bigin contacts access...');

    const contactsTest = await testContactsAccess();

    res.json({
      success: contactsTest.success,
      hasAccess: contactsTest.hasAccess,
      count: contactsTest.count,
      error: contactsTest.error
    });

  } catch (error) {
    console.error('❌ Contacts test failed:', error);
    res.status(500).json({
      success: false,
      error: 'Contacts test failed',
      message: 'خطا در تست دسترسی به مخاطبین'
    });
  }
});

/**
 * GET /api/begin/org-info
 * Get Bigin organization information
 */
router.get('/org-info', biginLimiter, async (req, res) => {
  try {
    console.log('🏢 Fetching Bigin organization info...');

    const orgInfo = await getOrganizationInfo();

    res.json({
      success: true,
      organization: orgInfo
    });

  } catch (error) {
    console.error('❌ Failed to get organization info:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get organization info',
      message: 'خطا در دریافت اطلاعات سازمان'
    });
  }
});

module.exports = router;
