import ApiError from "../utils/ApiError.js";

const formatValidationErrors = (error) =>
    error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message
    }));

const validate = (schema) => {
    return (req, res, next) => {
        const result = schema.safeParse(req.body);

        if (!result.success) {
            return next(
                new ApiError(
                    400,
                    "Validation failed",
                    formatValidationErrors(result.error)
                )
            );
        }

        req.body = result.data;

        next();
    };
};

export const validateQuery = (schema) => {
    return (req, res, next) => {
        const result = schema.safeParse(req.query);

        if (!result.success) {
            return next(
                new ApiError(
                    400,
                    "Validation failed",
                    formatValidationErrors(result.error)
                )
            );
        }

        req.validatedQuery = result.data;

        next();
    };
};

export const validateParams = (schema) => {
    return (req, res, next) => {
        const result = schema.safeParse(req.params);

        if (!result.success) {
            return next(
                new ApiError(
                    400,
                    "Validation failed",
                    formatValidationErrors(result.error)
                )
            );
        }

        req.validatedParams = result.data;

        next();
    };
};

export default validate;
