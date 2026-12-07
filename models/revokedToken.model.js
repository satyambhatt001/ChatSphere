import mongoose from 'mongoose';
import crypto from 'crypto';

// Log-out list: tokens that must not be accepted any more.
// Stored as hashes; MongoDB deletes each entry when the token would have expired anyway.
const revokedTokenSchema = new mongoose.Schema({
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
});
revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RevokedToken = mongoose.model('revokedToken', revokedTokenSchema);

const hashOf = (token) => crypto.createHash('sha256').update(token).digest('hex');

export async function revokeToken(token, expSeconds) {
    if (!token) return;
    const expiresAt = expSeconds ? new Date(expSeconds * 1000) : new Date(Date.now() + 24 * 60 * 60 * 1000);
    await RevokedToken.updateOne({ tokenHash: hashOf(token) }, { $setOnInsert: { expiresAt } }, { upsert: true });
}

export async function isTokenRevoked(token) {
    return Boolean(await RevokedToken.exists({ tokenHash: hashOf(token) }));
}

export default RevokedToken;
