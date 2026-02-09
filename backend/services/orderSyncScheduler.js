const cron = require('node-cron');
const {
  getAllUserPhoneNumbers,
} = require('../models/database');
const { syncOrdersForPhone } = require('./orderSyncService');
const { sleep } = require('../utils/helpers');

const DEFAULT_CRON = '*/30 * * * *';
const DEFAULT_TIMEZONE = 'Asia/Tehran';
const DEFAULT_BATCH_SIZE = parseInt(process.env.ORDER_SYNC_BATCH_SIZE || '200', 10);
const DEFAULT_DELAY_MS = parseInt(process.env.ORDER_SYNC_USER_DELAY_MS || '500', 10);

let scheduledTask = null;
let isRunning = false;

async function runScheduledSync() {
  if (isRunning) {
    console.warn('⏱️ Order sync skipped - previous run still in progress');
    return;
  }

  isRunning = true;
  const startedAt = Date.now();
  let processedUsers = 0;
  let syncedOrders = 0;
  let successCount = 0;
  let failureCount = 0;

  try {
    let offset = 0;
    const batchSize = DEFAULT_BATCH_SIZE > 0 ? DEFAULT_BATCH_SIZE : 200;

    while (true) {
      const users = await getAllUserPhoneNumbers(batchSize, offset);
      if (!users.length) {
        break;
      }

      offset += users.length;

      for (const row of users) {
        const phone = row?.phone_number;
        if (!phone) {
          continue;
        }

        processedUsers += 1;

        try {
          const result = await syncOrdersForPhone(phone, {
            trigger: 'scheduled-cron',
          });

          if (result?.success) {
            successCount += 1;
            syncedOrders += result.syncedOrders || 0;
          } else {
            failureCount += 1;
          }
        } catch (error) {
          failureCount += 1;
          console.error(`❌ Scheduled sync failed for ${phone}:`, error.message || error);
        }

        if (DEFAULT_DELAY_MS > 0) {
          await sleep(DEFAULT_DELAY_MS);
        }
      }
    }

    const duration = Date.now() - startedAt;
    console.log(`✅ Scheduled order sync completed in ${Math.round(duration / 1000)}s. Users: ${processedUsers}, Success: ${successCount}, Failures: ${failureCount}, Orders synced: ${syncedOrders}`);
  } catch (error) {
    console.error('❌ Scheduled order sync error:', error.message || error);
  } finally {
    isRunning = false;
  }
}

function startOrderSyncScheduler() {
  if (process.env.ENABLE_ORDER_SYNC_SCHEDULER === 'false') {
    console.log('⏳ Order sync scheduler disabled via configuration');
    return;
  }

  const cronExpression = process.env.ORDER_SYNC_CRON || DEFAULT_CRON;
  const timezone = process.env.ORDER_SYNC_TIMEZONE || DEFAULT_TIMEZONE;

  if (!cron.validate(cronExpression)) {
    console.error(`❌ Invalid ORDER_SYNC_CRON expression: ${cronExpression}`);
    return;
  }

  scheduledTask = cron.schedule(
    cronExpression,
    () => runScheduledSync(),
    {
      timezone,
      scheduled: true,
    }
  );

  console.log(`⏰ Scheduled Bigin order sync: cron="${cronExpression}" timezone="${timezone}"`);
  runScheduledSync().catch((error) => {
    console.error('❌ Initial scheduled sync failed:', error.message || error);
  });
}

module.exports = {
  startOrderSyncScheduler,
};
