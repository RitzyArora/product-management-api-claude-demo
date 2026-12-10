import { v4 as uuidv4 } from 'uuid';

/** Valid product categories. */
const VALID_CATEGORIES = ['electronics', 'clothing', 'food', 'books', 'other'];

/** Valid product statuses. */
const VALID_STATUSES = ['active', 'inactive', 'discontinued'];

const productsById = new Map();
const productsBySku = new Map();

/**
 * Validates product data against business rules.
 * @param {Object} data - Product data to validate.
 * @param {string} [data.name] - Product name (required on create).
 * @param {string} [data.sku] - Stock keeping unit (required on create, unique).
 * @param {string} [data.description] - Product description.
 * @param {string} [data.category] - Product category (must be in VALID_CATEGORIES).
 * @param {number} [data.price] - Product price (positive, max 2 decimals).
 * @param {number} [data.stock] - Stock quantity (non-negative integer).
 * @param {string} [data.status] - Product status (must be in VALID_STATUSES).
 * @param {boolean} isUpdate - Whether this is an update (partial) or create (full) validation.
 * @returns {string[]} Array of error messages; empty if valid.
 */
function validateProduct(data, isUpdate = false) {
  const errors = [];

  if (!isUpdate) {
    if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
      errors.push('name is required and must be a non-empty string');
    }
    if (!data.sku || typeof data.sku !== 'string' || data.sku.trim() === '') {
      errors.push('sku is required and must be a non-empty string');
    }
  } else {
    if (data.name !== undefined && (typeof data.name !== 'string' || data.name.trim() === '')) {
      errors.push('name must be a non-empty string');
    }
    if (data.sku !== undefined && (typeof data.sku !== 'string' || data.sku.trim() === '')) {
      errors.push('sku must be a non-empty string');
    }
  }

  if (data.category !== undefined) {
    if (!VALID_CATEGORIES.includes(data.category)) {
      errors.push(`category must be one of: ${VALID_CATEGORIES.join(', ')}`);
    }
  }

  if (data.price !== undefined) {
    if (typeof data.price !== 'number' || data.price <= 0) {
      errors.push('price must be a positive number');
    } else if (!Number.isInteger(Math.round(data.price * 100))) {
      errors.push('price must have at most 2 decimal places');
    }
  }

  if (data.stock !== undefined) {
    if (!Number.isInteger(data.stock) || data.stock < 0) {
      errors.push('stock must be a non-negative integer');
    }
  }

  if (data.status !== undefined) {
    if (!VALID_STATUSES.includes(data.status)) {
      errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}`);
    }
  }

  return errors;
}

/**
 * Creates a new product.
 * @param {Object} data - Product data.
 * @param {string} data.name - Product name (required, non-empty).
 * @param {string} data.sku - Unique stock keeping unit (required, non-empty).
 * @param {string} [data.description=''] - Product description.
 * @param {string} [data.category='other'] - Product category (validated against VALID_CATEGORIES).
 * @param {number} [data.price=0] - Product price (must be positive, max 2 decimals).
 * @param {number} [data.stock=0] - Initial stock (non-negative integer).
 * @param {string} [data.status='active'] - Product status (validated against VALID_STATUSES).
 * @returns {Object} The created product with generated UUID id, createdAt timestamp, and archivedAt=null.
 * @throws {Error} If validation fails (e.g., missing required fields, invalid category, negative price).
 * @throws {Error} If SKU already exists (SKU uniqueness is enforced globally).
 */
function createProduct(data) {
  const errors = validateProduct(data);
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  const sku = data.sku.trim();
  if (productsBySku.has(sku)) {
    throw new Error('sku must be unique');
  }

  const product = {
    id: uuidv4(),
    name: data.name.trim(),
    sku,
    description: data.description ? data.description.trim() : '',
    category: data.category || 'other',
    price: data.price !== undefined ? Number(data.price) : 0,
    stock: data.stock !== undefined ? Number(data.stock) : 0,
    status: data.status || 'active',
    createdAt: new Date(),
    archivedAt: null
  };

  productsById.set(product.id, product);
  productsBySku.set(product.sku, product);
  return product;
}

/**
 * Retrieves all non-archived products with optional filtering.
 * @param {Object} [filters={}] - Filter criteria.
 * @param {string} [filters.category] - Filter by category (exact match).
 * @param {string} [filters.status] - Filter by status (exact match).
 * @param {number} [filters.minPrice] - Minimum price (inclusive).
 * @param {number} [filters.maxPrice] - Maximum price (inclusive).
 * @param {boolean} [filters.inStock] - If true, only return products with stock > 0.
 * @param {string} [filters.search] - Case-insensitive substring match on name or description.
 * @returns {Object[]} Array of matching products (excludes archived products).
 */
function findAll(filters = {}) {
  const {
    category,
    status,
    minPrice,
    maxPrice,
    inStock,
    search
  } = filters;

  const searchLower = search ? search.toLowerCase() : null;

  const results = [];
  for (const product of productsById.values()) {
    if (product.archivedAt !== null) continue;

    if (category && product.category !== category) continue;
    if (status && product.status !== status) continue;
    if (minPrice !== undefined && product.price < minPrice) continue;
    if (maxPrice !== undefined && product.price > maxPrice) continue;
    if (inStock === true && product.stock <= 0) continue;

    if (searchLower) {
      const nameMatch = product.name.toLowerCase().includes(searchLower);
      const descMatch = product.description.toLowerCase().includes(searchLower);
      if (!nameMatch && !descMatch) continue;
    }

    results.push(product);
  }

  return results;
}

/**
 * Finds a product by its UUID id.
 * @param {string} id - Product UUID.
 * @returns {Object|null} The product if found and not archived; otherwise null.
 * @throws {Error} Never throws; returns null for not found or archived.
 */
function findById(id) {
  const product = productsById.get(id);
  if (!product || product.archivedAt !== null) {
    return null;
  }
  return product;
}

/**
 * Finds a product by its SKU.
 * @param {string} sku - Product SKU (trimmed).
 * @returns {Object|null} The product if found and not archived; otherwise null.
 * @throws {Error} Never throws; returns null for not found or archived.
 */
function findBySku(sku) {
  const product = productsBySku.get(sku);
  if (!product || product.archivedAt !== null) {
    return null;
  }
  return product;
}

/**
 * Updates an existing product with partial data.
 * @param {string} id - Product UUID to update.
 * @param {Object} patch - Partial product data to merge.
 * @param {string} [patch.name] - New name (non-empty string).
 * @param {string} [patch.sku] - New SKU (must be unique if changed).
 * @param {string} [patch.description] - New description.
 * @param {string} [patch.category] - New category (validated against VALID_CATEGORIES).
 * @param {number} [patch.price] - New price (positive, max 2 decimals).
 * @param {number} [patch.stock] - New stock (non-negative integer).
 * @param {string} [patch.status] - New status (validated against VALID_STATUSES).
 * @returns {Object|null} Updated product, or null if not found/archived.
 * @throws {Error} If validation fails (invalid field values).
 * @throws {Error} If new SKU conflicts with existing product (SKU uniqueness enforced).
 * @note Immutable fields (id, createdAt, archivedAt) are never modified.
 * @note If SKU changes, the secondary SKU index is updated atomically.
 */
function updateProduct(id, patch) {
  const product = productsById.get(id);
  if (!product || product.archivedAt !== null) {
    return null;
  }

  const errors = validateProduct(patch, true);
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  if (patch.sku !== undefined && patch.sku !== product.sku) {
    const newSku = patch.sku.trim();
    if (productsBySku.has(newSku)) {
      throw new Error('sku must be unique');
    }
    productsBySku.delete(product.sku);
    productsBySku.set(newSku, product);
    product.sku = newSku;
  }

  if (patch.name !== undefined) product.name = patch.name.trim();
  if (patch.description !== undefined) product.description = patch.description.trim();
  if (patch.category !== undefined) product.category = patch.category;
  if (patch.price !== undefined) product.price = Number(patch.price);
  if (patch.stock !== undefined) product.stock = Number(patch.stock);
  if (patch.status !== undefined) product.status = patch.status;

  productsById.set(id, product);
  return product;
}

/**
 * Soft-archives a product (sets archivedAt timestamp).
 * @param {string} id - Product UUID to archive.
 * @returns {boolean} True if product was archived; false if not found or already archived.
 * @throws {Error} Never throws; returns false for not found or already archived.
 * @note This is a soft delete — the record remains in storage but is excluded from findAll/findById/findBySku.
 * @note The product can be restored later via restoreProduct().
 */
function deleteProduct(id) {
  const product = productsById.get(id);
  if (!product || product.archivedAt !== null) {
    return false;
  }
  product.archivedAt = new Date();
  productsById.set(id, product);
  return true;
}

/**
 * Restores a previously archived product.
 * @param {string} id - Product UUID to restore.
 * @returns {Object|null} Restored product, or null if not found or not archived.
 * @throws {Error} Never throws; returns null for not found or already active.
 * @note Clears archivedAt, making the product visible again in findAll/findById/findBySku.
 */
function restoreProduct(id) {
  const product = productsById.get(id);
  if (!product || product.archivedAt === null) {
    return null;
  }
  product.archivedAt = null;
  productsById.set(id, product);
  return product;
}

/**
 * Clears all products from the in-memory store.
 * @returns {void}
 * @throws {Error} Never throws.
 * @note Used primarily for test isolation; not intended for production use.
 */
function clearAll() {
  productsById.clear();
  productsBySku.clear();
}

export {
  createProduct,
  findAll,
  findById,
  findBySku,
  updateProduct,
  deleteProduct,
  restoreProduct,
  clearAll,
  VALID_CATEGORIES,
  VALID_STATUSES
};
//End of product file