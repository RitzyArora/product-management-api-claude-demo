/**
 * Product Controller
 * @module controllers/productController
 * @description Express route handlers for the Product Management API.
 * Provides CRUD operations, soft-archive/restore, bulk create, bulk status update,
 * and bulk archive of inactive products. All handlers use the standard
 * { success, data, error } response envelope and are wrapped with catchAsync
 * for centralized error handling.
 * @see {@link routes/products.js} for route definitions
 * @see {@link validators/productValidator.js} for input validation
 * @see {@link models/product.js} for data access layer
 */

import {
  createProduct,
  createProductsBulk,
  findAll,
  findById,
  findBySku,
  updateProduct,
  updateProductsBulkStatus,
  archiveProductsByStatus,
  deleteProduct,
  restoreProduct,
} from "../models/product.js";
import { catchAsync } from "../middleware/catchAsync.js";

/**
 * Creates a standardized API response object.
 * @param {boolean} success - Whether the operation succeeded.
 * @param {*} data - Response payload (object, array, or null).
 * @param {string} [error=null] - Error message if success is false.
 * @returns {{success: boolean, data: *, error: string|null}} Formatted response.
 */
function createResponse(success, data, error = null) {
  return { success, data, error };
}

/**
 * GET /products - List products with optional filters.
 * @param {import("express").Request} req - Express request object.
 * @param {Object} req.query - Query parameters.
 * @param {string} [req.query.category] - Filter by category (electronics|clothing|food|books|other).
 * @param {string} [req.query.status] - Filter by status (active|inactive|discontinued).
 * @param {string} [req.query.minPrice] - Minimum price (inclusive).
 * @param {string} [req.query.maxPrice] - Maximum price (inclusive).
 * @param {string} [req.query.inStock] - If "true", only return products with stock > 0.
 * @param {string} [req.query.search] - Case-insensitive search on name and description.
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware function.
 * @returns {Promise<void>} Responds with 200 and array of products.
 * @throws {Error} Handled by catchAsync; validation errors bubble to error handler.
 * @status 200 - Success, returns { success: true, data: Product[] }
 * @status 400 - Invalid query parameters (e.g., non-numeric minPrice, invalid category)
 * @status 500 - Internal server error
 */
export const getProducts = catchAsync(async (req, res) => {
  const filters = {
    category: req.query.category,
    status: req.query.status,
    minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
    maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    inStock: req.query.inStock === "true" ? true : undefined,
    search: req.query.search,
  };

  Object.keys(filters).forEach(
    (key) => filters[key] === undefined && delete filters[key],
  );

  const products = findAll(filters);
  res.json(createResponse(true, products));
});

/**
 * GET /products/:id - Get a single product by UUID.
 * @param {import("express").Request} req - Express request object.
 * @param {Object} req.params - Route parameters.
 * @param {string} req.params.id - Product UUID.
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware function.
 * @returns {Promise<void>} Responds with product or 404.
 * @throws {Error} Handled by catchAsync.
 * @status 200 - Success, returns { success: true, data: Product }
 * @status 404 - Product not found or archived
 * @status 500 - Internal server error
 */
export const getProductById = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = findById(id);

  if (!product) {
    return res
      .status(404)
      .json(createResponse(false, null, "Product not found"));
  }

  res.json(createResponse(true, product));
});

/**
 * POST /products - Create a new product.
 * @param {import("express").Request} req - Express request object.
 * @param {Object} req.body - Product data.
 * @param {string} req.body.name - Product name (required, non-empty).
 * @param {string} req.body.sku - Unique SKU (required, non-empty).
 * @param {string} [req.body.description] - Product description.
 * @param {string} [req.body.category='other'] - Category (electronics|clothing|food|books|other).
 * @param {number} [req.body.price] - Price (positive, max 2 decimals).
 * @param {number} [req.body.stock] - Stock (non-negative integer).
 * @param {string} [req.body.status='active'] - Status (active|inactive|discontinued).
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware function.
 * @returns {Promise<void>} Responds with created product.
 * @throws {Error} Handled by catchAsync; validation errors bubble to error handler.
 * @status 201 - Created, returns { success: true, data: Product }
 * @status 400 - Validation failed (missing required fields, invalid values)
 * @status 409 - SKU already exists (conflict)
 * @status 500 - Internal server error
 */
export const createProductHandler = catchAsync(async (req, res) => {
  const product = createProduct(req.body);
  res.status(201).json(createResponse(true, product));
});

/**
 * PATCH /products/:id - Update an existing product.
 * @param {import("express").Request} req - Express request object.
 * @param {Object} req.params - Route parameters.
 * @param {string} req.params.id - Product UUID.
 * @param {Object} req.body - Partial product data to update.
 * @param {string} [req.body.name] - New name.
 * @param {string} [req.body.sku] - New SKU (must be unique if changed).
 * @param {string} [req.body.description] - New description.
 * @param {string} [req.body.category] - New category.
 * @param {number} [req.body.price] - New price.
 * @param {number} [req.body.stock] - New stock.
 * @param {string} [req.body.status] - New status.
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware function.
 * @returns {Promise<void>} Responds with updated product.
 * @throws {Error} Handled by catchAsync; validation errors bubble to error handler.
 * @status 200 - Success, returns { success: true, data: Product }
 * @status 400 - Validation failed (invalid field values)
 * @status 404 - Product not found or archived
 * @status 409 - New SKU conflicts with existing product
 * @status 500 - Internal server error
 */
export const updateProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const updated = updateProduct(id, req.body);

  if (!updated) {
    return res
      .status(404)
      .json(createResponse(false, null, "Product not found"));
  }

  res.json(createResponse(true, updated));
});

/**
 * DELETE /products/:id - Soft-archive a product.
 * @param {import("express").Request} req - Express request object.
 * @param {Object} req.params - Route parameters.
 * @param {string} req.params.id - Product UUID.
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware function.
 * @returns {Promise<void>} Responds with archive confirmation.
 * @throws {Error} Handled by catchAsync.
 * @status 200 - Success, returns { success: true, data: { message: 'Product archived successfully' } }
 * @status 404 - Product not found or already archived
 * @status 500 - Internal server error
 */
export const deleteProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const deleted = deleteProduct(id);

  if (!deleted) {
    return res
      .status(404)
      .json(createResponse(false, null, "Product not found"));
  }

  res.json(createResponse(true, { message: "Product archived successfully" }));
});

/**
 * DELETE /products/:id/restore - Restore an archived product.
 * @param {import("express").Request} req - Express request object.
 * @param {Object} req.params - Route parameters.
 * @param {string} req.params.id - Product UUID.
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware function.
 * @returns {Promise<void>} Responds with restored product.
 * @throws {Error} Handled by catchAsync.
 * @status 200 - Success, returns { success: true, data: Product }
 * @status 404 - Product not found or not archived
 * @status 500 - Internal server error
 */
export const restoreProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const restored = restoreProduct(id);

  if (!restored) {
    return res
      .status(404)
      .json(createResponse(false, null, "Product not found or not archived"));
  }

  res.json(createResponse(true, restored));
});

/**
 * POST /products/bulk - Create multiple products atomically.
 * @param {import("express").Request} req - Express request object.
 * @param {Object} req.body - Request body.
 * @param {Object[]} req.body.products - Array of product data.
 * @param {string} req.body.products[].name - Product name (required, non-empty).
 * @param {string} req.body.products[].sku - Unique SKU (required, non-empty, format ^[A-Z0-9-]{3,20}$).
 * @param {string} [req.body.products[].description] - Product description.
 * @param {string} req.body.products[].category - Category (electronics|clothing|food|books|other, required).
 * @param {number} req.body.products[].price - Price (positive, max 2 decimals, required).
 * @param {number} req.body.products[].stock - Stock (non-negative integer, required).
 * @param {string} [req.body.products[].status='active'] - Status (active|inactive|discontinued).
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware function.
 * @returns {Promise<void>} Responds with created products.
 * @throws {Error} Handled by catchAsync; validation errors return 422 with details.
 * @status 201 - Created, returns { success: true, data: Product[] }
 * @status 422 - Validation failed (details array in response)
 * @status 500 - Internal server error
 */
export const createProductsBulkHandler = catchAsync(async (req, res) => {
  const { products } = req.body;
  const createdProducts = await createProductsBulk(products);
  res.status(201).json(createResponse(true, createdProducts));
});

/**
 * PATCH /products/bulk-status - Update status of multiple products atomically.
 * @param {import("express").Request} req - Express request object.
 * @param {Object} req.body - Request body.
 * @param {string[]} req.body.ids - Array of product UUIDs (required, non-empty).
 * @param {string} req.body.status - New status (required, active|inactive|discontinued).
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware function.
 * @returns {Promise<void>} Responds with updated products.
 * @throws {Error} Handled by catchAsync; validation errors bubble to error handler.
 * @status 200 - Success, returns { success: true, data: Product[] }
 * @status 400 - Validation failed (ids must be non-empty array of UUIDs, status must be valid enum)
 * @status 404 - Any product not found or archived
 * @status 500 - Internal server error
 */
export const updateProductsBulkStatusHandler = catchAsync(async (req, res) => {
  const { ids, status } = req.body;
  const products = updateProductsBulkStatus(ids, status);
  res.json(createResponse(true, products));
});

/**
 * DELETE /products/bulk-inactive - Archive all inactive products atomically.
 * @param {import("express").Request} req - Express request object.
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware function.
 * @returns {Promise<void>} Responds with archived products.
 * @throws {Error} Handled by catchAsync; validation errors bubble to error handler.
 * @status 200 - Success, returns { success: true, data: Product[] }
 * @status 400 - Validation failed (invalid status)
 * @status 404 - No inactive products found to archive
 * @status 500 - Internal server error
 */
export const archiveInactiveProductsHandler = catchAsync(async (req, res) => {
  const products = archiveProductsByStatus("inactive");
  res.json(createResponse(true, products));
});
