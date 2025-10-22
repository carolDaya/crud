import { Router } from 'express';
import { postChat } from '../controllers/agent.js';
const router = Router();
router.post('/', postChat);
export default router;
//# sourceMappingURL=chat.js.map