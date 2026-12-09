import { v4 as uuidv4 } from 'uuid';

const VALID_CATEGORIES = ['electronics', 'clothing', 'food', 'books', 'other'];
const VALID_STATUSES = ['active', 'inactive', 'discontinued'];

const products = new Map();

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
    } else if (!Number.isInteger(data.price * 100)) {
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

  const existingBySku = Array.from(products.values()).find(p => p.sku === data.sku);
  if (existingBySku) {
    throw new Error('sku must be unique');
  }

  const product = {
    id: uuidv4(),
    name: data.name.trim(),
    sku: data.sku.trim(),
    description: data.description ? data.description.trim() : '',
    category: data.category || 'other',
    price: data.price !== undefined ? Number(data.price) : 0,
    stock: data.stock !== undefined ? Number(data.stock) : 0,
    status: data.status || 'active',
    createdAt: new Date(),
    archivedAt: null
  };

  products.set(product.id, product);
  return product;
}

function findAll(filters = {}) {
  let result = Array.from(products.values()).filter(p => p.archivedAt === null);

  if (filters.category) {
    result = result.filter(p => p.category === filters.category);
  }

  if (filters.status) {
    result = result.filter(p => p.status === filters.status);
  }

  if (filters.minPrice !== undefined) {
    result = result.filter(p => p.price >= filters.minPrice);
  }

  if (filters.maxPrice !== undefined) {
    result = result.filter(p => p.price <= filters.maxPrice);
  }

  if (filters.inStock === true) {
    result = result.filter(p => p.stock > 0);
  }

  if (filters.search) {
    const searchLower = filters.search.toLowerCase();
    result = result.filter(p =>
      p.name.toLowerCase().includes(searchLower) ||
      p.description.toLowerCase().includes(searchLower)
    );
  }

  return result;
}

function findById(id) {
  const product = products.get(id);
  if (!product || product.archivedAt !== null) {
    return null;
  }
  return product;
}

function findBySku(sku) {
  return Array.from(products.values()).find(p => p.sku === sku) || null;
}

function updateProduct(id, patch) {
  const product = products.get(id);
  if (!product || product.archivedAt !== null) {
    return null;
  }

  const errors = validateProduct(patch, true);
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  if (patch.sku && patch.sku !== product.sku) {
    const existingBySku = Array.from(products.values()).find(p => p.sku === patch.sku);
    if (existingBySku) {
      throw new Error('sku must be unique');
    }
  }

  const updated = {
    ...product,
    ...patch,
    id: product.id,
    createdAt: product.createdAt,
    archivedAt: product.archivedAt,
    name: patch.name ? patch.name.trim() : product.name,
    sku: patch.sku ? patch.sku.trim() : product.sku,
    description: patch.description ? patch.description.trim() : product.description,
    price: patch.price !== undefined ? Number(patch.price) : product.price,
    stock: patch.stock !== undefined ? Number(patch.stock) : product.stock
  };

  products.set(id, updated);
  return updated;
}

function deleteProduct(id) {
  const product = products.get(id);
  if (!product || product.archivedAt !== null) {
    return false;
  }
  product.archivedAt = new Date();
  products.set(id, product);
  return true;
}

function restoreProduct(id) {
  const product = products.get(id);
  if (!product || product.archivedAt === null) {
    return null;
  }
  product.archivedAt = null;
  products.set(id, product);
  return product;
}

function clearAll() {
  products.clear();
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