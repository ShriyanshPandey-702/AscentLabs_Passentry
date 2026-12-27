import cloudinary, { isCloudinaryConfigured } from "../config/cloudinary.js";
import { Readable } from "node:stream";

/**
 * Upload an image buffer to Cloudinary.
 *
 * @param {Buffer} fileBuffer - Image buffer from Multer
 * @param {string} folder - Cloudinary folder
 * @returns {Promise<Object>} Uploaded image details
 */
export const uploadImageService = (fileBuffer, folder) => {
    if (!isCloudinaryConfigured()) {
        return Promise.reject(
            new Error("Cloudinary is not configured in environment variables.")
        );
    }

    if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
        return Promise.reject(
            new Error("Valid image buffer is required for upload.")
        );
    }

    if (typeof folder !== "string" || !folder.trim()) {
        return Promise.reject(
            new Error("Cloudinary target folder is required.")
        );
    }

    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: folder.trim(),
                resource_type: "image",
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                if (!result) {
                    return reject(
                        new Error("Image upload failed. No result returned.")
                    );
                }

                resolve({
                    url: result.secure_url,
                    publicId: result.public_id,
                    format: result.format,
                    width: result.width,
                    height: result.height,
                    bytes: result.bytes,
                });
            }
        );

        Readable.from(fileBuffer).pipe(uploadStream);
    });
};

/**
 * Delete an image from Cloudinary using its public ID.
 *
 * @param {string} publicId - Cloudinary public ID
 * @returns {Promise<Object>} Deletion result
 */
export const deleteImageService = async (publicId) => {
    if (!publicId) {
        throw new Error("Cloudinary public ID is required.");
    }

    if (!isCloudinaryConfigured()) {
        throw new Error("Cloudinary is not configured in environment variables.");
    }

    const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: "image",
        invalidate: true,
    });

    return result;
};
