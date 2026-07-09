import express from 'express';
import { protect } from '../middleware/auth.js';
import { getChatContext, handleChat } from '../controllers/chatbotController.js';

const router = express.Router();

router.get('/context', protect, getChatContext);
router.post('/chat', protect, handleChat);

export default router;
