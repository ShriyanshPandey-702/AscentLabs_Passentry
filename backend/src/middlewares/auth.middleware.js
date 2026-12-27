import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const protect = asyncHandler(async(req, res, next) => {
    const token = req.cookies?.token;

    if (!token) {
        throw new ApiError(401, "Please Login First");
    }

    let decodedToken;
    try {
        decodedToken = jwt.verify(
            token,
            process.env.JWT_SECRET
        );
    } catch {
        throw new ApiError(401, "Invalid or expired token");
    }

    const user = await User.findById(decodedToken.id).select('-password');

    if (!user) {
        throw new ApiError(401, "Invalid Token");
    }

    // Attach user to request
    req.user = user;
    next();
});

export default protect;