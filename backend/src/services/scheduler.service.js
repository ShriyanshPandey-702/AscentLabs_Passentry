import { findExpiredPendingBookings } from "../repository/booking.repository.js";
import { expireBookingService } from "./booking.service.js";

const DEFAULT_INTERVAL_MS = 60 * 1000;
const DEFAULT_BATCH_SIZE = 50;

let activeTimer = null;
let schedulerRunning = false;

/**
 * Expire one batch of overdue pending bookings using the existing expireBookingService().
 * Safe to invoke concurrently across multiple backend instances:
 * race rejections (400/409 when another instance, cancel, or payment won) are treated as skipped.
 */
const expireOverdueBookingsBatch = async ({
    batchSize = DEFAULT_BATCH_SIZE,
    now = new Date()
} = {}) => {
    const overdueBookings = await findExpiredPendingBookings(batchSize, now);

    const summary = {
        found: overdueBookings.length,
        expired: 0,
        skipped: 0,
        failed: 0
    };

    for (const item of overdueBookings) {
        try {
            await expireBookingService(item.bookingId);
            summary.expired += 1;
        } catch (error) {
            if (error?.statusCode === 400 || error?.statusCode === 409 || error?.statusCode === 404) {
                summary.skipped += 1;
            } else {
                summary.failed += 1;
                console.error("Booking expiry scheduler failed for booking:", {
                    bookingId: item.bookingId,
                    message: error?.message || "Unknown error"
                });
            }
        }
    }

    return summary;
};

/**
 * Start a non-blocking, non-overlapping background loop that periodically expires
 * pending bookings past their 10-minute payment window.
 */
const startBookingExpiryScheduler = ({
    intervalMs = Number(process.env.BOOKING_EXPIRY_CHECK_INTERVAL_MS) || DEFAULT_INTERVAL_MS,
    batchSize = DEFAULT_BATCH_SIZE,
    runOnStart = true
} = {}) => {
    if (schedulerRunning) {
        return stopBookingExpiryScheduler;
    }

    schedulerRunning = true;

    const scheduleNext = (delayMs) => {
        if (!schedulerRunning) {
            return;
        }

        activeTimer = setTimeout(async () => {
            try {
                await expireOverdueBookingsBatch({ batchSize });
            } catch (error) {
                console.error("Booking expiry scheduler sweep failed:", {
                    message: error?.message || "Unknown error"
                });
            } finally {
                if (schedulerRunning) {
                    scheduleNext(intervalMs);
                }
            }
        }, delayMs);

        if (typeof activeTimer.unref === "function") {
            activeTimer.unref();
        }
    };

    scheduleNext(runOnStart ? 2000 : intervalMs);

    return stopBookingExpiryScheduler;
};

const stopBookingExpiryScheduler = () => {
    schedulerRunning = false;

    if (activeTimer) {
        clearTimeout(activeTimer);
        activeTimer = null;
    }
};

export {
    expireOverdueBookingsBatch,
    startBookingExpiryScheduler,
    stopBookingExpiryScheduler
};
