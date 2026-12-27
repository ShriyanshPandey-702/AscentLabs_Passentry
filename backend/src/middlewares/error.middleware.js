const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode;
    let message = err.message || "Internal Server Error";

    if (!statusCode) {
        if (err.name === "MulterError" || err.name === "CastError" || err.name === "ValidationError") {
            statusCode = 400;
        } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
            statusCode = 401;
            message = "Invalid or expired token";
        } else if (err.code === 11000) {
            statusCode = 409;
            message = "Duplicate value already exists";
        } else {
            statusCode = 500;
        }
    }

    res.status(statusCode).json({
        success: false,
        message,
        error: err.errors || []
    });
};

export default errorHandler;