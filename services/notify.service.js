import nodemailer from 'nodemailer';

// ---------- Email (any SMTP server; Gmail works with an app password) ----------
let transporter = null;

const smtpConfigured = () =>
    Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const brevoConfigured = () => Boolean(process.env.BREVO_API_KEY);

export const emailConfigured = () => brevoConfigured() || smtpConfigured();

// "ChatSphere <me@gmail.com>" -> { name, email }
function senderOf() {
    const raw = process.env.MAIL_FROM || process.env.SMTP_USER || '';
    const m = raw.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
    return m ? { name: m[ 1 ] || 'ChatSphere', email: m[ 2 ] } : { name: 'ChatSphere', email: raw.trim() };
}

// Brevo's HTTP API: works on hosts that block email ports (e.g. Render's free plan)
async function sendWithBrevo({ to, subject, text, html }) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'api-key': process.env.BREVO_API_KEY,
            'Content-Type': 'application/json',
            accept: 'application/json',
        },
        body: JSON.stringify({ sender: senderOf(), to: [ { email: to } ], subject, textContent: text, htmlContent: html }),
        signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Brevo error ${res.status}: ${body.slice(0, 200)}`);
    }
}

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
    reset: 'reset your ChatSphere password',
};

export async function sendEmailCode(to, code, purpose) {
    if (!emailConfigured()) {
        console.log(`\n[ChatSphere dev] Email code for ${to}: ${code}  (set BREVO_API_KEY or SMTP_* in .env to send real emails)\n`);
        return;
    }
    const action = PURPOSE_TEXT[ purpose ] || 'continue';
    const message = {
        to,
        subject: `${code} is your ChatSphere code`,
        text: `Your code to ${action} is ${code}.\n\nIt expires in 10 minutes. If you didn't ask for this, you can ignore this email; nobody can get in without the code.`,
        html: `<div style="font-family:system-ui,sans-serif;max-width:420px;color:#1A2140">
  <p>Your code to ${action} is:</p>
  <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p>
  <p style="color:#7C86A3;font-size:14px">It expires in 10 minutes. If you didn’t ask for this, you can ignore this email; nobody can get in without the code.</p>
</div>`,
    };

    if (brevoConfigured()) return sendWithBrevo(message);

    const { name, email } = senderOf();
    await getTransporter().sendMail({ ...message, from: `${name} <${email || process.env.SMTP_USER}>` });
}
