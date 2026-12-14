# Product Management API

A RESTful API for managing a product catalogue built with Express.js and ES modules. Features full CRUD operations with soft-archive (restore), advanced filtering, search, and in-memory dual-index storage for O(1) lookups by ID and SKU.

---

## Prerequisites

- **Node.js** v24 or higher
- **npm** v10 or higher

Verify your versions:
```bash
node --version  # v24.x.x
npm --version   # v10.x.x
```

---

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd product-management-api

# Install dependencies
npm install
```

---

## Dependencies

Key runtime dependencies:

| Package | Purpose |
|---------|---------|
| `express` | Web framework |
| `@modelcontextprotocol/sdk` | Model Context Protocol server support |
| `express-validator` | Request validation |
| `uuid` | UUID v4 generation |
| `zod` | Schema validation |

Development dependencies:

| Package | Purpose |
|---------|---------|
| `supertest` | HTTP integration testing |

---

## Running the Server

```bash
# Development (with file watcher)
npm run dev

# Production
npm start
```

The server starts on **http://localhost:3000** by default (configurable via `PORT` environment variable).

---

## Quick Start

```bash
# 1. Start the server
npm start

# 2. Create a product
curl -X POST -H "Content-Type: application/json" \
  -d '{"name":"Test Product","sku":"TEST-001","price":19.99,"stock":10}' \
  http://localhost:3000/products

# 3. List all products
curl "http://localhost:3000/products"

# 4. Get a single product (use the id from step 2)
curl "http://localhost:3000/products/<UUID_FROM_STEP_2>"

# 5. Update the product
curl -X PATCH -H "Content-Type: application/json" \
  -d '{"price":24.99}' \
  "http://localhost:3000/products/<UUID_FROM_STEP_2>"

# 6. Archive the product
curl -X DELETE "http://localhost:3000/products/<UUID_FROM_STEP_2>"

# 7. Restore the product
curl -X DELETE "http://localhost:3000/products/<UUID_FROM_STEP_2>/restore"
```

---

## Running Tests

```bash
# Run all tests (unit + integration)
npm test

# Run with coverage report
npm run test:coverage
```

Test runner: Node.js built-in test runner (`node:test`) with `supertest` for integration tests.

---

## API Endpoints

| Method | Path | Description | Example curl |
|--------|------|-------------|--------------|
| `GET` | `/products` | List products with optional filters | `curl "http://localhost:3000/products?category=electronics&inStock=true"` |
| `GET` | `/products/:id` | Get a single product by UUID | `curl "http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000"` |
| `POST` | `/products` | Create a new product | `curl -X POST -H "Content-Type: application/json" -d '{"name":"Wireless Headphones","sku":"WH-001","description":"Noise cancelling","category":"electronics","price":299.99,"stock":50}' http://localhost:3000/products` |
| `PATCH` | `/products/:id` | Update an existing product | `curl -X PATCH -H "Content-Type: application/json" -d '{"price":279.99,"stock":45}' http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000` |
| `DELETE` | `/products/:id` | Soft-archive a product (returns 200) | `curl -X DELETE http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000` |
| `DELETE` | `/products/:id/restore` | Restore an archived product | `curl -X DELETE http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000/restore` |

---

## Query Parameters (GET /products)

| Parameter | Type | Description | Example |
|-----------|------|-------------|---------|
| `category` | string | Filter by category: `electronics`, `clothing`, `food`, `books`, `other` | `?category=electronics` |
| `status` | string | Filter by status: `active`, `inactive`, `discontinued` | `?status=active` |
| `minPrice` | number | Minimum price (inclusive) | `?minPrice=10` |
| `maxPrice` | number | Maximum price (inclusive) | `?maxPrice=100` |
| `inStock` | string | If `true`, only products with stock > 0 (values: `true`, `false`) | `?inStock=true` |
| `search` | string | Case-insensitive substring match on name or description | `?search=wireless` |

**Combined example:**
```bash
curl "http://localhost:3000/products?category=electronics&minPrice=50&maxPrice=500&inStock=true&search=headphones"
```

---

## Product Schema

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string (UUID) | Auto-generated | Unique identifier (v4 UUID) |
| `name` | string | Yes | Product name (non-empty, trimmed) |
| `sku` | string | Yes | Stock keeping unit (unique, non-empty, trimmed) |
| `description` | string | No | Product description (trimmed, defaults to empty) |
| `category` | string | No | One of: `electronics`, `clothing`, `food`, `books`, `other` (defaults to `other`) |
| `price` | number | No | Positive number with max 2 decimal places (defaults to 0) |
| `stock` | integer | No | Non-negative integer (defaults to 0) |
| `status` | string | No | One of: `active`, `inactive`, `discontinued` (defaults to `active`) |
| `createdAt` | string (ISO 8601) | Auto-generated | Creation timestamp |
| `archivedAt` | string (ISO 8601) \| null | Auto-managed | Archive timestamp; `null` when active |

**Validation rules:**
- `price` must be > 0 and have at most 2 decimal places (when explicitly provided; defaults to 0)
- `stock` must be ≥ 0 integer (defaults to 0)
- `sku` must be globally unique
- Unknown fields in request bodies are silently ignored

---

## Response Format

All API responses follow a consistent envelope:

```json
{
  "success": true,
  "data": { ... } | [ ... ] | { "message": "..." },
  "error": null
}
```

| Field | Type | Description |
|-------|------|-------------|
| `success` | boolean | `true` for success, `false` for errors |
| `data` | object/array/null | Response payload on success; `null` on error |
| `error` | string/null | Error message on failure; `null` on success |

**Error response** (4xx, 5xx):
```json
{
  "success": false,
  "data": null,
  "error": "Validation failed: name is required; sku cannot be empty"
}
```

**Successful responses by endpoint:**
| Endpoint | Status | `data` payload |
|----------|--------|----------------|
| `GET /products` | 200 | `Product[]` |
| `GET /products/:id` | 200 | `Product` |
| `POST /products` | 201 | `Product` (created) |
| `PATCH /products/:id` | 200 | `Product` (updated) |
| `DELETE /products/:id` | 200 | `{ "message": "Product archived successfully" }` |
| `DELETE /products/:id/restore` | 200 | `Product` (restored) |

---

## Project Structure

```
product-management-api/
├── src/
│   ├── app.js                 # Express app factory
│   ├── index.js               # Entry point (starts server)
│   ├── controllers/
│   │   └── productController.js    # Request handlers (7 endpoints)
│   ├── middleware/
│   │   ├── catchAsync.js           # Async error wrapper
│   │   └── errorHandler.js         # Centralized error handling
│   ├── models/
│   │   └── product.js              # In-memory model with dual Map index
│   ├── routes/
│   │   └── products.js             # Route definitions + validators
│   └── validators/
│       └── productValidator.js     # express-validator schemas
├── tests/
│   ├── product.model.test.js       # Unit tests (50 tests)
│   └── products.api.test.js        # Integration tests (39 tests)
├── package.json
└── README.md
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP server port |
| `NODE_ENV` | `development` | Environment mode (`development` or `production`) |

Example:
```bash
PORT=8080 NODE_ENV=production npm start
```

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Write tests for new functionality
4. Ensure all tests pass (`npm test`)
5. Run linting/formatting if configured
6. Submit a pull request with a clear description

---

## License

MIT License — see [LICENSE](LICENSE) for details.