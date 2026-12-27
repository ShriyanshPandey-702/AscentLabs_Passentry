import transporter from "../config/mail.js";

const getFrontendBaseUrl = () => {
    const raw =
        process.env.FRONTEND_URL ||
        process.env.CLIENT_URL ||
        "http://localhost:5173";
    return raw.replace(/\/+$/, "");
};

const sendVerificationEmail = async (email, token) => {
    const verificationUrl =
        `${getFrontendBaseUrl()}/verify-email/${token}`;

    await transporter.sendMail({
        from: `"PassEntry" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Verify your PassEntry account",

        html: `
            <div>
                <h2>Welcome to PassEntry!👋</h2>

                <p>Please verify your email address.</p>

                <a href="${verificationUrl}">
                    Verify Email
                </a>

                <p>This link will expire in 15 minutes.</p>
            </div>
        `
    });
};

const sendPasswordResetEmail = async (email, token) => {

    const resetUrl =
        `${getFrontendBaseUrl()}/reset-password/${token}`;

    await transporter.sendMail({
        from: `"PassEntry" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Reset your PassEntry password",

        html: `
            <div>
                <h2>Password Reset Request</h2>

                <p>
                    We received a request to reset your password.
                </p>

                <a href="${resetUrl}">
                    Reset Password
                </a>

                <p>
                    This link will expire in 15 minutes.
                </p>

                <p>
                    If you did not request this, please ignore this email.
                </p>
            </div>
        `
    });
};

export { sendVerificationEmail, sendPasswordResetEmail };
