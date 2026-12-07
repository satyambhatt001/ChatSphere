import mongoose from 'mongoose';

const directMessageSchema = new mongoose.Schema({
    connection: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'connection',
        required: true,
        index: true,
    },
    // Plain values so AI replies (sender _id "ai") fit too
    sender: {
        _id: { type: String, required: true },
        name: { type: String },
        email: { type: String },
    },
    message: { type: String, required: true },
}, { timestamps: true });

const DirectMessage = mongoose.model('directMessage', directMessageSchema);

export default DirectMessage;
