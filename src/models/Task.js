import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['office', 'household', 'personal', 'health'],
      required: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    estimatedMinutes: { type: Number, required: true, min: 5, default: 30 },
    actualMinutes: { type: Number, default: null },
    scheduledFor: { type: Date, required: true },
    isFlexible: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'postponed'],
      default: 'pending',
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Task', taskSchema);