import type { RowSource, StreamEvent } from './events'

/** Opens the WebSocket on first subscribe and hands each parsed message to every listener. */
export function connectStream(url: string): RowSource {
  const listeners = new Set<(event: StreamEvent) => void>()
  let socket: WebSocket | undefined
  return {
    subscribe(listener) {
      listeners.add(listener)
      if (!socket) {
        socket = new WebSocket(url)
        socket.onmessage = (message) => {
          const event = JSON.parse(message.data) as StreamEvent
          for (const each of listeners) each(event)
        }
      }
      return () => listeners.delete(listener)
    },
  }
}
