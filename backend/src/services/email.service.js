import transporter from "../config/mail.js";

const getFrontendBaseUrl = () => {
    const raw =
        process.env.FRONTEND_URL ||
        process.env.CLIENT_URL ||
        "http://localhost:5173";
    return raw.replace(/\/+$/, "");
};

const sendWithResend = async ({ to, subject, html }) => {
    const apiKey = process.env.RESEND_API_KEY;
    const from =
        process.env.EMAIL_FROM || "PassEntry <onboarding@resend.dev>";

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from,
            to: [to],
            subject,
            html
        }),
        signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
        let errorMessage = `Resend API error (${response.status})`;
        try {
            const data = await response.json();
            if (data?.message) {
                errorMessage = `Resend API error (${response.status}): ${data.message}`;
            }
        } catch {
            // Ignore JSON parse errors on error response body
        }

        const error = new Error(errorMessage);
        error.code = "RESEND_ERROR";
        error.responseCode = response.status;
        throw error;
    }

    return response.json();
};

const sendEmail = async ({ to, subject, html }) => {
    if (process.env.RESEND_API_KEY) {
        return sendWithResend({ to, subject, html });
    }

    return transporter.sendMail({
        from:
            process.env.EMAIL_FROM ||
            `"PassEntry" <${process.env.EMAIL_USER}>`,
        to,
        subject,
        html
    });
};

const sendVerificationEmail = async (email, token) => {
    const verificationUrl =
        `${getFrontendBaseUrl()}/verify-email/${token}`;

    await sendEmail({
        to: email,
        subject: "Verify your PassEntry account",
        html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
                <h2 style="margin: 0 0 12px;">Welcome to PassEntry!</h2>
                <p style="margin: 0 0 20px; color: #4b5563; line-height: 1.5;">
                    Please verify your email address to activate your account and start booking events.
                </p>
                <a href="${verificationUrl}" style="display: inline-block; background: #111827; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600;">
                    Verify Email
                </a>
                <p style="margin: 20px 0 0; font-size: 13px; color: #6b7280;">
                    This link will expire in 15 minutes. If the button doesn't work, copy and paste this URL:<br />
                    <a href="${verificationUrl}" style="color: #2563eb; word-break: break-all;">${verificationUrl}</a>
                </p>
            </div>
        `
    });
};

const sendPasswordResetEmail = async (email, token) => {
    const resetUrl =
        `${getFrontendBaseUrl()}/reset-password/${token}`;

    await sendEmail({
        to: email,
        subject: "Reset your PassEntry password",
        html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
                <h2 style="margin: 0 0 12px;">Password Reset Request</h2>
                <p style="margin: 0 0 20px; color: #4b5563; line-height: 1.5;">
                    We received a request to reset your PassEntry password.
                </p>
                <a href="${resetUrl}" style="display: inline-block; background: #111827; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600;">
                    Reset Password
                </a>
                <p style="margin: 20px 0 0; font-size: 13px; color: #6b7280;">
                    This link will expire in 15 minutes. If you did not request this, you can safely ignore this email.<br />
                    <a href="${resetUrl}" style="color: #2563eb; word-break: break-all;">${resetUrl}</a>
                </p>
            </div>
        `
    });
};

export { sendVerificationEmail, sendPasswordResetEmail };
