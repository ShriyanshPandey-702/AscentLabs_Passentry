import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";
import {
    startBookingExpiryScheduler,
    stopBookingExpiryScheduler
} from "./services/scheduler.service.js";

const PORT = process.env.PORT || 3000;

const server = async () => {
    try {
        await connectDB();

        const stopExpiryScheduler = startBookingExpiryScheduler();

        const httpServer = app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });

        const shutdown = () => {
            stopExpiryScheduler();
            httpServer.close(() => {
                process.exit(0);
            });
        };

        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);
    } catch (error) {
        console.error("Server failed: ", error);
        process.exit(1);
    }
};

server();
