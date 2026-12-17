import { v4 as uuidv4 } from 'uuid';

/** Valid product categories. */
const VALID_CATEGORIES = ['electronics', 'clothing', 'food', 'books', 'other'];

/** Valid product statuses. */
const VALID_STATUSES = ['active', 'inactive', 'discontinued'];

/**
 * Custom error for bulk validation failures with structured details.
 */
class BulkValidationError extends Error {
  constructor(message, details) {
    super(message);
    this.name = 'BulkValidationError';
    this.details = details;
  }
}

/** SKU format regex for bulk import: uppercase alphanumeric and hyphens, 3-20 chars. */
const SKU_FORMAT_REGEX = /^[A-Z0-9-]{3,20}$/;

/** Maximum batch size for bulk operations. */
const MAX_BATCH_SIZE = 100;

/** Mutex for atomic bulk operations (prevents TOCTOU on SKU uniqueness). */
let bulkOperationLock = Promise.resolve();

async function withBulkLock(fn) {
  const prev = bulkOperationLock;
  let release;
  bulkOperationLock = new Promise(resolve => { release = resolve; });
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
  }
}

const productsById = new Map();
const productsBySku = new Map();
const productsByCategory = new Map(); // category -> Set of product IDs
const productsByStatus = new Map();   // status -> Set of product IDs

/**
 * Adds a product ID to the category and status indexes.
 * @param {Object} product - The product to index.
 * @returns {void}
 */
function addToIndexes(product) {
  if (!productsByCategory.has(product.category)) {
    productsByCategory.set(product.category, new Set());
  }
  productsByCategory.get(product.category).add(product.id);

  if (!productsByStatus.has(product.status)) {
    productsByStatus.set(product.status, new Set());
  }
  productsByStatus.get(product.status).add(product.id);
}

/**
 * Removes a product ID from the category and status indexes.
 * @param {Object} product - The product to remove from indexes.
 * @returns {void}
 */
function removeFromIndexes(product) {
  const catSet = productsByCategory.get(product.category);
  if (catSet) {
    catSet.delete(product.id);
    if (catSet.size === 0) {
      productsByCategory.delete(product.category);
    }
  }

  const statSet = productsByStatus.get(product.status);
  if (statSet) {
    statSet.delete(product.id);
    if (statSet.size === 0) {
      productsByStatus.delete(product.status);
    }
  }
}

/**
 * Moves a product between indexes when category or status changes.
 * @param {Object} product - The product that was updated.
 * @param {string} oldCategory - Previous category value.
 * @param {string} oldStatus - Previous status value.
 * @returns {void}
 */
function moveInIndexes(product, oldCategory, oldStatus) {
  if (oldCategory !== product.category) {
    const oldCatSet = productsByCategory.get(oldCategory);
    if (oldCatSet) {
      oldCatSet.delete(product.id);
      if (oldCatSet.size === 0) {
        productsByCategory.delete(oldCategory);
      }
    }
    if (!productsByCategory.has(product.category)) {
      productsByCategory.set(product.category, new Set());
    }
    productsByCategory.get(product.category).add(product.id);
  }

  if (oldStatus !== product.status) {
    const oldStatSet = productsByStatus.get(oldStatus);
    if (oldStatSet) {
      oldStatSet.delete(product.id);
      if (oldStatSet.size === 0) {
        productsByStatus.delete(oldStatus);
      }
    }
    if (!productsByStatus.has(product.status)) {
      productsByStatus.set(product.status, new Set());
    }
    productsByStatus.get(product.status).add(product.id);
  }
}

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
 * @param {boolean} isBulk - Whether this is a bulk create validation (stricter rules).
 * @returns {string[]} Array of error messages; empty if valid.
 */
function validateProduct(data, isUpdate = false, isBulk = false) {
  const errors = [];

  if (!isUpdate) {
    if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
      errors.push('name is required and must be a non-empty string');
    }
    if (!data.sku || typeof data.sku !== 'string' || data.sku.trim() === '') {
      errors.push('sku is required and must be a non-empty string');
    } else if (!SKU_FORMAT_REGEX.test(data.sku.trim())) {
      errors.push('sku must match format ^[A-Z0-9-]{3,20}$');
    }
  } else {
    if (data.name !== undefined && (typeof data.name !== 'string' || data.name.trim() === '')) {
      errors.push('name must be a non-empty string');
    }
    if (data.sku !== undefined && (typeof data.sku !== 'string' || data.sku.trim() === '')) {
      errors.push('sku must be a non-empty string');
    } else if (data.sku !== undefined && !SKU_FORMAT_REGEX.test(data.sku.trim())) {
      errors.push('sku must match format ^[A-Z0-9-]{3,20}$');
    }
  }

  if (isBulk) {
    // For bulk create, category, price, and stock are required
    if (!data.category || typeof data.category !== 'string' || !VALID_CATEGORIES.includes(data.category)) {
      errors.push(`category is required and must be one of: ${VALID_CATEGORIES.join(', ')}`);
    }
    if (data.price === undefined || typeof data.price !== 'number' || data.price <= 0) {
      errors.push('price is required and must be a positive number');
    } else if (!Number.isInteger(Math.round(data.price * 100))) {
      errors.push('price must have at most 2 decimal places');
    }
    if (data.stock === undefined || !Number.isInteger(data.stock) || data.stock < 0) {
      errors.push('stock is required and must be a non-negative integer');
    }
  } else {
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
  const errors = validateProduct(data, false, false);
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
  addToIndexes(product);
  return product;
}

/**
 * Creates multiple products atomically (all-or-nothing).
 * @param {Object[]} productsData - Array of product data objects.
 * @returns {Object[]} Array of created products.
 * @throws {BulkValidationError} If any product is invalid or any SKU conflicts (no products created).
 */
async function createProductsBulk(productsData) {
  return withBulkLock(async () => {
    if (!Array.isArray(productsData) || productsData.length === 0) {
      throw new BulkValidationError('products array is required and must not be empty', [
        { field: 'products', message: 'products array is required and must not be empty' }
      ]);
    }

    if (productsData.length > MAX_BATCH_SIZE) {
      throw new BulkValidationError(`batch size exceeds maximum of ${MAX_BATCH_SIZE} products`, [
        { field: 'products', message: `batch size exceeds maximum of ${MAX_BATCH_SIZE} products` }
      ]);
    }

    // Validate all products first
    const allErrors = [];
    const skusInBatch = new Set();

    for (let i = 0; i < productsData.length; i++) {
      const data = productsData[i];

      // Strip immutable fields to prevent mass assignment
      if ('id' in data || 'archivedAt' in data) {
        allErrors.push({ index: i, field: 'product', message: 'id and archivedAt are not allowed in bulk create' });
      }

      const errors = validateProduct(data, false, true); // isBulk = true
      if (errors.length > 0) {
        errors.forEach(err => {
          allErrors.push({ index: i, field: 'product', message: err });
        });
      }

      // Check for duplicate SKUs within the batch
      const sku = data.sku?.trim();
      if (sku) {
        if (skusInBatch.has(sku)) {
          allErrors.push({ index: i, field: 'sku', message: `duplicate SKU '${sku}' in batch` });
        } else {
          skusInBatch.add(sku);
        }
      }
    }

    // Check for SKU conflicts with existing products
    for (const sku of skusInBatch) {
      if (productsBySku.has(sku)) {
        allErrors.push({ field: 'sku', message: `SKU '${sku}' already exists` });
      }
    }

    if (allErrors.length > 0) {
      throw new BulkValidationError('validation failed', allErrors);
    }

    // All validations passed - create all products atomically
    const createdProducts = [];
    for (const data of productsData) {
      // Explicitly strip immutable fields (defense in depth)
      const { id, archivedAt, ...safeData } = data;

      const product = {
        id: uuidv4(),
        name: safeData.name.trim(),
        sku: safeData.sku.trim(),
        description: safeData.description ? safeData.description.trim() : '',
        category: safeData.category || 'other',
        price: safeData.price !== undefined ? Number(safeData.price) : 0,
        stock: safeData.stock !== undefined ? Number(safeData.stock) : 0,
        status: safeData.status || 'active',
        createdAt: new Date(),
        archivedAt: null
      };

      productsById.set(product.id, product);
      productsBySku.set(product.sku, product);
      addToIndexes(product);
      createdProducts.push(product);
    }

    return createdProducts;
  });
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

  // Get candidate IDs from indexes
  let candidateIds;
  if (category && status) {
    const catIds = productsByCategory.get(category) || new Set();
    const statIds = productsByStatus.get(status) || new Set();
    candidateIds = new Set([...catIds].filter(id => statIds.has(id)));
  } else if (category) {
    candidateIds = productsByCategory.get(category) || new Set();
  } else if (status) {
    candidateIds = productsByStatus.get(status) || new Set();
  } else {
    candidateIds = new Set(productsById.keys());
  }

  const results = [];
  for (const id of candidateIds) {
    const product = productsById.get(id);
    if (!product || product.archivedAt !== null) continue;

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

  const oldCategory = product.category;
  const oldStatus = product.status;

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

  if (oldCategory !== product.category || oldStatus !== product.status) {
    moveInIndexes(product, oldCategory, oldStatus);
  }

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
  removeFromIndexes(product);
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
  addToIndexes(product);
  return product;
}

/**
 * Archives all products with a specific status atomically (all-or-nothing).
 * @param {string} status - Status to filter products by (must be in VALID_STATUSES).
 * @returns {Object[]} Array of archived products.
 * @throws {Error} If status is invalid or no products with that status exist.
 * @note This is a soft delete — products are archived (archivedAt set) and excluded from queries.
 */
function archiveProductsByStatus(status) {
  if (!VALID_STATUSES.includes(status)) {
    throw new Error(`status must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  // Find all non-archived products with the given status
  const productsToArchive = [];
  for (const product of productsById.values()) {
    if (product.status === status && product.archivedAt === null) {
      productsToArchive.push(product);
    }
  }

  if (productsToArchive.length === 0) {
    throw new Error(`No products with status '${status}' found to archive`);
  }

  // Archive all products atomically
  const archivedProducts = [];
  for (const product of productsToArchive) {
    product.archivedAt = new Date();
    productsById.set(product.id, product);
    removeFromIndexes(product);
    archivedProducts.push(product);
  }

  return archivedProducts;
}

/**
 * Updates the status of multiple products atomically (all-or-nothing).
 * @param {string[]} ids - Array of product UUIDs to update.
 * @param {string} status - New status (must be in VALID_STATUSES).
 * @returns {Object[]} Array of updated products.
 * @throws {Error} If any product is not found, archived, or validation fails (no products updated).
 * @note All products are validated first, then updates are applied atomically.
 */
function updateProductsBulkStatus(ids, status) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error('ids array is required and must not be empty');
  }

  if (!VALID_STATUSES.includes(status)) {
    throw new Error(`status must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  // Validate all products exist and are not archived
  const productsToUpdate = [];
  const errors = [];

  for (const id of ids) {
    const product = productsById.get(id);
    if (!product) {
      errors.push(`Product with id '${id}' not found`);
    } else if (product.archivedAt !== null) {
      errors.push(`Product with id '${id}' is archived`);
    } else {
      productsToUpdate.push(product);
    }
  }

  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  // All validations passed - apply updates atomically
  const updatedProducts = [];
  for (const product of productsToUpdate) {
    const oldStatus = product.status;
    product.status = status;

    if (oldStatus !== product.status) {
      moveInIndexes(product, product.category, oldStatus);
    }

    productsById.set(product.id, product);
    updatedProducts.push(product);
  }

  return updatedProducts;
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
  productsByCategory.clear();
  productsByStatus.clear();
}

export {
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
  clearAll,
  VALID_CATEGORIES,
  VALID_STATUSES,
  SKU_FORMAT_REGEX,
  MAX_BATCH_SIZE,
  BulkValidationError,
  productsById,
  productsBySku,
  productsByCategory,
  productsByStatus
};
//End of Product File