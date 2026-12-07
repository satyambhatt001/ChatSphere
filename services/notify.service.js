import nodemailer from 'nodemailer';

// ---------- Email (any SMTP server; Gmail works with an app password) ----------
let transporter = null;

export const emailConfigured = () =>
    Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransporter() {
    if (!transporter) {
        const port = Number(process.env.SMTP_PORT || 465);
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port,
            secure: port === 465,
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });
    }
    return transporter;
}

const PURPOSE_TEXT = {
    signup: 'finish creating your ChatSphere account',
    login: 'log in to ChatSphere',
    reset: 'reset your ChatSphere password',
};

export async function sendEmailCode(to, code, purpose) {
    if (!emailConfigured()) {
        console.log(`\n[ChatSphere dev] Email code for ${to}: ${code}  (set SMTP_* in .env to send real emails)\n`);
        return;
    }
    const action = PURPOSE_TEXT[ purpose ] || 'continue';
    await getTransporter().sendMail({
        from: process.env.MAIL_FROM || `ChatSphere <${process.env.SMTP_USER}>`,
        to,
        subject: `${code} is your ChatSphere code`,
        text: `Your code to ${action} is ${code}.\n\nIt expires in 10 minutes. If you didn't ask for this, you can ignore this email; nobody can get in without the code.`,
        html: `<div style="font-family:system-ui,sans-serif;max-width:420px;color:#1A2140">
  <p>Your code to ${action} is:</p>
  <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p>
  <p style="color:#7C86A3;font-size:14px">It expires in 10 minutes. If you didn’t ask for this, you can ignore this email; nobody can get in without the code.</p>
</div>`,
    });
}

// ---------- SMS (Twilio Verify: Twilio creates, sends and checks the code) ----------
export const smsConfigured = () =>
    Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID);

async function twilioVerify(path, params) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const res = await fetch(`https://verify.twilio.com/v2/Services/${process.env.TWILIO_VERIFY_SERVICE_SID}/${path}`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = new Error(data.message || `Twilio error ${res.status}`);
        err.status = res.status;
        throw err;
    }
    return data;
}

export async function startSmsVerification(phone) {
    await twilioVerify('Verifications', { To: phone, Channel: 'sms' });
}

export async function checkSmsVerification(phone, code) {
    try {
        const data = await twilioVerify('VerificationCheck', { To: phone, Code: code });
        return data.status === 'approved';
    } catch (err) {
        if (err.status === 404) return false; // expired or already used
        throw err;
    }
}

export function printSmsCode(phone, code) {
    console.log(`\n[ChatSphere dev] SMS code for ${phone}: ${code}  (set TWILIO_* in .env to send real SMS)\n`);
}
