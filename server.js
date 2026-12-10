import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
import {
  handleCreateReport,
  handleGetReport,
  handleSubmitVerdict,
  runWithApiErrorHandling,
  sendJson,
} from './server/reportsHandler.js'

const distDir = resolve(process.cwd(), 'dist')
const distIndexPath = join(distDir, 'index.html')

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

async function tryServeStatic(request, response, pathname) {
  if ((request.method !== 'GET' && request.method !== 'HEAD') || !existsSync(distIndexPath)) {
    return false
  }

  const cleanPath = pathname === '/' ? '/index.html' : pathname
  const candidatePath = resolve(distDir, `.${cleanPath}`)
  if (!candidatePath.startsWith(distDir)) {
    return false
  }

  let targetPath = candidatePath
  try {
    const info = await stat(targetPath)
    if (!info.isFile()) {
      targetPath = distIndexPath
    }
  } catch {
    targetPath = distIndexPath
  }

  const content = await readFile(targetPath)
  const mimeType = MIME_TYPES[extname(targetPath)] || 'application/octet-stream'
  response.writeHead(200, { 'Content-Type': mimeType })
  response.end(request.method === 'HEAD' ? undefined : content)
  return true
}

const server = createServer((request, response) => {
  runWithApiErrorHandling(response, async () => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname

    if (pathname === '/api/reports') {
      await handleCreateReport(request, response)
      return
    }

    const reportMatch = pathname.match(/^\/api\/reports\/([^/]+)$/)
    if (reportMatch) {
      await handleGetReport(request, response, decodeURIComponent(reportMatch[1]))
      return
    }

    const verdictMatch = pathname.match(/^\/api\/reports\/([^/]+)\/verdict$/)
    if (verdictMatch) {
      await handleSubmitVerdict(request, response, decodeURIComponent(verdictMatch[1]))
      return
    }

    if (!pathname.startsWith('/api/')) {
      const served = await tryServeStatic(request, response, pathname)
      if (served) return
    }

    sendJson(response, 404, { error: 'Route not found.' })
  })
})

const port = Number(process.env.PORT) || 3000
server.listen(port, () => {
  console.log(`ReproLink API listening at http://localhost:${port}`)
})
