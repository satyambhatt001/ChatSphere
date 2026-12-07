import mongoose from 'mongoose';

// A chat request between two users. Once accepted it is their 1-to-1 chat.
const connectionSchema = new mongoose.Schema({
    requester: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    // Sorted "idA:idB" so the same two people can only have one connection
    pairKey: { type: String, required: true, unique: true },
    status: { type: String, enum: [ 'pending', 'accepted' ], default: 'pending', index: true },
    lastMessageAt: { type: Date },
}, { timestamps: true });

connectionSchema.index({ requester: 1, status: 1 });
connectionSchema.index({ recipient: 1, status: 1 });

export function pairKeyOf(a, b) {
    return [ String(a), String(b) ].sort().join(':');
}

const Connection = mongoose.model('connection', connectionSchema);

export default Connection;
