const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config/env');
const { ApiError } = require('../middleware/errorHandler');

function signToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), role: user.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function parseListField(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

async function register(req, res, next) {
  try {
    const { name, email, password, role, bio, skills, profilePhoto } = req.body;

    if (!name || !email || !password) {
      throw new ApiError(400, 'Name, email, and password are required.');
    }
    if (String(password).length < 6) {
      throw new ApiError(400, 'Password must be at least 6 characters long.');
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new ApiError(409, 'An account with this email already exists.');
    }

    const allowedSignupRoles = ['learner', 'creator'];
    const assignedRole = allowedSignupRoles.includes(role) ? role : 'learner';

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: String(password),
      role: assignedRole,
      bio: bio ? String(bio).trim() : '',
      skills: parseListField(skills),
      profilePhoto: profilePhoto ? String(profilePhoto).trim() : '',
    });

    const token = signToken(user);
    return res.status(201).json({
      message: 'Registration successful.',
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      throw new ApiError(400, 'Email and password are required.');
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      throw new ApiError(401, 'Invalid email or password.');
    }

    const isMatch = await user.comparePassword(String(password));
    if (!isMatch) {
      throw new ApiError(401, 'Invalid email or password.');
    }

    const token = signToken(user);
    return res.status(200).json({
      message: 'Login successful.',
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res) {
  return res.status(200).json({
    user: req.user.toSafeObject(),
  });
}

async function logout(_req, res) {
  return res.status(200).json({
    message: 'Logged out successfully.',
  });
}

module.exports = {
  register,
  login,
  me,
  logout,
};
