import crypto from 'crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import otpChallengeModel from '../models/otpChallenge.model.js';
import {
    sendEmailCode, smsConfigured, startSmsVerification, checkSmsVerification, printSmsCode,
} from './notify.service.js';

export const CODE_TTL_MS = 10 * 60 * 1000;   // codes work for 10 minutes
export const RESEND_COOLDOWN_MS = 30 * 1000; // wait 30s between sends
export const MAX_ATTEMPTS = 5;               // wrong guesses before the code is thrown away
export const MAX_SENDS = 5;                  // sends per challenge
export const MAX_CHALLENGES_PER_DESTINATION = 5; // new challenges per address/number per 15 min

// ---------- identifiers ----------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(value = '') {
    const email = String(value).trim().toLowerCase();
    return EMAIL_RE.test(email) && email.length <= 50 ? email : null;
}

// Numbers without a country code are treated as Indian (+91)
export function normalizePhone(value = '') {
    const parsed = parsePhoneNumberFromString(String(value).trim(), 'IN');
    return parsed && parsed.isValid() ? parsed.number : null; // E.164
}

export function maskDestination(channel, destination) {
    if (channel === 'email') {
        const [ local, domain ] = destination.split('@');
        return `${local.slice(0, 2)}${'•'.repeat(Math.max(1, local.length - 2))}@${domain}`;
    }
    return `${destination.slice(0, 3)} •••• ••${destination.slice(-4)}`;
}

// ---------- codes ----------
const hashCode = (code) =>
    crypto.createHmac('sha256', process.env.JWT_SECRET || 'chatsphere').update(code).digest('hex');

const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

function sameHash(a, b) {
    const x = Buffer.from(a || '', 'hex');
    const y = Buffer.from(b || '', 'hex');
    return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

async function deliver(challenge) {
    if (challenge.channel === 'sms' && challenge.provider === 'twilio') {
        await startSmsVerification(challenge.destination);
        return;
    }
    const code = newCode();
    challenge.codeHash = hashCode(code);
    if (challenge.channel === 'email') await sendEmailCode(challenge.destination, code, challenge.purpose);
    else printSmsCode(challenge.destination, code);
}

export class OtpError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
}

export async function createChallenge({ purpose, channel, destination, user = null, payload, send = true }) {
    const since = new Date(Date.now() - 15 * 60 * 1000);
    const recent = await otpChallengeModel.countDocuments({ destination, createdAt: { $gte: since } });
    if (recent >= MAX_CHALLENGES_PER_DESTINATION) {
        throw new OtpError('Too many codes requested for this address. Try again in 15 minutes.', 429);
    }

    const challenge = new otpChallengeModel({
        purpose, channel, destination, user, payload,
        provider: channel === 'sms' && smsConfigured() ? 'twilio' : 'local',
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
    });

    if (send) {
        try {
            await deliver(challenge);
        } catch (err) {
            console.error('Code delivery failed:', err.message);
            throw new OtpError(`We couldn’t send the code. ${channel === 'sms' ? 'Check the phone number' : 'Check the email address'} and try again.`, 502);
        }
    }
    await challenge.save();
    return challenge;
}

export async function resendChallenge(challenge) {
    const wait = RESEND_COOLDOWN_MS - (Date.now() - challenge.lastSentAt.getTime());
    if (wait > 0) throw new OtpError(`Please wait ${Math.ceil(wait / 1000)} seconds before asking for a new code.`, 429);
    if (challenge.sendCount >= MAX_SENDS) throw new OtpError('That’s the most codes we can send. Start again in a few minutes.', 429);

    if (challenge.user || challenge.purpose !== 'reset') {
        try {
            await deliver(challenge);
        } catch (err) {
            console.error('Code delivery failed:', err.message);
            throw new OtpError('We couldn’t send a new code. Try again shortly.', 502);
        }
    }
    challenge.sendCount += 1;
    challenge.lastSentAt = new Date();
    challenge.attempts = 0;
    challenge.expiresAt = new Date(Date.now() + CODE_TTL_MS);
    await challenge.save();
}

export async function loadChallenge(id) {
    if (!id || !/^[a-f0-9]{24}$/i.test(String(id))) throw new OtpError('This code has expired. Start again.', 410);
    const challenge = await otpChallengeModel.findById(id);
    if (!challenge || challenge.expiresAt < new Date()) {
        if (challenge) await challenge.deleteOne();
        throw new OtpError('This code has expired. Start again.', 410);
    }
    return challenge;
}

// Throws an OtpError when the code is wrong; deletes nothing on success (caller decides)
export async function checkChallengeCode(challenge, code) {
    const clean = String(code || '').replace(/\D/g, '');
    if (clean.length !== 6) throw new OtpError('Enter the 6-digit code.');

    let ok = false;
    if (challenge.purpose === 'reset' && !challenge.user) {
        ok = false; // no account behind this request: no code can match
    } else if (challenge.provider === 'twilio') {
        ok = await checkSmsVerification(challenge.destination, clean);
    } else {
        ok = sameHash(hashCode(clean), challenge.codeHash);
    }

    if (!ok) {
        challenge.attempts += 1;
        if (challenge.attempts >= MAX_ATTEMPTS) {
            await challenge.deleteOne();
            throw new OtpError('Too many wrong codes. Start again to get a new one.', 429);
        }
        await challenge.save();
        const left = MAX_ATTEMPTS - challenge.attempts;
        throw new OtpError(`That code isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
    }
}

export function describeChallenge(challenge) {
    return {
        challengeId: String(challenge._id),
        channel: challenge.channel,
        destination: maskDestination(challenge.channel, challenge.destination),
        resendIn: Math.max(0, Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - challenge.lastSentAt.getTime())) / 1000)),
        expiresAt: challenge.expiresAt,
    };
}
