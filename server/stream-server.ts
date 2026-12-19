import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, resolve, sep } from 'node:path'
import { WebSocketServer } from 'ws'
import { createEventGenerator } from '../src/events'

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }

/**
 * Serves the built app from distDir and a simulated event stream at /stream?rate=&seed=.
 * Each connection gets its own generator, so the same seed replays the same events.
 */
export function startServer(port: number, distDir: string) {
  const root = resolve(distDir)
  const http = createServer(async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path))
    try {
      if (!file.startsWith(root + sep)) throw new Error('outside dist')
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
    } catch {
      res.writeHead(404).end('not found')
    }
  })

  const wss = new WebSocketServer({ server: http, path: '/stream' })
  wss.on('connection', (socket, req) => {
    const params = new URL(req.url ?? '/', 'http://localhost').searchParams
    const rate = Math.min(50_000, Math.max(1, Number(params.get('rate')) || 2000))
    const next = createEventGenerator(Number(params.get('seed') ?? 42))
    const start = performance.now()
    let sent = 0
    // Timers are coarse (especially on Windows), so each tick sends every event that is due.
    const timer = setInterval(() => {
      const due = Math.floor(((performance.now() - start) * rate) / 1000)
      for (; sent < due; sent++) socket.send(JSON.stringify(next(Date.now())))
    }, 2)
    socket.on('close', () => clearInterval(timer))
  })

  return new Promise<{ url: string; close: () => Promise<void> }>((done) => {
    http.listen(port, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`
      const close = () =>
        new Promise<void>((closed) => {
          for (const client of wss.clients) client.terminate()
          wss.close()
          http.closeAllConnections()
          http.close(() => closed())
        })
      done({ url, close })
    })
  })
}
