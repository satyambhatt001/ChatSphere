import userModel from '../models/user.model.js';
import {
    OtpError, normalizeEmail, createChallenge, resendChallenge,
    loadChallenge, checkChallengeCode, describeChallenge,
} from '../services/otp.service.js';

function readEmail(value) {
    const email = normalizeEmail(value);
    if (!email) throw new OtpError('Enter a valid email address.');
    return email;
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
    const name = String(req.body.name || '').trim();
    if (name.length < 1 || name.length > 40) throw new OtpError('Enter your name (up to 40 characters).');
    const email = readEmail(req.body.email);
    const password = checkPassword(req.body.password);

    if (await userModel.exists({ email })) {
        throw new OtpError('There’s already an account with this email. Log in instead.', 409);
    }

    const challenge = await createChallenge({
        purpose: 'signup',
        destination: email,
        payload: { name, email, passwordHash: await userModel.hashPassword(password) },
    });
    res.status(202).json(describeChallenge(challenge));
});

// Log-in: email + password (the email was confirmed with a code at sign-up)
export const login = handle(async (req, res) => {
    const email = readEmail(req.body.email);
    const user = await userModel.findOne({ email }).select('+password');
    const passwordOk = user && await user.isValidPassword(String(req.body.password || ''));
    if (!passwordOk) throw new OtpError('Wrong email or password.', 401);
    res.status(200).json(await signIn(user));
});

// Step 2 of sign-up: confirm the code
export const verify = handle(async (req, res) => {
    const challenge = await loadChallenge(req.body.challengeId);
    if (challenge.purpose !== 'signup') throw new OtpError('This code isn’t for creating an account.');
    await checkChallengeCode(challenge, req.body.code);

    const { passwordHash, ...details } = challenge.payload;
    if (await userModel.exists({ email: details.email })) {
        await challenge.deleteOne();
        throw new OtpError('There’s already an account with this email. Log in instead.', 409);
    }
    const user = await userModel.create({ ...details, password: passwordHash, emailVerified: true });
    await challenge.deleteOne();
    res.status(201).json(await signIn(user));
});

export const resend = handle(async (req, res) => {
    const challenge = await loadChallenge(req.body.challengeId);
    await resendChallenge(challenge);
    res.json(describeChallenge(challenge));
});

// Forgot password: always answers the same way so nobody can probe which accounts exist
export const forgot = handle(async (req, res) => {
    const email = readEmail(req.body.email);
    const user = await userModel.findOne({ email });
    const challenge = await createChallenge({
        purpose: 'reset', destination: email, user: user?._id || null, send: Boolean(user),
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
    user.emailVerified = true;
    await user.save();
    await challenge.deleteOne();
    res.json(await signIn(user));
});
