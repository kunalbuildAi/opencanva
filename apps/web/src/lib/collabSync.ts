import { getApiBaseUrl } from '@/lib/api'
import type { CanvasComment, DesignPage, RemoteCursor } from '@/stores/designStore'

const PEER_COLORS = ['#00C4CC', '#7D2AE8', '#FF4F81', '#FFB800', '#10B981', '#3B82F6']

export function createPeerIdentity() {
  const peerId = `peer-${Math.random().toString(36).slice(2, 9)}`
  const color = PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)]
  const name = `Designer ${peerId.slice(-3).toUpperCase()}`
  return { peerId, color, name }
}

export interface CollabSyncHandlers {
  onRemoteState: (payload: {
    pages?: DesignPage[]
    comments?: CanvasComment[]
    title?: string
    canvasWidth?: number
    canvasHeight?: number
  }) => void
  onCursors: (cursors: RemoteCursor[]) => void
}

export class CollabSession {
  readonly roomId: string
  readonly peerId: string
  readonly peerName: string
  readonly peerColor: string
  private channel: BroadcastChannel | null = null
  private pollTimer: number | null = null
  private lastVersion = 0
  private localCursors = new Map<string, RemoteCursor>()
  private handlers: CollabSyncHandlers

  constructor(roomId: string, peerName: string, peerColor: string, handlers: CollabSyncHandlers) {
    this.roomId = roomId
    this.peerId = `peer-${Math.random().toString(36).slice(2, 9)}`
    this.peerName = peerName
    this.peerColor = peerColor
    this.handlers = handlers
  }

  start() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(`pixza-collab-${this.roomId}`)
      this.channel.onmessage = (ev) => {
        const msg = ev.data
        if (!msg || msg.senderId === this.peerId) return
        if (msg.type === 'state') {
          this.handlers.onRemoteState(msg.payload)
        } else if (msg.type === 'cursor') {
          this.localCursors.set(msg.cursor.peerId, { ...msg.cursor, updatedAt: Date.now() })
          this.emitLocalCursors()
        }
      }
    }

    // Initial pull + periodic sync with Hono API
    this.pullFromApi()
    this.pollTimer = window.setInterval(() => this.pullFromApi(), 2000)
  }

  stop() {
    if (this.channel) {
      this.channel.close()
      this.channel = null
    }
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer)
      this.pollTimer = null
    }
  }

  private emitLocalCursors() {
    const now = Date.now()
    const active: RemoteCursor[] = []
    for (const [id, c] of this.localCursors.entries()) {
      if (now - (c.updatedAt || 0) < 10000) {
        active.push(c)
      } else {
        this.localCursors.delete(id)
      }
    }
    this.handlers.onCursors(active)
  }

  broadcastCursor(x: number, y: number) {
    const cursor: RemoteCursor = {
      peerId: this.peerId,
      name: this.peerName,
      color: this.peerColor,
      x,
      y,
      updatedAt: Date.now(),
    }
    this.channel?.postMessage({ type: 'cursor', senderId: this.peerId, cursor })
    fetch(`${getApiBaseUrl()}/v1/collab/${this.roomId}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cursor }),
    }).catch(() => {})
  }

  pushState(payload: {
    pages: DesignPage[]
    comments: CanvasComment[]
    title: string
    canvasWidth: number
    canvasHeight: number
  }) {
    this.channel?.postMessage({ type: 'state', senderId: this.peerId, payload })
    fetch(`${getApiBaseUrl()}/v1/collab/${this.roomId}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.version === 'number') this.lastVersion = d.version
      })
      .catch(() => {})
  }

  private async pullFromApi() {
    try {
      const res = await fetch(`${getApiBaseUrl()}/v1/collab/${this.roomId}`)
      if (!res.ok) return
      const data = await res.json()
      if (Array.isArray(data.cursors)) {
        const others = data.cursors.filter((c: RemoteCursor) => c.peerId !== this.peerId)
        for (const c of others) {
          this.localCursors.set(c.peerId, c)
        }
        this.emitLocalCursors()
      }
      if (data.exists && typeof data.version === 'number' && data.version > this.lastVersion) {
        this.lastVersion = data.version
        this.handlers.onRemoteState({
          pages: data.pages,
          comments: data.comments,
          title: data.title,
          canvasWidth: data.canvasWidth,
          canvasHeight: data.canvasHeight,
        })
      }
    } catch {
      // Ignore offline/network errors; BroadcastChannel still works locally
    }
  }
}
