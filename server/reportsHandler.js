import { randomUUID } from 'node:crypto'
import { getReportsCollection } from './db.js'

const REQUIRED_FIELDS = ['title', 'steps', 'expectedBehavior']
const VALID_VERDICTS = new Set(['reproduced', 'not_reproduced'])

export function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(data))
}

export function getReportIdFromRequest(request, suffix = '') {
  if (typeof request.query?.id === 'string' && request.query.id) {
    return request.query.id
  }

  const pathname = new URL(request.url || '/', 'http://localhost').pathname
  const prefix = '/api/reports/'
  if (!pathname.startsWith(prefix)) {
    return ''
  }

  const remainder = pathname.slice(prefix.length)
  if (suffix) {
    if (!remainder.endsWith(suffix)) return ''
    const rawId = remainder.slice(0, -suffix.length)
    return rawId.includes('/') ? '' : decodeURIComponent(rawId)
  }

  return remainder.includes('/') ? '' : decodeURIComponent(remainder)
}

export async function runWithApiErrorHandling(response, handler) {
  try {
    await handler()
  } catch (error) {
    console.error('ReproLink API error:', error instanceof Error ? error.message : error)
    if (!response.headersSent) {
      sendJson(response, 500, { error: 'Internal server error.' })
    }
  }
}

async function readJsonBody(request) {
  if (request.body !== undefined) {
    if (typeof request.body === 'string') {
      return JSON.parse(request.body)
    }
    return request.body
  }

  request.setEncoding('utf8')
  let rawBody = ''

  for await (const chunk of request) {
    rawBody += chunk
  }

  return JSON.parse(rawBody)
}

async function parseJsonObject(request, response) {
  let body
  try {
    body = await readJsonBody(request)
  } catch (error) {
    if (error instanceof SyntaxError) {
      sendJson(response, 400, { error: 'Request body must be valid JSON.' })
      return null
    }
    sendJson(response, 400, { error: 'Could not read the request body.' })
    return null
  }

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    sendJson(response, 400, { error: 'Request body must be a JSON object.' })
    return null
  }

  return body
}

function formatReport(doc) {
  return {
    id: doc._id,
    title: doc.title,
    steps: doc.steps,
    expectedBehavior: doc.expectedBehavior,
    verdict: doc.verdict ?? null,
    createdAt: doc.createdAt ?? null,
    verdictUpdatedAt: doc.verdictUpdatedAt ?? null,
  }
}

export async function handleCreateReport(request, response) {
  if (request.method !== 'POST') {
    sendJson(response, 405, { error: 'Method not allowed.' })
    return
  }

  const report = await parseJsonObject(request, response)
  if (!report) return

  const missingFields = REQUIRED_FIELDS.filter(
    (field) => typeof report[field] !== 'string' || report[field].trim() === '',
  )

  if (missingFields.length > 0) {
    sendJson(response, 400, {
      error: `Missing or blank required fields: ${missingFields.join(', ')}.`,
    })
    return
  }

  const id = randomUUID()
  const now = new Date()
  const collection = await getReportsCollection()

  await collection.insertOne({
    _id: id,
    title: report.title,
    steps: report.steps,
    expectedBehavior: report.expectedBehavior,
    verdict: null,
    createdAt: now,
    verdictUpdatedAt: null,
  })

  sendJson(response, 201, { id })
}

export async function handleGetReport(request, response, id) {
  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'Method not allowed.' })
    return
  }

  if (!id) {
    sendJson(response, 400, { error: 'Report ID is required.' })
    return
  }

  const collection = await getReportsCollection()
  const doc = await collection.findOne({ _id: id })

  if (!doc) {
    sendJson(response, 404, { error: 'Report not found.' })
    return
  }

  sendJson(response, 200, formatReport(doc))
}

export async function handleSubmitVerdict(request, response, id) {
  if (request.method !== 'PATCH' && request.method !== 'POST') {
    sendJson(response, 405, { error: 'Method not allowed.' })
    return
  }

  if (!id) {
    sendJson(response, 400, { error: 'Report ID is required.' })
    return
  }

  const body = await parseJsonObject(request, response)
  if (!body) return

  if (typeof body.verdict !== 'string' || !VALID_VERDICTS.has(body.verdict)) {
    sendJson(response, 400, {
      error: "Verdict must be 'reproduced' or 'not_reproduced'.",
    })
    return
  }

  const collection = await getReportsCollection()
  const updatedDoc = await collection.findOneAndUpdate(
    { _id: id },
    {
      $set: {
        verdict: body.verdict,
        verdictUpdatedAt: new Date(),
      },
    },
    { returnDocument: 'after' },
  )

  if (!updatedDoc) {
    sendJson(response, 404, { error: 'Report not found.' })
    return
  }

  sendJson(response, 200, formatReport(updatedDoc))
}
