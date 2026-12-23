import express from 'express';
import {
  register,
  setupFirstAdmin,
  login,
  getProfile,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', register);
router.post('/setup-admin', setupFirstAdmin);
router.post('/login', login);
router.get('/me', protect, getProfile);

export default router;
