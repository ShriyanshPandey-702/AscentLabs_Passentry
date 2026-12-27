import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";

const getEncryptionKey = () => {
    const key = process.env.TICKET_TOKEN_ENCRYPTION_KEY;

    if (!key || !/^[0-9a-fA-F]{64}$/.test(key)) {
        throw new Error(
            "TICKET_TOKEN_ENCRYPTION_KEY must be a 32-byte hexadecimal key"
        );
    }

    return Buffer.from(key, "hex");
};

export const hashTicketToken = (rawToken) => {
    if (typeof rawToken !== "string" || !rawToken.trim()) {
        throw new Error("Raw ticket token is required");
    }

    return crypto
        .createHash("sha256")
        .update(rawToken.trim())
        .digest("hex");
};

export const generateTicketToken = () => {
    // Generate a secure, unpredictable token.
    const rawToken = crypto.randomBytes(32).toString("hex");

    // Hash the token for secure verification.
    const tokenHash = hashTicketToken(rawToken);

    // Encrypt the token so it can be retrieved later for QR generation.
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(
        ALGORITHM,
        getEncryptionKey(),
        iv
    );

    let encrypted = cipher.update(rawToken, "utf8", "hex");
    encrypted += cipher.final("hex");

    const authTag = cipher.getAuthTag().toString("hex");

    // Store as iv:authTag:encryptedData
    const encryptedToken = `${iv.toString("hex")}:${authTag}:${encrypted}`;

    return {
        rawToken,
        tokenHash,
        encryptedToken,
    };
};

export const decryptTicketToken = (encryptedToken) => {
    if (typeof encryptedToken !== "string" || !encryptedToken.trim()) {
        throw new Error("Invalid encrypted ticket token");
    }

    const parts = encryptedToken.split(":");
    const [ivHex, authTagHex, encryptedData] = parts;

    if (parts.length !== 3 || !ivHex || !authTagHex || !encryptedData) {
        throw new Error("Invalid encrypted ticket token");
    }

    const iv = Buffer.from(ivHex, "hex");
    const authTag = Buffer.from(authTagHex, "hex");

    if (iv.length !== 12 || authTag.length !== 16) {
        throw new Error("Invalid encrypted ticket token");
    }

    const decipher = crypto.createDecipheriv(
        ALGORITHM,
        getEncryptionKey(),
        iv
    );

    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedData, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
};
