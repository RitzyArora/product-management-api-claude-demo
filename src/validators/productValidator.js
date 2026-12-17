import { body, query, param, validationResult } from 'express-validator';
import { VALID_CATEGORIES, VALID_STATUSES, MAX_BATCH_SIZE, SKU_FORMAT_REGEX } from '../models/product.js';

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map(e => e.msg).join('; ');
    return res.status(400).json({ success: false, data: null, error: messages });
  }
  next();
}

function handleBulkValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array().map(e => ({ field: e.param, message: e.msg }));
    const messages = details.map(d => d.message).join('; ');
    return res.status(422).json({ success: false, data: null, error: messages, details });
  }
  next();
}

export const validateCreate = [
  body('name')
    .exists().withMessage('name is required')
    .isString().withMessage('name must be a string')
    .trim()
    .notEmpty().withMessage('name cannot be empty'),
  body('sku')
    .exists().withMessage('sku is required')
    .isString().withMessage('sku must be a string')
    .trim()
    .notEmpty().withMessage('sku cannot be empty'),
  body('description')
    .optional()
    .isString().withMessage('description must be a string'),
  body('category')
    .optional()
    .isIn(VALID_CATEGORIES).withMessage(`category must be one of: ${VALID_CATEGORIES.join(', ')}`),
  body('price')
    .optional()
    .isFloat({ gt: 0 }).withMessage('price must be a positive number')
    .custom(value => {
      const num = Number(value);
      const rounded = Math.round(num * 100);
      if (!Number.isInteger(rounded) || rounded !== num * 100) {
        throw new Error('price must have at most 2 decimal places');
      }
      return true;
    }),
  body('stock')
    .optional()
    .isInt({ min: 0 }).withMessage('stock must be a non-negative integer'),
  body('status')
    .optional()
    .isIn(VALID_STATUSES).withMessage(`status must be one of: ${VALID_STATUSES.join(', ')}`),
  handleValidationErrors
];

export const validateUpdate = [
  param('id')
    .isUUID().withMessage('id must be a valid UUID'),
  body('name')
    .optional()
    .isString().withMessage('name must be a string')
    .trim()
    .notEmpty().withMessage('name cannot be empty'),
  body('sku')
    .optional()
    .isString().withMessage('sku must be a string')
    .trim()
    .notEmpty().withMessage('sku cannot be empty'),
  body('description')
    .optional()
    .isString().withMessage('description must be a string'),
  body('category')
    .optional()
    .isIn(VALID_CATEGORIES).withMessage(`category must be one of: ${VALID_CATEGORIES.join(', ')}`),
  body('price')
    .optional()
    .isFloat({ gt: 0 }).withMessage('price must be a positive number')
    .custom(value => {
      const num = Number(value);
      const rounded = Math.round(num * 100);
      if (!Number.isInteger(rounded) || rounded !== num * 100) {
        throw new Error('price must have at most 2 decimal places');
      }
      return true;
    }),
  body('stock')
    .optional()
    .isInt({ min: 0 }).withMessage('stock must be a non-negative integer'),
  body('status')
    .optional()
    .isIn(VALID_STATUSES).withMessage(`status must be one of: ${VALID_STATUSES.join(', ')}`),
  handleValidationErrors
];

export const validateFilters = [
  query('category')
    .optional()
    .isIn(VALID_CATEGORIES).withMessage(`category must be one of: ${VALID_CATEGORIES.join(', ')}`),
  query('status')
    .optional()
    .isIn(VALID_STATUSES).withMessage(`status must be one of: ${VALID_STATUSES.join(', ')}`),
  query('minPrice')
    .optional()
    .isFloat({ min: 0 }).withMessage('minPrice must be a non-negative number'),
  query('maxPrice')
    .optional()
    .isFloat({ min: 0 }).withMessage('maxPrice must be a non-negative number'),
  query('inStock')
    .optional()
    .isIn(['true', 'false']).withMessage('inStock must be true or false'),
  query('search')
    .optional()
    .isString().withMessage('search must be a string'),
  handleValidationErrors
];

export const validateBulkCreate = [
  body('products')
    .exists().withMessage('products array is required')
    .isArray({ min: 1 }).withMessage('products must be a non-empty array')
    .custom(value => {
      if (value.length > MAX_BATCH_SIZE) {
        throw new Error(`batch size exceeds maximum of ${MAX_BATCH_SIZE} products`);
      }
      return true;
    }),
  body('products.*.id')
    .optional()
    .custom(() => { throw new Error('id is not allowed'); }),
  body('products.*.archivedAt')
    .optional()
    .custom(() => { throw new Error('archivedAt is not allowed'); }),
  body('products.*.name')
    .exists().withMessage('name is required')
    .isString().withMessage('name must be a string')
    .trim()
    .notEmpty().withMessage('name cannot be empty'),
  body('products.*.sku')
    .exists().withMessage('sku is required')
    .isString().withMessage('sku must be a string')
    .trim()
    .notEmpty().withMessage('sku cannot be empty')
    .matches(SKU_FORMAT_REGEX).withMessage('sku must match format ^[A-Z0-9-]{3,20}$'),
  body('products.*.description')
    .optional()
    .isString().withMessage('description must be a string'),
  body('products.*.category')
    .exists().withMessage('category is required')
    .isIn(VALID_CATEGORIES).withMessage(`category must be one of: ${VALID_CATEGORIES.join(', ')}`),
  body('products.*.price')
    .exists().withMessage('price is required')
    .isFloat({ gt: 0 }).withMessage('price must be a positive number')
    .custom(value => {
      const num = Number(value);
      const rounded = Math.round(num * 100);
      if (!Number.isInteger(rounded) || rounded !== num * 100) {
        throw new Error('price must have at most 2 decimal places');
      }
      return true;
    }),
  body('products.*.stock')
    .exists().withMessage('stock is required')
    .isInt({ min: 0 }).withMessage('stock must be a non-negative integer'),
  body('products.*.status')
    .optional()
    .isIn(VALID_STATUSES).withMessage(`status must be one of: ${VALID_STATUSES.join(', ')}`),
  handleBulkValidationErrors
];

export const validateBulkStatusUpdate = [
  body('ids')
    .exists().withMessage('ids array is required')
    .isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  body('ids.*')
    .isUUID().withMessage('each id must be a valid UUID'),
  body('status')
    .exists().withMessage('status is required')
    .isIn(VALID_STATUSES).withMessage(`status must be one of: ${VALID_STATUSES.join(', ')}`),
  handleValidationErrors
];

export const validateArchiveInactive = [
  handleValidationErrors
];