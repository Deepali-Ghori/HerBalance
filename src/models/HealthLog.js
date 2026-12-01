import mongoose from 'mongoose';

const healthLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    sleepHours: { type: Number, default: null },
    waterGlasses: { type: Number, default: 0 },
    meTimeMinutes: { type: Number, default: 0 },
    mood: {
      type: String,
      enum: ['energized', 'calm', 'okay', 'tired', 'stressed', 'overwhelmed'],
      default: 'okay',
    },
    stressLevel: { type: Number, min: 1, max: 10, default: 5 },
    periodFlow: {
      type: String,
      enum: ['none', 'spotting', 'light', 'medium', 'heavy'],
      default: 'none',
    },
    mealsNote: { type: String, default: '' },
    journalEntry: { type: String, default: '' },
  },
  { timestamps: true }
);

healthLogSchema.index({ user: 1, date: 1 }, { unique: true });

export default mongoose.model('HealthLog', healthLogSchema);