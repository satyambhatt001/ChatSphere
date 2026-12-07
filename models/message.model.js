import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
    project: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'project',
        required: true,
        index: true,
    },
    // Stored as plain values so AI messages (sender _id "ai") fit too
    sender: {
        _id: { type: String, required: true },
        name: { type: String },
        email: { type: String },
    },
    message: {
        type: String,
        required: true,
    },
}, { timestamps: true });

const Message = mongoose.model('message', messageSchema);

export default Message;
