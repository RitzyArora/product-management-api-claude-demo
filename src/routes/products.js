import { Router } from 'express';
import {
  getProducts,
  getProductById,
  createProductHandler,
  updateProductHandler,
  deleteProductHandler
} from '../controllers/productController.js';

const router = Router();

router.get('/', getProducts);
router.get('/:id', getProductById);
router.post('/', createProductHandler);
router.patch('/:id', updateProductHandler);
router.delete('/:id', deleteProductHandler);

export default router;