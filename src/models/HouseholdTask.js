import mongoose from 'mongoose';

const householdTaskSchema = new mongoose.Schema(
  {
    familyGroup: { type: mongoose.Schema.Types.ObjectId, ref: 'FamilyGroup', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['cooking', 'groceries', 'cleaning', 'caregiving', 'laundry', 'other'],
      default: 'other',
    },
    assignedTo: { type: String, required: true, trim: true },
    estimatedMinutes: { type: Number, default: 30 },
    recurring: {
      type: String,
      enum: ['none', 'daily', 'weekly'],
      default: 'none',
    },
    dueDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['pending', 'completed'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

export default mongoose.model('HouseholdTask', householdTaskSchema);