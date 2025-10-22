import { Router } from 'express';
import { getProducts, getProduct, deleteProduct, postProduct, updateProduct } from '../controllers/product.js';
const router = Router();
router.get('/', getProducts);
router.get('/:id', getProduct);
router.delete('/:id', deleteProduct);
router.post('/', postProduct);
router.put('/:id', updateProduct);
export default router;
//# sourceMappingURL=product.js.map