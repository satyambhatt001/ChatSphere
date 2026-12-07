import userModel from '../models/user.model.js';
import {
    OtpError, normalizeEmail, normalizePhone, createChallenge, resendChallenge,
    loadChallenge, checkChallengeCode, describeChallenge,
} from '../services/otp.service.js';

// "phone" in the request means the SMS channel
const channelOf = (value) => (value === 'phone' || value === 'sms' ? 'sms' : 'email');

function readIdentifier(channel, identifier) {
    if (channel === 'email') {
        const email = normalizeEmail(identifier);
        if (!email) throw new OtpError('Enter a valid email address.');
        return { field: 'email', value: email };
    }
    const phone = normalizePhone(identifier);
    if (!phone) throw new OtpError('Enter a valid phone number, with the country code if you’re outside India.');
    return { field: 'phone', value: phone };
}

function checkPassword(password) {
    const p = String(password || '');
    if (p.length < 8) throw new OtpError('Use at least 8 characters for your password.');
    if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) throw new OtpError('Use both letters and numbers in your password.');
    if (p.length > 128) throw new OtpError('That password is too long.');
    return p;
}

async function signIn(user) {
    const token = await user.generateJWT();
    const plain = user.toObject();
    delete plain.password;
    return { user: plain, token };
}

function handle(fn) {
    return async (req, res) => {
        try {
            await fn(req, res);
        } catch (err) {
            if (err instanceof OtpError) return res.status(err.status).json({ error: err.message });
            if (err?.code === 11000) return res.status(409).json({ error: 'An account with these details already exists. Log in instead.' });
            console.error(err);
            res.status(500).json({ error: 'Something went wrong. Please try again.' });
        }
    };
}

// Step 1 of sign-up: check details, send a code. The account is created only after the code is confirmed.
export const register = handle(async (req, res) => {
    const channel = channelOf(req.body.channel);
    const name = String(req.body.name || '').trim();
    if (name.length < 1 || name.length > 40) throw new OtpError('Enter your name (up to 40 characters).');
    const { field, value } = readIdentifier(channel, req.body.identifier);
    const password = checkPassword(req.body.password);

    if (await userModel.exists({ [ field ]: value })) {
        throw new OtpError(`There’s already an account with this ${field === 'email' ? 'email' : 'phone number'}. Log in instead.`, 409);
    }

    const challenge = await createChallenge({
        purpose: 'signup',
        channel,
        destination: value,
        payload: { name, [ field ]: value, passwordHash: await userModel.hashPassword(password) },
    });
    res.status(202).json(describeChallenge(challenge));
});

// Step 1 of log-in: check the password, then send a code to the same email/phone
export const login = handle(async (req, res) => {
    const channel = channelOf(req.body.channel);
    const { field, value } = readIdentifier(channel, req.body.identifier);
    const user = await userModel.findOne({ [ field ]: value }).select('+password');
    const passwordOk = user && await user.isValidPassword(String(req.body.password || ''));
    if (!passwordOk) {
        throw new OtpError(`Wrong ${field === 'email' ? 'email' : 'phone number'} or password.`, 401);
    }

    const challenge = await createChallenge({ purpose: 'login', channel, destination: value, user: user._id });
    res.status(202).json(describeChallenge(challenge));
});

// Step 2 of sign-up and log-in: confirm the code
export const verify = handle(async (req, res) => {
    const challenge = await loadChallenge(req.body.challengeId);
    if (challenge.purpose === 'reset') throw new OtpError('Use the password reset screen for this code.');
    await checkChallengeCode(challenge, req.body.code);

    const verifiedFlag = challenge.channel === 'email' ? 'emailVerified' : 'phoneVerified';
    let user;
    if (challenge.purpose === 'signup') {
        const { passwordHash, ...details } = challenge.payload;
        user = await userModel.create({ ...details, password: passwordHash, [ verifiedFlag ]: true });
    } else {
        user = await userModel.findById(challenge.user);
        if (!user) throw new OtpError('This account no longer exists.', 404);
        if (!user[ verifiedFlag ]) {
            user[ verifiedFlag ] = true;
            await user.save();
        }
    }
    await challenge.deleteOne();
    res.status(200).json(await signIn(user));
});

export const resend = handle(async (req, res) => {
    const challenge = await loadChallenge(req.body.challengeId);
    await resendChallenge(challenge);
    res.json(describeChallenge(challenge));
});

// Forgot password: always answers the same way so nobody can probe which accounts exist
export const forgot = handle(async (req, res) => {
    const channel = channelOf(req.body.channel);
    const { field, value } = readIdentifier(channel, req.body.identifier);
    const user = await userModel.findOne({ [ field ]: value });
    const challenge = await createChallenge({
        purpose: 'reset', channel, destination: value, user: user?._id || null, send: Boolean(user),
    });
    res.status(202).json(describeChallenge(challenge));
});

export const reset = handle(async (req, res) => {
    const challenge = await loadChallenge(req.body.challengeId);
    if (challenge.purpose !== 'reset') throw new OtpError('This code isn’t for a password reset.');
    const password = checkPassword(req.body.password);
    await checkChallengeCode(challenge, req.body.code);

    const user = await userModel.findById(challenge.user);
    if (!user) throw new OtpError('This account no longer exists.', 404);
    user.password = await userModel.hashPassword(password);
    user[ challenge.channel === 'email' ? 'emailVerified' : 'phoneVerified' ] = true;
    await user.save();
    await challenge.deleteOne();
    res.json(await signIn(user));
});
