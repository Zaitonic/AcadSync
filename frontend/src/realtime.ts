import { API_BASE } from './config';

export type RealtimeMessage = {
  event: string;
  payload: any;
};

export function connectRealtime(onMessage: (message: RealtimeMessage) => void): WebSocket | null {
  const token = localStorage.getItem('acadsync_token');
  if (!token || typeof window === 'undefined') return null;

  const apiUrl = API_BASE.startsWith('http')
    ? new URL(API_BASE)
    : new URL(API_BASE, window.location.origin);
  const wsProtocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${wsProtocol}//${apiUrl.host}/ws?token=${encodeURIComponent(token)}`;

  const socket = new WebSocket(wsUrl);
  socket.onmessage = (event) => {
    try {
      onMessage(JSON.parse(event.data));
    } catch {
      // Ignore malformed keepalive/debug frames.
    }
  };
  return socket;
}
