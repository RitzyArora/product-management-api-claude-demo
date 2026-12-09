import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as productModel from '../src/models/product.js';

describe('productModel.delete()', () => {
  test('archives the product (soft delete)', () => {
    const p = productModel.create({
      name: 'Test Product', sku: 'TP-001',
      category: 'other', price: 9.99, stock: 10
    });

    const deleted = productModel.delete(p.id);
    assert.ok(deleted.archivedAt !== null, 'archivedAt should be set');
    assert.ok(deleted.archivedAt instanceof Date, 'archivedAt should be a Date');

    const fetched = productModel.findById(p.id);
    assert.ok(fetched.archivedAt !== null, 'fetched product should have archivedAt set');

    const all = productModel.findAll({});
    assert.strictEqual(all.length, 0, 'findAll should exclude archived products');
  });

  test('restore() clears archivedAt and makes product visible again', () => {
    const p = productModel.create({
      name: 'Test Product 2', sku: 'TP-002',
      category: 'other', price: 19.99, stock: 5
    });

    productModel.delete(p.id);
    const archived = productModel.findById(p.id);
    assert.ok(archived.archivedAt !== null, 'should be archived after delete');

    const restored = productModel.restore(p.id);
    assert.strictEqual(restored.archivedAt, null, 'restore should set archivedAt to null');

    const fetched = productModel.findById(p.id);
    assert.strictEqual(fetched.archivedAt, null, 'fetched product should have archivedAt null');
    assert.strictEqual(fetched.id, p.id, 'restored product should have same id');

    const all = productModel.findAll({});
    assert.strictEqual(all.length, 1, 'findAll should include restored product');
    assert.strictEqual(all[0].id, p.id);
  });
});