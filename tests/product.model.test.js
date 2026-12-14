import { test, beforeEach, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createProduct,
  findAll,
  findById,
  findBySku,
  updateProduct,
  deleteProduct,
  restoreProduct,
  clearAll,
  productsById,
  productsBySku,
  productsByCategory,
  productsByStatus
} from '../src/models/product.js';

beforeEach(() => {
  clearAll();
});

describe('createProduct', () => {
  test('returns a product with all required fields including a uuid id', () => {
    const product = createProduct({
      name: 'Test Product',
      sku: 'TEST-001',
      description: 'A test product',
      category: 'electronics',
      price: 99.99,
      stock: 10
    });

    assert.ok(product.id);
    assert.match(product.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    assert.equal(product.name, 'Test Product');
    assert.equal(product.sku, 'TEST-001');
    assert.equal(product.description, 'A test product');
    assert.equal(product.category, 'electronics');
    assert.equal(product.price, 99.99);
    assert.equal(product.stock, 10);
    assert.ok(product.createdAt instanceof Date);
  });

  test('sets status to "active" and archivedAt to null by default', () => {
    const product = createProduct({
      name: 'Test Product',
      sku: 'TEST-002'
    });

    assert.equal(product.status, 'active');
    assert.equal(product.archivedAt, null);
  });

  test('throws if name is missing', () => {
    assert.throws(
      () => createProduct({ sku: 'TEST-003' }),
      /name is required/
    );
  });

  test('throws if name is empty string', () => {
    assert.throws(
      () => createProduct({ name: '   ', sku: 'TEST-004' }),
      /name is required/
    );
  });

  test('throws if sku is missing', () => {
    assert.throws(
      () => createProduct({ name: 'Test Product' }),
      /sku is required/
    );
  });

  test('throws if sku is empty string', () => {
    assert.throws(
      () => createProduct({ name: 'Test Product', sku: '   ' }),
      /sku is required/
    );
  });

  test('throws if price is zero', () => {
    assert.throws(
      () => createProduct({ name: 'Test Product', sku: 'TEST-005', price: 0 }),
      /price must be a positive number/
    );
  });

  test('throws if price is negative', () => {
    assert.throws(
      () => createProduct({ name: 'Test Product', sku: 'TEST-006', price: -10 }),
      /price must be a positive number/
    );
  });

  test('throws if a product with the same sku already exists', () => {
    createProduct({ name: 'Product 1', sku: 'DUPLICATE-SKU' });
    assert.throws(
      () => createProduct({ name: 'Product 2', sku: 'DUPLICATE-SKU' }),
      /sku must be unique/
    );
  });

  test('accepts stock = 0 (out of stock is valid)', () => {
    const product = createProduct({ name: 'Test', sku: 'STOCK-0', stock: 0, price: 10 });
    assert.equal(product.stock, 0);
  });

  test('throws if price is zero', () => {
    assert.throws(
      () => createProduct({ name: 'Test Product', sku: 'TEST-005', price: 0 }),
      /price must be a positive number/
    );
  });
});

describe('findAll', () => {
  test('returns all non-archived products', () => {
    createProduct({ name: 'Product 1', sku: 'SKU-1' });
    createProduct({ name: 'Product 2', sku: 'SKU-2' });
    createProduct({ name: 'Product 3', sku: 'SKU-3' });

    const products = findAll({});
    assert.equal(products.length, 3);
  });

  test('returns empty array when the store is empty', () => {
    const products = findAll({});
    assert.deepEqual(products, []);
  });

  test('returns only products matching the category', () => {
    createProduct({ name: 'Electronics 1', sku: 'E-1', category: 'electronics' });
    createProduct({ name: 'Clothing 1', sku: 'C-1', category: 'clothing' });
    createProduct({ name: 'Electronics 2', sku: 'E-2', category: 'electronics' });

    const electronics = findAll({ category: 'electronics' });
    assert.equal(electronics.length, 2);
    assert.ok(electronics.every(p => p.category === 'electronics'));
  });

  test('returns products with price within the range (inclusive)', () => {
    createProduct({ name: 'Cheap', sku: 'P-1', price: 10 });
    createProduct({ name: 'Mid', sku: 'P-2', price: 50 });
    createProduct({ name: 'Expensive', sku: 'P-3', price: 100 });

    const midRange = findAll({ minPrice: 20, maxPrice: 80 });
    assert.equal(midRange.length, 1);
    assert.equal(midRange[0].name, 'Mid');
  });

  test('returns products with price >= minPrice', () => {
    createProduct({ name: 'Cheap', sku: 'P-1', price: 10 });
    createProduct({ name: 'Expensive', sku: 'P-2', price: 100 });

    const results = findAll({ minPrice: 50 });
    assert.equal(results.length, 1);
    assert.equal(results[0].name, 'Expensive');
  });

  test('returns products with price <= maxPrice', () => {
    createProduct({ name: 'Cheap', sku: 'P-1', price: 10 });
    createProduct({ name: 'Expensive', sku: 'P-2', price: 100 });

    const results = findAll({ maxPrice: 50 });
    assert.equal(results.length, 1);
    assert.equal(results[0].name, 'Cheap');
  });

  test('returns only products with stock > 0 when inStock is true', () => {
    createProduct({ name: 'In Stock', sku: 'IS-1', stock: 5 });
    createProduct({ name: 'Out of Stock', sku: 'OS-1', stock: 0 });
    createProduct({ name: 'Also In Stock', sku: 'IS-2', stock: 10 });

    const inStock = findAll({ inStock: true });
    assert.equal(inStock.length, 2);
    assert.ok(inStock.every(p => p.stock > 0));
  });

  test('returns products whose name or description contains the search term', () => {
    createProduct({ name: 'Wireless Headphones', sku: 'WH-1', description: 'Great sound' });
    createProduct({ name: 'Wired Keyboard', sku: 'WK-1', description: 'Mechanical switches' });
    createProduct({ name: 'Mouse Pad', sku: 'MP-1', description: 'Wireless charging surface' });

    const results = findAll({ search: 'wireless' });
    assert.equal(results.length, 2);
    assert.ok(results.some(p => p.name.toLowerCase().includes('wireless')));
    assert.ok(results.some(p => p.description.toLowerCase().includes('wireless')));
  });

  test('search is case-insensitive', () => {
    createProduct({ name: 'Wireless Headphones', sku: 'WH-1' });

    const results = findAll({ search: 'WIRELESS' });
    assert.equal(results.length, 1);
  });

  test('returns only products matching the status', () => {
    createProduct({ name: 'Active 1', sku: 'A-1', status: 'active' });
    createProduct({ name: 'Inactive 1', sku: 'I-1', status: 'inactive' });
    createProduct({ name: 'Active 2', sku: 'A-2', status: 'active' });

    const active = findAll({ status: 'active' });
    assert.equal(active.length, 2);
    assert.ok(active.every(p => p.status === 'active'));
  });

  test('returns products matching both category and status (intersection)', () => {
    createProduct({ name: 'Active Electronics', sku: 'AE-1', category: 'electronics', status: 'active' });
    createProduct({ name: 'Inactive Electronics', sku: 'IE-1', category: 'electronics', status: 'inactive' });
    createProduct({ name: 'Active Clothing', sku: 'AC-1', category: 'clothing', status: 'active' });
    createProduct({ name: 'Inactive Clothing', sku: 'IC-1', category: 'clothing', status: 'inactive' });

    const activeElectronics = findAll({ category: 'electronics', status: 'active' });
    assert.equal(activeElectronics.length, 1);
    assert.equal(activeElectronics[0].sku, 'AE-1');
    assert.equal(activeElectronics[0].category, 'electronics');
    assert.equal(activeElectronics[0].status, 'active');
  });

  test('category filter uses index (performance - returns correct subset)', () => {
    // Create many products across categories
    for (let i = 0; i < 50; i++) {
      createProduct({ name: `Electronics ${i}`, sku: `E-${i}`, category: 'electronics', price: 100 });
    }
    for (let i = 0; i < 30; i++) {
      createProduct({ name: `Clothing ${i}`, sku: `C-${i}`, category: 'clothing', price: 50 });
    }
    for (let i = 0; i < 20; i++) {
      createProduct({ name: `Food ${i}`, sku: `F-${i}`, category: 'food', price: 10 });
    }

    const electronics = findAll({ category: 'electronics' });
    assert.equal(electronics.length, 50);
    assert.ok(electronics.every(p => p.category === 'electronics'));
  });

  test('status filter uses index (performance - returns correct subset)', () => {
    for (let i = 0; i < 40; i++) {
      createProduct({ name: `Active ${i}`, sku: `A-${i}`, status: 'active' });
    }
    for (let i = 0; i < 25; i++) {
      createProduct({ name: `Inactive ${i}`, sku: `I-${i}`, status: 'inactive' });
    }
    for (let i = 0; i < 15; i++) {
      createProduct({ name: `Discontinued ${i}`, sku: `D-${i}`, status: 'discontinued' });
    }

    const active = findAll({ status: 'active' });
    assert.equal(active.length, 40);
    assert.ok(active.every(p => p.status === 'active'));
  });
});

describe('findById', () => {
  test('returns the correct product', () => {
    const created = createProduct({ name: 'Test Product', sku: 'TP-1' });
    const found = findById(created.id);

    assert.ok(found);
    assert.equal(found.id, created.id);
    assert.equal(found.name, 'Test Product');
  });

  test('returns null for unknown id', () => {
    const found = findById('00000000-0000-4000-8000-000000000000');
    assert.equal(found, null);
  });

  test('returns null for an archived product id', () => {
    const created = createProduct({ name: 'Test Product', sku: 'TP-2' });
    deleteProduct(created.id);
    const found = findById(created.id);
    assert.equal(found, null);
  });
});

describe('findBySku', () => {
  test('returns the correct product', () => {
    createProduct({ name: 'Test Product', sku: 'UNIQUE-SKU' });
    const found = findBySku('UNIQUE-SKU');

    assert.ok(found);
    assert.equal(found.sku, 'UNIQUE-SKU');
    assert.equal(found.name, 'Test Product');
  });

  test('returns null for unknown sku', () => {
    const found = findBySku('NONEXISTENT-SKU');
    assert.equal(found, null);
  });

  test('returns null for an archived product sku', () => {
    createProduct({ name: 'Test Product', sku: 'ARCHIVED-SKU' });
    const product = findBySku('ARCHIVED-SKU');
    deleteProduct(product.id);
    const found = findBySku('ARCHIVED-SKU');
    assert.equal(found, null);
  });
});

describe('updateProduct', () => {
  test('updates only the provided fields', () => {
    const created = createProduct({
      name: 'Original',
      sku: 'ORIG-SKU',
      description: 'Original desc',
      category: 'electronics',
      price: 100,
      stock: 5,
      status: 'active'
    });

    const updated = updateProduct(created.id, {
      name: 'Updated',
      price: 150
    });

    assert.equal(updated.id, created.id);
    assert.equal(updated.name, 'Updated');
    assert.equal(updated.sku, 'ORIG-SKU');
    assert.equal(updated.description, 'Original desc');
    assert.equal(updated.category, 'electronics');
    assert.equal(updated.price, 150);
    assert.equal(updated.stock, 5);
    assert.equal(updated.status, 'active');
    assert.equal(updated.createdAt.getTime(), created.createdAt.getTime());
  });

  test('does not allow overwriting id', () => {
    const created = createProduct({ name: 'Test', sku: 'SKU-1' });
    const fakeId = '00000000-0000-4000-8000-000000000000';

    const updated = updateProduct(created.id, { id: fakeId });
    assert.equal(updated.id, created.id);
    assert.notEqual(updated.id, fakeId);
  });

  test('does not allow overwriting createdAt', () => {
    const created = createProduct({ name: 'Test', sku: 'SKU-2' });
    const newDate = new Date('2020-01-01');

    const updated = updateProduct(created.id, { createdAt: newDate });
    assert.equal(updated.createdAt.getTime(), created.createdAt.getTime());
    assert.notEqual(updated.createdAt.getTime(), newDate.getTime());
  });

  test('updates sku and maintains sku index', () => {
    const created = createProduct({ name: 'Test', sku: 'OLD-SKU' });
    const updated = updateProduct(created.id, { sku: 'NEW-SKU' });

    assert.equal(updated.sku, 'NEW-SKU');
    assert.equal(findBySku('NEW-SKU'), updated);
    assert.equal(findBySku('OLD-SKU'), null);
  });

  test('throws if new sku already exists', () => {
    createProduct({ name: 'Product 1', sku: 'SKU-A' });
    const product2 = createProduct({ name: 'Product 2', sku: 'SKU-B' });

    assert.throws(
      () => updateProduct(product2.id, { sku: 'SKU-A' }),
      /sku must be unique/
    );
  });

  test('returns null for unknown id', () => {
    const updated = updateProduct('00000000-0000-4000-8000-000000000000', { name: 'Test' });
    assert.equal(updated, null);
  });

  test('returns null for archived product id', () => {
    const created = createProduct({ name: 'Test', sku: 'SKU-3' });
    deleteProduct(created.id);
    const updated = updateProduct(created.id, { name: 'Test' });
    assert.equal(updated, null);
  });

  test('ignores unknown fields in update patch', () => {
    const created = createProduct({ name: 'Original', sku: 'ORIG-SKU' });
    const updated = updateProduct(created.id, { name: 'Updated', unknownField: 'ignored', another: 123 });

    assert.equal(updated.name, 'Updated');
    assert.ok(!('unknownField' in updated));
    assert.ok(!('another' in updated));
  });
});

describe('Concurrency', () => {
  test('Two concurrent creates with same SKU -- only one succeeds', () => {
    // Simulate concurrent creates by calling createProduct twice rapidly
    // Since JS is single-threaded, we can't truly test concurrency,
    // but we can verify the uniqueness constraint works
    const product1 = createProduct({ name: 'Product 1', sku: 'CONCURRENT-SKU', price: 10 });
    assert.ok(product1);

    assert.throws(
      () => createProduct({ name: 'Product 2', sku: 'CONCURRENT-SKU', price: 20 }),
      /sku must be unique/
    );
  });
});

describe('deleteProduct', () => {
  test('sets archivedAt (soft archive, record is kept)', () => {
    const created = createProduct({ name: 'Test', sku: 'DEL-1' });
    const result = deleteProduct(created.id);

    assert.equal(result, true);
    const product = findById(created.id);
    assert.equal(product, null);
    const rawProduct = created;
    assert.ok(rawProduct.archivedAt instanceof Date);
  });

  test('archived product excluded from findAll', () => {
    createProduct({ name: 'Active', sku: 'ACT-1' });
    const toArchive = createProduct({ name: 'To Archive', sku: 'ARC-1' });
    deleteProduct(toArchive.id);

    const all = findAll({});
    assert.equal(all.length, 1);
    assert.equal(all[0].sku, 'ACT-1');
  });

  test('returns false for unknown id', () => {
    const result = deleteProduct('00000000-0000-4000-8000-000000000000');
    assert.equal(result, false);
  });

  test('returns false for already archived product', () => {
    const created = createProduct({ name: 'Test', sku: 'DEL-2' });
    deleteProduct(created.id);
    const result = deleteProduct(created.id);
    assert.equal(result, false);
  });
});

describe('restoreProduct', () => {
  test('clears archivedAt', () => {
    const created = createProduct({ name: 'Test', sku: 'RES-1' });
    deleteProduct(created.id);
    const restored = restoreProduct(created.id);

    assert.ok(restored);
    assert.equal(restored.archivedAt, null);
  });

  test('restored product reappears in findAll', () => {
    createProduct({ name: 'Active', sku: 'ACT-2' });
    const toArchive = createProduct({ name: 'Archived', sku: 'ARC-2' });
    deleteProduct(toArchive.id);

    let all = findAll({});
    assert.equal(all.length, 1);

    restoreProduct(toArchive.id);

    all = findAll({});
    assert.equal(all.length, 2);
  });

  test('returns null for unknown id', () => {
    const restored = restoreProduct('00000000-0000-4000-8000-000000000000');
    assert.equal(restored, null);
  });

  test('returns null for non-archived product', () => {
    const created = createProduct({ name: 'Test', sku: 'RES-2' });
    const restored = restoreProduct(created.id);
    assert.equal(restored, null);
  });
});

describe('Index Maintenance', () => {
  test('createProduct adds to category and status indexes', () => {
    const product = createProduct({ name: 'Test', sku: 'IDX-1', category: 'electronics', status: 'active' });

    const catSet = productsByCategory.get('electronics');
    const statSet = productsByStatus.get('active');

    assert.ok(catSet);
    assert.ok(catSet.has(product.id));
    assert.ok(statSet);
    assert.ok(statSet.has(product.id));
  });

  test('updateProduct moves product between category indexes', () => {
    const created = createProduct({ name: 'Test', sku: 'IDX-2', category: 'electronics', status: 'active' });

    const updated = updateProduct(created.id, { category: 'clothing' });

    assert.equal(updated.category, 'clothing');
    const electronicsSet = productsByCategory.get('electronics');
    const clothingSet = productsByCategory.get('clothing');
    assert.ok(!electronicsSet || !electronicsSet.has(created.id));
    assert.ok(clothingSet && clothingSet.has(created.id));
  });

  test('updateProduct moves product between status indexes', () => {
    const created = createProduct({ name: 'Test', sku: 'IDX-3', category: 'electronics', status: 'active' });

    const updated = updateProduct(created.id, { status: 'discontinued' });

    assert.equal(updated.status, 'discontinued');
    const activeSet = productsByStatus.get('active');
    const discontinuedSet = productsByStatus.get('discontinued');
    assert.ok(!activeSet || !activeSet.has(created.id));
    assert.ok(discontinuedSet && discontinuedSet.has(created.id));
  });

  test('updateProduct updates both category and status indexes when both change', () => {
    const created = createProduct({ name: 'Test', sku: 'IDX-4', category: 'electronics', status: 'active' });

    const updated = updateProduct(created.id, { category: 'clothing', status: 'inactive' });

    assert.equal(updated.category, 'clothing');
    assert.equal(updated.status, 'inactive');
    const electronicsSet = productsByCategory.get('electronics');
    const clothingSet = productsByCategory.get('clothing');
    const activeSet = productsByStatus.get('active');
    const inactiveSet = productsByStatus.get('inactive');
    assert.ok(!electronicsSet || !electronicsSet.has(created.id));
    assert.ok(clothingSet && clothingSet.has(created.id));
    assert.ok(!activeSet || !activeSet.has(created.id));
    assert.ok(inactiveSet && inactiveSet.has(created.id));
  });

  test('deleteProduct removes product from category and status indexes', () => {
    const created = createProduct({ name: 'Test', sku: 'IDX-5', category: 'electronics', status: 'active' });

    deleteProduct(created.id);

    const catSet = productsByCategory.get('electronics');
    const statSet = productsByStatus.get('active');
    assert.ok(!catSet || !catSet.has(created.id));
    assert.ok(!statSet || !statSet.has(created.id));

    // Product should not appear in findAll
    const all = findAll({});
    assert.equal(all.length, 0);
  });

  test('restoreProduct adds product back to category and status indexes', () => {
    const created = createProduct({ name: 'Test', sku: 'IDX-6', category: 'electronics', status: 'active' });
    deleteProduct(created.id);

    const restored = restoreProduct(created.id);

    assert.ok(restored);
    const catSet = productsByCategory.get('electronics');
    const statSet = productsByStatus.get('active');
    assert.ok(catSet && catSet.has(created.id));
    assert.ok(statSet && statSet.has(created.id));

    // Product should appear in findAll again
    const all = findAll({});
    assert.equal(all.length, 1);
    assert.equal(all[0].id, created.id);
  });

  test('clearAll clears category and status indexes', () => {
    createProduct({ name: 'Test 1', sku: 'CLR-1', category: 'electronics', status: 'active' });
    createProduct({ name: 'Test 2', sku: 'CLR-2', category: 'clothing', status: 'inactive' });

    clearAll();

    assert.equal(productsByCategory.size, 0);
    assert.equal(productsByStatus.size, 0);
    assert.equal(productsById.size, 0);
    assert.equal(productsBySku.size, 0);

    const all = findAll({});
    assert.deepEqual(all, []);
  });

  test('archived products are excluded from index-based findAll results', () => {
    const p1 = createProduct({ name: 'Active', sku: 'A-1', category: 'electronics', status: 'active' });
    const p2 = createProduct({ name: 'Also Active', sku: 'A-2', category: 'electronics', status: 'active' });

    deleteProduct(p1.id);

    const electronics = findAll({ category: 'electronics' });
    assert.equal(electronics.length, 1);
    assert.equal(electronics[0].id, p2.id);
  });

  test('indexes handle empty category/status correctly after all products removed', () => {
    const created = createProduct({ name: 'Test', sku: 'EMPTY-1', category: 'electronics', status: 'active' });

    deleteProduct(created.id);

    // Category and status should be removed from maps when empty
    assert.equal(productsByCategory.has('electronics'), false);
    assert.equal(productsByStatus.has('active'), false);
  });
});