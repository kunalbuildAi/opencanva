import type { Hono } from 'hono'

interface CursorInfo {
  peerId: string
  name: string
  color: string
  x: number
  y: number
  updatedAt: number
}

interface CollabRoom {
  version: number
  title: string
  canvasWidth: number
  canvasHeight: number
  pages: unknown[]
  comments: unknown[]
  cursors: Record<string, CursorInfo>
  updatedAt: number
}

const rooms = new Map<string, CollabRoom>()
const ROOM_TTL_MS = 1000 * 60 * 60 * 4 // 4 hours
const CURSOR_TTL_MS = 1000 * 12 // 12 seconds

function pruneExpired() {
  const now = Date.now()
  for (const [id, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(id)
      continue
    }
    for (const [peerId, cursor] of Object.entries(room.cursors)) {
      if (now - cursor.updatedAt > CURSOR_TTL_MS) {
        delete room.cursors[peerId]
      }
    }
  }
}

export function registerCollabRoutes(app: Hono) {
  app.get('/v1/collab/:roomId', (c) => {
    pruneExpired()
    const roomId = c.req.param('roomId')
    const room = rooms.get(roomId)
    if (!room) {
      return c.json({
        exists: false,
        version: 0,
        cursors: [],
        comments: [],
      })
    }
    return c.json({
      exists: true,
      version: room.version,
      title: room.title,
      canvasWidth: room.canvasWidth,
      canvasHeight: room.canvasHeight,
      pages: room.pages,
      comments: room.comments,
      cursors: Object.values(room.cursors),
    })
  })

  app.post('/v1/collab/:roomId/sync', async (c) => {
    pruneExpired()
    const roomId = c.req.param('roomId')
    const body = await c.req.json().catch(() => ({}))
    const now = Date.now()

    let room = rooms.get(roomId)
    if (!room) {
      room = {
        version: 1,
        title: typeof body.title === 'string' ? body.title : 'Shared Design',
        canvasWidth: typeof body.canvasWidth === 'number' ? body.canvasWidth : 1080,
        canvasHeight: typeof body.canvasHeight === 'number' ? body.canvasHeight : 1080,
        pages: Array.isArray(body.pages) ? body.pages : [],
        comments: Array.isArray(body.comments) ? body.comments : [],
        cursors: {},
        updatedAt: now,
      }
      rooms.set(roomId, room)
    }

    let stateChanged = false
    if (Array.isArray(body.pages)) {
      room.pages = body.pages
      stateChanged = true
    }
    if (Array.isArray(body.comments)) {
      room.comments = body.comments
      stateChanged = true
    }
    if (typeof body.title === 'string') {
      room.title = body.title
    }
    if (typeof body.canvasWidth === 'number' && typeof body.canvasHeight === 'number') {
      room.canvasWidth = body.canvasWidth
      room.canvasHeight = body.canvasHeight
    }

    if (body.cursor && typeof body.cursor.peerId === 'string') {
      room.cursors[body.cursor.peerId] = {
        peerId: body.cursor.peerId,
        name: String(body.cursor.name || 'Guest').slice(0, 24),
        color: String(body.cursor.color || '#00C4CC'),
        x: Number(body.cursor.x) || 0,
        y: Number(body.cursor.y) || 0,
        updatedAt: now,
      }
    }

    if (stateChanged) {
      room.version += 1
    }
    room.updatedAt = now

    return c.json({
      version: room.version,
      cursors: Object.values(room.cursors),
    })
  })
}
