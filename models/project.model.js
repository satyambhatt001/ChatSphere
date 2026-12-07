import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema({
    name:{
        type:String,
        lowercase:true,
        required:true,
        trim:true,
        unique:[true,'Project name must be unique'],
    },
    users: [
        {
            type:mongoose.Schema.Types.ObjectId,
            ref:'user'
        }
    ],
    // Who created the project (older projects: the first member)
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user'
    },
    // People the owner removed and doesn't want added back
    blocked: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user'
        }
    ],
    fileTree:{
        type: Object,
        default:{}
    },
})

const Project=mongoose.model('project',projectSchema)

export default Project;