import { Router } from 'express';
import {
  getProducts,
  getProductById,
  createProductHandler,
  createProductsBulkHandler,
  updateProductHandler,
  updateProductsBulkStatusHandler,
  deleteProductHandler,
  restoreProductHandler
} from '../controllers/productController.js';
import { validateCreate, validateUpdate, validateFilters, validateBulkCreate, validateBulkStatusUpdate } from '../validators/productValidator.js';

const router = Router();

router.get('/', validateFilters, getProducts);
router.get('/:id', getProductById);
router.post('/', validateCreate, createProductHandler);
router.post('/bulk', validateBulkCreate, createProductsBulkHandler);
router.patch('/bulk-status', validateBulkStatusUpdate, updateProductsBulkStatusHandler);
router.patch('/:id', validateUpdate, updateProductHandler);
router.delete('/:id', deleteProductHandler);
router.delete('/:id/restore', restoreProductHandler);

export default router;