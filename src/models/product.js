import { v4 as uuidv4 } from 'uuid';

const VALID_CATEGORIES = ['electronics', 'clothing', 'food', 'books', 'other'];
const VALID_STATUSES = ['active', 'inactive', 'discontinued'];

const productsById = new Map();
const productsBySku = new Map();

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

function findById(id) {
  const product = productsById.get(id);
  if (!product || product.archivedAt !== null) {
    return null;
  }
  return product;
}

function findBySku(sku) {
  const product = productsBySku.get(sku);
  if (!product || product.archivedAt !== null) {
    return null;
  }
  return product;
}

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

function deleteProduct(id) {
  const product = productsById.get(id);
  if (!product || product.archivedAt !== null) {
    return false;
  }
  product.archivedAt = new Date();
  productsById.set(id, product);
  return true;
}

function restoreProduct(id) {
  const product = productsById.get(id);
  if (!product || product.archivedAt === null) {
    return null;
  }
  product.archivedAt = null;
  productsById.set(id, product);
  return product;
}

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