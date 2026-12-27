import User from "../models/user.model.js";

// Create a new user
const createUser = async (userData) => {
    return await User.create(userData);
};

// Find user by email
const findUserByEmail = async (email) => {
    return await User.findOne({ email }).select("+password");
};

// Find user by ID
const findUserById = async (userId) => {
    return await User.findById(userId);
};

// Find user by ID with password hash
const findUserByIdWithPassword = async (userId) => {
    return await User.findById(userId).select("+password");
};

// Find user by email verification token
const findUserByVerificationToken = async (hashedToken) => {
    return await User.findOne({
        emailVerificationToken: hashedToken,
        emailVerificationExpires: { $gt: new Date() }
    }).select("+emailVerificationToken +emailVerificationExpires");
};

// Find user by password reset token
const findUserByResetToken = async (hashedToken) => {
    return await User.findOne({
        passwordResetToken: hashedToken,
        passwordResetExpires: { $gt: new Date() }
    }).select("+passwordResetToken +passwordResetExpires");
};

// Verify user's email
const verifyUserEmail = async (userId) => {
    return await User.findByIdAndUpdate(
        userId,
        {
            isEmailVerified: true,
            $unset: {
                emailVerificationToken: 1,
                emailVerificationExpires: 1
            }
        },
        { returnDocument: "after" }
    );
};

// Update password
const updateUserPassword = async (userId, hashedPassword) => {
    return await User.findByIdAndUpdate(
        userId,
        {
            $set: {
                password: hashedPassword
            },
            $unset: {
                passwordResetToken: 1,
                passwordResetExpires: 1
            }
        },
        { returnDocument: "after" }
    );
};

// Update user
const updateUser = async (userId, updateData) => {
    return await User.findByIdAndUpdate(
        userId,
        { $set: updateData },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};


export {
    createUser,
    findUserByEmail,
    findUserById,
    findUserByIdWithPassword,
    findUserByVerificationToken,
    findUserByResetToken,
    verifyUserEmail,
    updateUserPassword,
    updateUser
};