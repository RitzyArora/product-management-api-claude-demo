import {
  createProduct,
  findAll,
  findById,
  findBySku,
  updateProduct,
  deleteProduct,
  restoreProduct
} from '../models/product.js';
import { catchAsync } from '../middleware/catchAsync.js';

function createResponse(success, data, error = null) {
  return { success, data, error };
}

export const getProducts = catchAsync(async (req, res) => {
  const filters = {
    category: req.query.category,
    status: req.query.status,
    minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
    maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    inStock: req.query.inStock === 'true' ? true : undefined,
    search: req.query.search
  };

  Object.keys(filters).forEach(key => filters[key] === undefined && delete filters[key]);

  const products = findAll(filters);
  res.json(createResponse(true, products));
});

export const getProductById = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = findById(id);

  if (!product) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, product));
});

export const createProductHandler = catchAsync(async (req, res) => {
  const product = createProduct(req.body);
  res.status(201).json(createResponse(true, product));
});

export const updateProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const updated = updateProduct(id, req.body);

  if (!updated) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, updated));
});

export const deleteProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const deleted = deleteProduct(id);

  if (!deleted) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, { message: 'Product archived successfully' }));
});

export const restoreProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const restored = restoreProduct(id);

  if (!restored) {
    return res.status(404).json(createResponse(false, null, 'Product not found or not archived'));
  }

  res.json(createResponse(true, restored));
});