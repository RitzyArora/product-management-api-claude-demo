export const meta = {
  name: 'demo-multi-orchestrator',
  description: 'Demonstrates multi-orchestrator pattern with parallel analysis, design, implementation, and verification phases',
  phases: [
    { title: 'Understand', detail: 'Analyze project structure in parallel' },
    { title: 'Design', detail: 'Propose simple feature design' },
    { title: 'Implement', detail: 'Create the feature' },
    { title: 'Verify', detail: 'Run tests to confirm' }
  ]
}

// Phase 1: Understand - Parallel analysis of different subsystems
phase('Understand')

const [modelAnalysis, routeAnalysis, testAnalysis] = await parallel([
  () => agent('Analyze src/models/product.js for data integrity: ID generation, archivedAt handling, soft-delete logic, filter edge cases. Return findings as JSON array with: file, line, summary, failure_scenario, category, severity.', {
    label: 'Model Analysis',
    schema: {
      type: 'object',
      properties: {
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              file: { type: 'string' },
              line: { type: 'number' },
              summary: { type: 'string' },
              failure_scenario: { type: 'string' },
              category: { type: 'string' },
              severity: { type: 'string', enum: ['important', 'pre_existing', 'nit'] }
            },
            required: ['file', 'line', 'summary', 'failure_scenario', 'category', 'severity']
          }
        }
      },
      required: ['findings']
    }
  }),
  () => agent('Analyze src/routes/products.js and src/controllers/productController.js for REST conventions, error handling, response envelope usage. Return findings as JSON array.', {
    label: 'Route Analysis',
    schema: {
      type: 'object',
      properties: {
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              file: { type: 'string' },
              line: { type: 'number' },
              summary: { type: 'string' },
              failure_scenario: { type: 'string' },
              category: { type: 'string' },
              severity: { type: 'string', enum: ['important', 'pre_existing', 'nit'] }
            },
            required: ['file', 'line', 'summary', 'failure_scenario', 'category', 'severity']
          }
        }
      },
      required: ['findings']
    }
  }),
  () => agent('Analyze tests/ directory for test coverage gaps. Check if all endpoints in openapi.yaml have corresponding tests. Return findings as JSON array.', {
    label: 'Test Coverage Analysis',
    schema: {
      type: 'object',
      properties: {
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              file: { type: 'string' },
              line: { type: 'number' },
              summary: { type: 'string' },
              failure_scenario: { type: 'string' },
              category: { type: 'string' },
              severity: { type: 'string', enum: ['important', 'pre_existing', 'nit'] }
            },
            required: ['file', 'line', 'summary', 'failure_scenario', 'category', 'severity']
          }
        }
      },
      required: ['findings']
    }
  })
])

// Collect all findings from parallel analysis
const allFindings = [
  ...(modelAnalysis?.findings || []),
  ...(routeAnalysis?.findings || []),
  ...(testAnalysis?.findings || [])
]

log(`Understand phase complete: ${allFindings.length} findings collected`)

// Phase 2: Design - Propose a simple feature
phase('Design')

const designProposal = await agent(`Based on these findings: ${JSON.stringify(allFindings.slice(0, 5))}, propose ONE simple, safe feature to add to this product management API. The feature should:
1. Be implementable in ~50 lines of code
2. Follow existing patterns (validators, controllers, routes, middleware)
3. Add a new endpoint like GET /products/stats returning category counts, total stock value, etc.
4. Include OpenAPI spec update

Return as JSON: { endpoint, description, implementationPlan, openApiUpdate }`, {
  label: 'Feature Design',
  schema: {
    type: 'object',
    properties: {
      endpoint: { type: 'string' },
      description: { type: 'string' },
      implementationPlan: { type: 'array', items: { type: 'string' } },
      openApiUpdate: { type: 'string' }
    },
    required: ['endpoint', 'description', 'implementationPlan', 'openApiUpdate']
  }
})

log(`Design phase complete: ${designProposal.endpoint}`)

// Phase 3: Implement - Create the feature
phase('Implement')

const implementation = await agent(`Implement the feature: ${designProposal.endpoint} - ${designProposal.description}

Implementation plan:
${designProposal.implementationPlan.join('\n')}

Follow these conventions from CLAUDE.md:
- ES Modules only (import/export)
- Validators in src/validators/
- Controllers in src/controllers/ wrapped with catchAsync
- Routes in src/routes/
- Response envelope: { success: true, data: <payload> }
- HTTP status codes: 200 OK
- Run npm test after changes to verify

Return JSON: { filesCreated: [], filesModified: [], testCommand: "npm test" }`, {
  label: 'Feature Implementation',
  schema: {
    type: 'object',
    properties: {
      filesCreated: { type: 'array', items: { type: 'string' } },
      filesModified: { type: 'array', items: { type: 'string' } },
      testCommand: { type: 'string' }
    },
    required: ['filesCreated', 'filesModified', 'testCommand']
  }
})

log(`Implement phase complete: ${implementation.filesCreated.length} created, ${implementation.filesModified.length} modified`)

// Phase 4: Verify - Run tests
phase('Verify')

const verification = await agent(`Run the test command: ${implementation.testCommand}

If tests fail, analyze the failure and return what needs to be fixed.
Return JSON: { passed: boolean, output: string, fixesNeeded: [] }`, {
  label: 'Test Verification',
  schema: {
    type: 'object',
    properties: {
      passed: { type: 'boolean' },
      output: { type: 'string' },
      fixesNeeded: { type: 'array', items: { type: 'string' } }
    },
    required: ['passed', 'output', 'fixesNeeded']
  }
})

log(`Verify phase complete: ${verification.passed ? 'PASSED' : 'FAILED'}`)

// Final summary
const summary = {
  workflow: 'demo-multi-orchestrator',
  phases: [
    { name: 'Understand', findings: allFindings.length },
    { name: 'Design', endpoint: designProposal.endpoint },
    { name: 'Implement', filesCreated: implementation.filesCreated.length, filesModified: implementation.filesModified.length },
    { name: 'Verify', passed: verification.passed }
  ],
  totalFindings: allFindings.length
}

log(`Workflow complete: ${JSON.stringify(summary)}`)

summary