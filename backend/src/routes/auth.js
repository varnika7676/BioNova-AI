import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool, requireDb } from '../db/pool.js';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
  email: z.string().trim().email('Valid email address is required').max(255),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  institution: z.string().trim().max(200).optional().default(''),
  specialization: z.string().trim().max(150).optional().default('Biomedical Research'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  institution: z.string().trim().max(200).optional(),
  specialization: z.string().trim().max(150).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

function sanitizeUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    institution: row.institution,
    specialization: row.specialization,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function issueToken(userRow) {
  return jwt.sign(
    {
      sub: userRow.id,
      email: userRow.email,
      role: userRow.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

router.post('/register', requireDb, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'ValidationError',
        message: parsed.error.issues[0]?.message || 'Invalid registration data.',
      });
    }

    const { fullName, email, password, institution, specialization } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({
        error: 'EmailExists',
        message: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, institution, specialization)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [fullName, normalizedEmail, passwordHash, institution, specialization]
    );

    const user = rows[0];
    const token = issueToken(user);
    return res.status(201).json({
      message: 'Researcher account created successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', requireDb, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'ValidationError',
        message: parsed.error.issues[0]?.message || 'Email and password are required.',
      });
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [normalizedEmail]);
    if (rows.length === 0) {
      return res.status(401).json({
        error: 'InvalidCredentials',
        message: 'Invalid email or password.',
      });
    }

    const user = rows[0];
    const valid = await bcrypt.compare(parsed.data.password, user.password_hash);
    if (!valid) {
      return res.status(401).json({
        error: 'InvalidCredentials',
        message: 'Invalid email or password.',
      });
    }

    const token = issueToken(user);
    return res.json({
      message: 'Signed in successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/profile', requireDb, authenticate, async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'NotFound', message: 'User account not found.' });
    }
    return res.json({ user: sanitizeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

router.put('/profile', requireDb, authenticate, async (req, res, next) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'ValidationError',
        message: parsed.error.issues[0]?.message || 'Invalid profile update payload.',
      });
    }

    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'NotFound', message: 'User account not found.' });
    }

    const currentUser = rows[0];
    const { fullName, institution, specialization, currentPassword, newPassword } = parsed.data;
    let nextPasswordHash = currentUser.password_hash;

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          error: 'ValidationError',
          message: 'Current password is required to set a new password.',
        });
      }
      const matches = await bcrypt.compare(currentPassword, currentUser.password_hash);
      if (!matches) {
        return res.status(400).json({
          error: 'InvalidPassword',
          message: 'Current password is incorrect.',
        });
      }
      nextPasswordHash = await bcrypt.hash(newPassword, 12);
    }

    const updated = await pool.query(
      `UPDATE users
       SET full_name = $1,
           institution = $2,
           specialization = $3,
           password_hash = $4,
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        fullName ?? currentUser.full_name,
        institution ?? currentUser.institution,
        specialization ?? currentUser.specialization,
        nextPasswordHash,
        req.user.id,
      ]
    );

    return res.json({
      message: 'Profile updated successfully.',
      user: sanitizeUser(updated.rows[0]),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
