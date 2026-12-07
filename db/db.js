import mongoose from 'mongoose';
import userModel from '../models/user.model.js';

function connect(){
    mongoose.connect(process.env.MONGODB_URI)
    .then(()=>{
        console.log("connected to MongoDB");
        // Email became optional (phone-only accounts): rebuild indexes to match the schema
        userModel.syncIndexes()
            .catch(err => console.log('Index update failed:', err.message))
            .then(() => userModel.backfillUserCodes())
            .then(n => { if (n) console.log(`Updated ${n} existing account(s) with an ID and name`) })
            .catch(err => console.log('ID backfill failed:', err.message));
        
    })
    .catch(err =>{
        console.log(err);
    })
}
export default connect