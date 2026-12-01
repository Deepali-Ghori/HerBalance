import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6 },
    lifestyle: {
      type: String,
      enum: ['working_professional', 'homemaker', 'student', 'combined'],
      default: 'combined',
    },
    preferredLanguage: {
      type: String,
      enum: ['en', 'hi', 'mr', 'ta', 'te', 'bn', 'kn', 'ml', 'gu'],
      default: 'en',
    },
    routine: {
      workStartHour: { type: Number, default: 9 },
      workEndHour: { type: Number, default: 18 },
      targetSleepHours: { type: Number, default: 7.5 },
      targetMeTimeMinutes: { type: Number, default: 60 },
    },
    familyGroup: { type: mongoose.Schema.Types.ObjectId, ref: 'FamilyGroup', default: null },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

export default mongoose.model('User', userSchema);