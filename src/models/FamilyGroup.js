import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  relation: { type: String, default: 'Family Member' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
});

const groceryItemSchema = new mongoose.Schema({
  item: { type: String, required: true, trim: true },
  quantity: { type: String, default: '1 unit' },
  addedBy: { type: String, default: 'User' },
  purchased: { type: Boolean, default: false },
});

const familyGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: [memberSchema],
    groceryList: [groceryItemSchema],
  },
  { timestamps: true }
);

export default mongoose.model('FamilyGroup', familyGroupSchema);