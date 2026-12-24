import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const authorizedRoles = (...allowedRoles) => {
    return asyncHandler(async(req, res, next) => {
        if(!req.user){
            throw new ApiError(401, "Unauthorized");
        }

        if(!allowedRoles.includes(req.user.role)){
            throw new ApiError(403, "Forbidden");
        }

        next();
    })
};

export default authorizedRoles;