import { startServer } from './stream-server'

const { url } = await startServer(Number(process.env.PORT ?? 5174), 'dist')
console.log(`Serving ${url}/?strategy=batched&rate=2000 (switch to strategy=naive in the URL). Ctrl+C to stop.`)
