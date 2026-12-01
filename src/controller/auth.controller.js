import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';

export const registerUser = async (req, res) => {
  try {
    const { name, email, password, lifestyle, preferredLanguage, routine } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.status(400).json({ message: 'Email is already registered' });
    }

    const user = await User.create({
      name,
      email,
      password,
      lifestyle,
      preferredLanguage,
      routine,
    });

    res.status(201).json({
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        lifestyle: user.lifestyle,
        preferredLanguage: user.preferredLanguage,
        routine: user.routine,
        familyGroup: user.familyGroup,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() });

    if (!user || !(await user.matchPassword(password || ''))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.json({
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        lifestyle: user.lifestyle,
        preferredLanguage: user.preferredLanguage,
        routine: user.routine,
        familyGroup: user.familyGroup,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProfile = async (req, res) => {
  res.json({ user: req.user });
};

export const updateProfile = async (req, res) => {
  try {
    const allowedFields = ['name', 'lifestyle', 'preferredLanguage', 'routine'];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (field === 'routine' && typeof req.body.routine === 'object') {
          req.user.routine = { ...req.user.routine.toObject?.(), ...req.body.routine };
        } else {
          req.user[field] = req.body[field];
        }
      }
    }

    await req.user.save();
    res.json({ user: req.user });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};