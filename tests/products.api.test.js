import { test, beforeEach, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createProduct, clearAll } from '../src/models/product.js';

let app;
let seededProducts = [];

beforeEach(() => {
  clearAll();
  app = createApp();

  const p1 = createProduct({
    name: 'Wireless Headphones',
    sku: 'WH-001',
    description: 'Premium noise-cancelling headphones',
    category: 'electronics',
    price: 299.99,
    stock: 50,
    status: 'active'
  });

  const p2 = createProduct({
    name: 'Cotton T-Shirt',
    sku: 'CT-002',
    description: 'Comfortable everyday t-shirt',
    category: 'clothing',
    price: 19.99,
    stock: 0,
    status: 'active'
  });

  const p3 = createProduct({
    name: 'Mechanical Keyboard',
    sku: 'MK-003',
    description: 'RGB backlit mechanical keyboard',
    category: 'electronics',
    price: 149.50,
    stock: 25,
    status: 'active'
  });

  seededProducts = [p1, p2, p3];
});

describe('GET /products', () => {
  test('returns 200 and an array', async () => {
    const res = await request(app).get('/products').expect(200);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(res.body.success, true);
  });

  test('returns only non-archived products', async () => {
    const res = await request(app).get('/products').expect(200);
    assert.equal(res.body.data.length, 3);
    assert.ok(res.body.data.every(p => p.archivedAt === null));
  });

  test('?category=electronics returns only matching products', async () => {
    const res = await request(app).get('/products?category=electronics').expect(200);
    assert.equal(res.body.data.length, 2);
    assert.ok(res.body.data.every(p => p.category === 'electronics'));
  });

  test('?minPrice and ?maxPrice filter correctly', async () => {
    const res = await request(app).get('/products?minPrice=20&maxPrice=200').expect(200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].sku, 'MK-003');
    assert.ok(res.body.data.every(p => p.price >= 20 && p.price <= 200));
  });

  test('?minPrice filters products with price >= minPrice', async () => {
    const res = await request(app).get('/products?minPrice=150').expect(200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].sku, 'WH-001');
    assert.ok(res.body.data.every(p => p.price >= 150));
  });

  test('?maxPrice filters products with price <= maxPrice', async () => {
    const res = await request(app).get('/products?maxPrice=100').expect(200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].sku, 'CT-002');
  });

  test('?inStock=true returns products with stock > 0', async () => {
    const res = await request(app).get('/products?inStock=true').expect(200);
    assert.equal(res.body.data.length, 2);
    assert.ok(res.body.data.every(p => p.stock > 0));
    assert.ok(res.body.data.some(p => p.sku === 'WH-001'));
    assert.ok(res.body.data.some(p => p.sku === 'MK-003'));
  });

  test('?search=<term> matches on name and description', async () => {
    const res = await request(app).get('/products?search=wireless').expect(200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].sku, 'WH-001');
  });

  test('search is case-insensitive', async () => {
    const res = await request(app).get('/products?search=MECHANICAL').expect(200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].sku, 'MK-003');
  });

  test('search matches description', async () => {
    const res = await request(app).get('/products?search=noise').expect(200);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].sku, 'WH-001');
  });

  test('?minPrice=abc (non-numeric) returns 400', async () => {
    const res = await request(app).get('/products?minPrice=abc').expect(400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('minPrice'));
  });

  test('?category=unknown (not in enum) returns 400', async () => {
    const res = await request(app).get('/products?category=unknown').expect(400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('category'));
  });

  test('?maxPrice=invalid returns 400', async () => {
    const res = await request(app).get('/products?maxPrice=not-a-number').expect(400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('maxPrice'));
  });

  test('?inStock=invalid returns 400', async () => {
    const res = await request(app).get('/products?inStock=maybe').expect(400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('inStock'));
  });
});

describe('GET /products/:id', () => {
  test('returns 200 with the correct product', async () => {
    const product = seededProducts[0];
    const res = await request(app).get(`/products/${product.id}`).expect(200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.id, product.id);
    assert.equal(res.body.data.name, product.name);
    assert.equal(res.body.data.sku, product.sku);
  });

  test('returns 404 for an unknown id', async () => {
    const unknownId = '00000000-0000-4000-8000-000000000000';
    const res = await request(app).get(`/products/${unknownId}`).expect(404);
    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('not found'));
  });

  test('returns 404 for an archived product id', async () => {
    const product = seededProducts[0];
    await request(app).delete(`/products/${product.id}`).expect(200);
    const res = await request(app).get(`/products/${product.id}`).expect(404);
    assert.equal(res.body.success, false);
  });
});

describe('POST /products', () => {
  test('returns 201 with the created product including id and createdAt', async () => {
    const res = await request(app)
      .post('/products')
      .send({
        name: 'New Product',
        sku: 'NP-001',
        description: 'A new product',
        category: 'electronics',
        price: 99.99,
        stock: 10
      })
      .expect(201);

    assert.equal(res.body.success, true);
    assert.ok(res.body.data.id);
    assert.match(res.body.data.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    assert.ok(res.body.data.createdAt);
    assert.equal(res.body.data.name, 'New Product');
    assert.equal(res.body.data.sku, 'NP-001');
    assert.equal(res.body.data.status, 'active');
    assert.equal(res.body.data.archivedAt, null);
  });

  test('returns 400 when name is missing', async () => {
    const res = await request(app)
      .post('/products')
      .send({ sku: 'NP-002' })
      .expect(400);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('name'));
  });

  test('returns 400 when sku is missing', async () => {
    const res = await request(app)
      .post('/products')
      .send({ name: 'Test' })
      .expect(400);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('sku'));
  });

  test('returns 400 when price is negative', async () => {
    const res = await request(app)
      .post('/products')
      .send({ name: 'Test', sku: 'NP-003', price: -10 })
      .expect(400);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('price'));
  });

  test('returns 400 when price has more than 2 decimal places', async () => {
    const res = await request(app)
      .post('/products')
      .send({ name: 'Test', sku: 'NP-004', price: 10.123 })
      .expect(400);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('decimal'));
  });

  test('returns 409 when sku already exists', async () => {
    await request(app)
      .post('/products')
      .send({ name: 'Test', sku: 'DUPLICATE-SKU', price: 10 })
      .expect(201);

    const res = await request(app)
      .post('/products')
      .send({ name: 'Test 2', sku: 'DUPLICATE-SKU', price: 20 })
      .expect(409);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('unique'));
  });

  test('returns 400 when category is invalid', async () => {
    const res = await request(app)
      .post('/products')
      .send({ name: 'Test', sku: 'NP-005', category: 'invalid-category' })
      .expect(400);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('category'));
  });

  test('returns 400 when status is invalid', async () => {
    const res = await request(app)
      .post('/products')
      .send({ name: 'Test', sku: 'NP-006', status: 'invalid-status' })
      .expect(400);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('status'));
  });

  test('returns 400 when price is zero', async () => {
    const res = await request(app)
      .post('/products')
      .send({ name: 'Test', sku: 'NP-007', price: 0 })
      .expect(400);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error.includes('price'));
  });

  test('accepts stock = 0 (out of stock is valid)', async () => {
    const res = await request(app)
      .post('/products')
      .send({ name: 'Test', sku: 'NP-008', stock: 0, price: 10 })
      .expect(201);

    assert.equal(res.body.success, true);
    assert.equal(res.body.data.stock, 0);
  });

  test('ignores unknown fields in POST body', async () => {
    const res = await request(app)
      .post('/products')
      .send({ name: 'Test', sku: 'NP-009', price: 10, unknownField: 'should be ignored', another: 123 })
      .expect(201);

    assert.equal(res.body.success, true);
    assert.ok(!('unknownField' in res.body.data));
    assert.ok(!('another' in res.body.data));
  });
});

describe('PATCH /products/:id', () => {
  test('returns 200 with only the patched fields changed', async () => {
    const product = seededProducts[0];
    const res = await request(app)
      .patch(`/products/${product.id}`)
      .send({ name: 'Updated Name', price: 399.99 })
      .expect(200);

    assert.equal(res.body.success, true);
    assert.equal(res.body.data.id, product.id);
    assert.equal(res.body.data.name, 'Updated Name');
    assert.equal(res.body.data.price, 399.99);
    assert.equal(res.body.data.sku, product.sku);
    assert.equal(res.body.data.description, product.description);
    assert.equal(res.body.data.category, product.category);
    assert.equal(res.body.data.stock, product.stock);
    assert.equal(res.body.data.status, product.status);
  });

  test('returns 404 for an unknown id', async () => {
    const unknownId = '00000000-0000-4000-8000-000000000000';
    const res = await request(app)
      .patch(`/products/${unknownId}`)
      .send({ name: 'Test' })
      .expect(404);

    assert.equal(res.body.success, false);
  });

  test('returns 200 with unchanged product when body is empty', async () => {
    const product = seededProducts[0];
    const res = await request(app)
      .patch(`/products/${product.id}`)
      .send({})
      .expect(200);

    assert.equal(res.body.success, true);
    assert.equal(res.body.data.id, product.id);
    assert.equal(res.body.data.name, product.name);
  });

  test('does not allow updating id', async () => {
    const product = seededProducts[0];
    const fakeId = '00000000-0000-4000-8000-000000000000';
    const res = await request(app)
      .patch(`/products/${product.id}`)
      .send({ id: fakeId })
      .expect(200);

    assert.equal(res.body.data.id, product.id);
    assert.notEqual(res.body.data.id, fakeId);
  });

  test('allows updating sku and maintains sku index', async () => {
    const product = seededProducts[0];
    const oldSku = product.sku;
    const res = await request(app)
      .patch(`/products/${product.id}`)
      .send({ sku: 'NEW-SKU' })
      .expect(200);

    assert.equal(res.body.data.sku, 'NEW-SKU');
    assert.notEqual(res.body.data.sku, oldSku);
    // Verify old SKU no longer works by checking findAll
    const allRes = await request(app).get('/products').expect(200);
    const foundByOldSku = allRes.body.data.find(p => p.sku === oldSku);
    assert.equal(foundByOldSku, undefined);
    const foundByNewSku = allRes.body.data.find(p => p.sku === 'NEW-SKU');
    assert.ok(foundByNewSku);
  });

  test('ignores unknown fields in PATCH body', async () => {
    const product = seededProducts[0];
    const res = await request(app)
      .patch(`/products/${product.id}`)
      .send({ name: 'Updated', unknownField: 'ignored', another: 456 })
      .expect(200);

    assert.equal(res.body.success, true);
    assert.equal(res.body.data.name, 'Updated');
    assert.ok(!('unknownField' in res.body.data));
    assert.ok(!('another' in res.body.data));
  });

  test('PATCH on archived product returns 404', async () => {
    const product = seededProducts[0];
    await request(app).delete(`/products/${product.id}`).expect(200);
    const res = await request(app)
      .patch(`/products/${product.id}`)
      .send({ name: 'Test' })
      .expect(404);

    assert.equal(res.body.success, false);
  });

  test('does not allow updating createdAt', async () => {
    const product = seededProducts[0];
    const newDate = '2020-01-01T00:00:00.000Z';
    const res = await request(app)
      .patch(`/products/${product.id}`)
      .send({ createdAt: newDate })
      .expect(200);

    assert.equal(res.body.data.createdAt, product.createdAt.toISOString());
  });

  test('returns 404 for an archived product id', async () => {
    const product = seededProducts[0];
    await request(app).delete(`/products/${product.id}`).expect(200);
    const res = await request(app)
      .patch(`/products/${product.id}`)
      .send({ name: 'Test' })
      .expect(404);

    assert.equal(res.body.success, false);
  });
});

describe('DELETE /products/:id', () => {
  test('returns 200 with archived message', async () => {
    const product = seededProducts[0];
    const res = await request(app).delete(`/products/${product.id}`).expect(200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.message.includes('archived'));
  });

  test('subsequent GET /products/:id returns 404', async () => {
    const product = seededProducts[0];
    await request(app).delete(`/products/${product.id}`).expect(200);
    const res = await request(app).get(`/products/${product.id}`).expect(404);
    assert.equal(res.body.success, false);
  });

  test('archived product excluded from GET /products', async () => {
    const product = seededProducts[0];
    await request(app).delete(`/products/${product.id}`).expect(200);
    const res = await request(app).get('/products').expect(200);
    assert.equal(res.body.data.length, 2);
    assert.ok(!res.body.data.some(p => p.id === product.id));
  });

  test('returns 404 for an unknown id', async () => {
    const unknownId = '00000000-0000-4000-8000-000000000000';
    await request(app).delete(`/products/${unknownId}`).expect(404);
  });
});

describe('DELETE /products/:id/restore', () => {
  test('returns 200 and product reappears in GET /products', async () => {
    const product = seededProducts[0];
    await request(app).delete(`/products/${product.id}`).expect(200);

    let res = await request(app).get('/products').expect(200);
    assert.equal(res.body.data.length, 2);

    const restoreRes = await request(app).delete(`/products/${product.id}/restore`).expect(200);
    assert.equal(restoreRes.body.success, true);
    assert.equal(restoreRes.body.data.id, product.id);
    assert.equal(restoreRes.body.data.archivedAt, null);

    res = await request(app).get('/products').expect(200);
    assert.equal(res.body.data.length, 3);
    assert.ok(res.body.data.some(p => p.id === product.id));
  });

  test('returns 404 for an unknown id', async () => {
    const unknownId = '00000000-0000-4000-8000-000000000000';
    const res = await request(app).delete(`/products/${unknownId}/restore`).expect(404);
    assert.equal(res.body.success, false);
  });

  test('returns 404 for a non-archived product', async () => {
    const product = seededProducts[0];
    const res = await request(app).delete(`/products/${product.id}/restore`).expect(404);
    assert.equal(res.body.success, false);
  });

  test('restore on never-archived product returns 404', async () => {
    const product = seededProducts[0];
    // Product was never archived
    const res = await request(app).delete(`/products/${product.id}/restore`).expect(404);
    assert.equal(res.body.success, false);
  });
});

describe('Concurrency', () => {
  test('Two concurrent POSTs with same SKU -- only one succeeds', async () => {
    const payload = { name: 'Concurrent', sku: 'CONCURRENT-SKU', price: 10 };

    const [res1, res2] = await Promise.all([
      request(app).post('/products').send(payload),
      request(app).post('/products').send(payload)
    ]);

    const successCount = [res1, res2].filter(r => r.status === 201).length;
    const conflictCount = [res1, res2].filter(r => r.status === 409).length;

    assert.equal(successCount, 1);
    assert.equal(conflictCount, 1);
  });
});

describe('POST /products/bulk', () => {
  test('returns 201 with products array on successful batch creation', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Product A', sku: 'BULK-001', category: 'electronics', price: 10.00, stock: 5 },
          { name: 'Product B', sku: 'BULK-002', category: 'clothing', price: 20.00, stock: 10 },
          { name: 'Product C', sku: 'BULK-003', category: 'books', price: 30.00, stock: 15 }
        ]
      })
      .expect(201);

    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(res.body.data.length, 3);
    assert.ok(res.body.data.every(p => p.id && p.createdAt));
    assert.equal(res.body.data[0].name, 'Product A');
    assert.equal(res.body.data[1].name, 'Product B');
    assert.equal(res.body.data[2].name, 'Product C');
    assert.equal(res.body.data[0].sku, 'BULK-001');
    assert.equal(res.body.data[1].sku, 'BULK-002');
    assert.equal(res.body.data[2].sku, 'BULK-003');
    assert.equal(res.body.data[0].category, 'electronics');
    assert.equal(res.body.data[1].category, 'clothing');
    assert.equal(res.body.data[2].category, 'books');
  });

  test('returns 422 with details when products array is missing', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({})
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.field === 'products' && d.message.includes('required')));
  });

  test('returns 422 with details when products is not an array', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({ products: 'not-an-array' })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.field === 'products' && d.message.includes('array')));
  });

  test('returns 422 with details when products array is empty', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({ products: [] })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.field === 'products' && d.message.includes('non-empty')));
  });

  test('returns 422 with details when any product is missing required fields', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { sku: 'MISSING-NAME', category: 'electronics', price: 20, stock: 10 },
          { name: 'Missing Category', sku: 'MISSING-CAT', price: 30, stock: 15 },
          { name: 'Missing Price', sku: 'MISSING-PRICE', category: 'electronics', stock: 20 },
          { name: 'Missing Stock', sku: 'MISSING-STOCK', category: 'electronics', price: 40 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('name')));
    assert.ok(res.body.details.some(d => d.message.includes('category')));
    assert.ok(res.body.details.some(d => d.message.includes('price')));
    assert.ok(res.body.details.some(d => d.message.includes('stock')));
  });

  test('returns 422 with details when SKU format is invalid (must be uppercase alphanumeric/hyphen, 3-20 chars)', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Lowercase', sku: 'lowercase-sku', category: 'electronics', price: 20, stock: 10 },
          { name: 'Too Short', sku: 'AB', category: 'electronics', price: 30, stock: 15 },
          { name: 'Special Chars', sku: 'INVALID@SKU', category: 'electronics', price: 40, stock: 20 },
          { name: 'Too Long', sku: 'THIS-SKU-IS-WAY-TOO-LONG-FOR-THE-LIMIT', category: 'electronics', price: 50, stock: 25 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.field.includes('sku') && d.message.includes('format')));
  });

  test('returns 422 with details when duplicate SKU within batch', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Product A', sku: 'DUPLICATE-SKU', category: 'electronics', price: 10, stock: 5 },
          { name: 'Product B', sku: 'DUPLICATE-SKU', category: 'clothing', price: 20, stock: 10 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('duplicate SKU')));
  });

  test('returns 422 with details when SKU conflicts with existing product in store', async () => {
    await request(app)
      .post('/products')
      .send({ name: 'Existing', sku: 'EXISTING-SKU', category: 'electronics', price: 10, stock: 5 })
      .expect(201);

    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'New Product', sku: 'NEW-SKU-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Conflict', sku: 'EXISTING-SKU', category: 'clothing', price: 20, stock: 10 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('already exists')));
  });

  test('returns 422 with details when batch exceeds 100 items', async () => {
    const products = Array.from({ length: 101 }, (_, i) => ({
      name: `Product ${i}`,
      sku: `BULK-${String(i).padStart(3, '0')}`,
      category: 'electronics',
      price: 10,
      stock: 5
    }));

    const res = await request(app)
      .post('/products/bulk')
      .send({ products })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('exceeds maximum')));
  });

  test('returns 422 with details for invalid price (zero, negative, or too many decimals)', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Zero Price', sku: 'ZERO-PRICE', category: 'electronics', price: 0, stock: 10 },
          { name: 'Negative Price', sku: 'NEG-PRICE', category: 'electronics', price: -5, stock: 15 },
          { name: 'Too Many Decimals', sku: 'DEC-PRICE', category: 'electronics', price: 10.123, stock: 20 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('price')));
  });

  test('returns 422 with details for invalid category', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Invalid Category', sku: 'INVALID-CAT', category: 'invalid-category', price: 20, stock: 10 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('category')));
  });

  test('returns 422 with details for invalid status', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Invalid Status', sku: 'INVALID-STATUS', category: 'electronics', price: 20, stock: 10, status: 'invalid-status' }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('status')));
  });

  test('returns 422 with details for negative stock', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Negative Stock', sku: 'NEG-STOCK', category: 'electronics', price: 20, stock: -1 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('stock')));
  });

  test('atomic rollback: no products created if any validation fails', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Invalid', sku: 'INVALID-002', category: 'electronics', price: -5, stock: 10 }
        ]
      })
      .expect(422);

    // Verify no NEW products were created (seeded products remain)
    const allRes = await request(app).get('/products').expect(200);
    const bulkSkus = allRes.body.data.filter(p => p.sku.startsWith('VALID-') || p.sku.startsWith('INVALID-')).map(p => p.sku);
    assert.equal(bulkSkus.length, 0);
  });

  test('atomic rollback: no products created if SKU conflicts with existing', async () => {
    await request(app)
      .post('/products')
      .send({ name: 'Existing', sku: 'EXISTING-SKU', category: 'electronics', price: 10, stock: 5 })
      .expect(201);

    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'New Product', sku: 'NEW-SKU-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Conflict', sku: 'EXISTING-SKU', category: 'clothing', price: 20, stock: 10 }
        ]
      })
      .expect(422);

    // Verify only existing product exists (no NEW-SKU products created)
    const allRes = await request(app).get('/products').expect(200);
    const newSkus = allRes.body.data.filter(p => p.sku.startsWith('NEW-SKU')).map(p => p.sku);
    assert.equal(newSkus.length, 0);
    assert.ok(allRes.body.data.some(p => p.sku === 'EXISTING-SKU'));
  });

  test('atomic rollback: no products created if duplicate SKU within batch', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Product A', sku: 'DUPLICATE-SKU', category: 'electronics', price: 10, stock: 5 },
          { name: 'Product B', sku: 'DUPLICATE-SKU', category: 'clothing', price: 20, stock: 10 }
        ]
      })
      .expect(422);

    // Verify no products created
    const allRes = await request(app).get('/products').expect(200);
    const dupSkus = allRes.body.data.filter(p => p.sku === 'DUPLICATE-SKU').map(p => p.sku);
    assert.equal(dupSkus.length, 0);
  });

  test('accepts optional fields with defaults (status, description)', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Minimal', sku: 'MINIMAL-001', category: 'electronics', price: 10, stock: 5 }
        ]
      })
      .expect(201);

    assert.equal(res.body.success, true);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].status, 'active');
    assert.equal(res.body.data[0].description, '');
    assert.equal(res.body.data[0].archivedAt, null);
  });

  test('accepts optional status field when provided', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Inactive', sku: 'INACTIVE-001', category: 'electronics', price: 10, stock: 5, status: 'inactive' },
          { name: 'Discontinued', sku: 'DISCONTINUED-001', category: 'electronics', price: 20, stock: 10, status: 'discontinued' }
        ]
      })
      .expect(201);

    assert.equal(res.body.success, true);
    assert.equal(res.body.data.length, 2);
    assert.equal(res.body.data[0].status, 'inactive');
    assert.equal(res.body.data[1].status, 'discontinued');
  });

  test('ignores unknown fields in products', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Test', sku: 'TEST-001', category: 'electronics', price: 10, stock: 5, unknownField: 'ignored' }
        ]
      })
      .expect(201);

    assert.equal(res.body.success, true);
    assert.ok(!('unknownField' in res.body.data[0]));
  });

  test('returns 422 with details when category is missing from a product', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Missing Category', sku: 'MISSING-CAT', price: 20, stock: 10 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('category')));
  });

  test('returns 422 with details when price is missing from a product', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Missing Price', sku: 'MISSING-PRICE', category: 'electronics', stock: 10 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('price')));
  });

  test('returns 422 with details when stock is missing from a product', async () => {
    const res = await request(app)
      .post('/products/bulk')
      .send({
        products: [
          { name: 'Valid', sku: 'VALID-001', category: 'electronics', price: 10, stock: 5 },
          { name: 'Missing Stock', sku: 'MISSING-STOCK', category: 'electronics', price: 20 }
        ]
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.ok(res.body.error);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.some(d => d.message.includes('stock')));
  });
});