"""Small WebSocket event hub used by dashboards for live sync."""

import asyncio
from collections import defaultdict
from typing import Any

from fastapi import WebSocket


class RealtimeHub:
    def __init__(self):
        self._connections: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, user_id: str, websocket: WebSocket):
        await websocket.accept()
        self._connections[user_id].add(websocket)

    def disconnect(self, user_id: str, websocket: WebSocket):
        if user_id in self._connections:
            self._connections[user_id].discard(websocket)
            if not self._connections[user_id]:
                del self._connections[user_id]

    async def send_to_user(self, user_id: str, event: str, payload: dict[str, Any]):
        stale: list[WebSocket] = []
        for ws in list(self._connections.get(user_id, set())):
            try:
                await ws.send_json({"event": event, "payload": payload})
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(user_id, ws)

    async def broadcast(self, user_ids: list[str], event: str, payload: dict[str, Any]):
        await asyncio.gather(*(self.send_to_user(uid, event, payload) for uid in set(user_ids)))


hub = RealtimeHub()


def queue_event(user_ids: list[str], event: str, payload: dict[str, Any]):
    """Queue an event from sync endpoints without making tests depend on a running loop."""
    if not user_ids:
        return
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return
    loop.create_task(hub.broadcast(user_ids, event, payload))
