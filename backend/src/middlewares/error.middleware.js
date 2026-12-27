const errorHandler = (err, req, res, next) => {
    const statusCode =
        err.statusCode ||
        (err.name === "MulterError" ? 400 : 500);

    res.status(statusCode).json({
        success: false,
        message: err.message || "Internal Server Error",
        error: err.errors || []
    });
};

export default errorHandler;