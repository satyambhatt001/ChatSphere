import mongoose from 'mongoose';

// One pending code check: sign-up, log-in or password reset
const otpChallengeSchema = new mongoose.Schema({
    purpose: { type: String, enum: [ 'signup', 'login', 'reset' ], required: true },
    channel: { type: String, enum: [ 'email' ], default: 'email' },
    destination: { type: String, required: true }, // email address
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user' }, // missing for sign-up (and for unknown accounts on reset)
    codeHash: { type: String },
    payload: { type: Object }, // sign-up details, kept until the code is confirmed
    attempts: { type: Number, default: 0 },
    sendCount: { type: Number, default: 1 },
    lastSentAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
}, { timestamps: true });

// MongoDB removes expired challenges automatically
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const OtpChallenge = mongoose.model('otpChallenge', otpChallengeSchema);

export default OtpChallenge;
