import multer from "multer";
import ApiError from "../utils/ApiError.js";

// Allowed image MIME types
export const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
];

export const PROFILE_IMAGE_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const EVENT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;   // 5 MB
export const EVENT_GALLERY_MAX_FILES = 10;

// Verify magic bytes match real JPEG, PNG, or WebP headers
const hasValidImageSignature = (buffer) => {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
        return false;
    }

    // JPEG: FF D8 FF
    const isJpeg =
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff;

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    const isPng =
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a;

    // WebP: RIFF....WEBP
    const isWebp =
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP";

    return isJpeg || isPng || isWebp;
};

// Configure Multer with memory storage
const storage = multer.memoryStorage();

// Validate uploaded file MIME type
const fileFilter = (req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
        return cb(
            new ApiError(400, "Only JPEG, PNG, and WebP images are allowed.")
        );
    }

    cb(null, true);
};

// Common Multer configuration
const createUpload = (maxFileSize) => {
    return multer({
        storage,
        fileFilter,
        limits: {
            fileSize: maxFileSize,
        },
    });
};

// Wrap Multer invocation so size/count/field errors return clean 400 ApiError
const wrapUpload = (multerMiddleware, { maxFileSizeMb, maxFiles } = {}) => {
    return (req, res, next) => {
        multerMiddleware(req, res, (err) => {
            if (err) {
                if (err instanceof multer.MulterError) {
                    if (err.code === "LIMIT_FILE_SIZE") {
                        return next(
                            new ApiError(
                                400,
                                `Image file is too large. Maximum allowed size is ${maxFileSizeMb || 5} MB.`
                            )
                        );
                    }
                    if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
                        return next(
                            new ApiError(
                                400,
                                maxFiles
                                    ? `Invalid upload field or too many files (maximum ${maxFiles} images allowed).`
                                    : "Invalid upload field name or unexpected file."
                            )
                        );
                    }
                    return next(new ApiError(400, err.message || "Invalid file upload."));
                }

                return next(err instanceof ApiError ? err : new ApiError(400, err.message || "File upload failed."));
            }

            const uploadedFiles = req.file
                ? [req.file]
                : Array.isArray(req.files)
                    ? req.files
                    : [];

            for (const file of uploadedFiles) {
                if (!hasValidImageSignature(file.buffer)) {
                    return next(
                        new ApiError(
                            400,
                            "Invalid or corrupted image file. Only valid JPEG, PNG, and WebP images are allowed."
                        )
                    );
                }
            }

            next();
        });
    };
};

// Profile image upload (2 MB maximum)
const profileUpload = createUpload(PROFILE_IMAGE_MAX_BYTES);

// Event image upload (5 MB maximum)
const eventUpload = createUpload(EVENT_IMAGE_MAX_BYTES);

// Upload a single profile image
export const uploadProfileImage = wrapUpload(
    profileUpload.single("avatar"),
    { maxFileSizeMb: 2 }
);

// Upload a single event banner
export const uploadEventBanner = wrapUpload(
    eventUpload.single("banner"),
    { maxFileSizeMb: 5 }
);

// Upload multiple event gallery images (maximum 10)
export const uploadEventGallery = wrapUpload(
    eventUpload.array("images", EVENT_GALLERY_MAX_FILES),
    { maxFileSizeMb: 5, maxFiles: EVENT_GALLERY_MAX_FILES }
);
