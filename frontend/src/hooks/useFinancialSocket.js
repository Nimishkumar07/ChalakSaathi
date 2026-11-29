import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

export function useFinancialSocket(token, invalidate) {
  const [status, setStatus] = useState('connecting');
  const callback = useRef(invalidate);
  callback.current = invalidate;
  useEffect(() => {
    if (!token) return;
    setStatus('connecting');
    const socket = io({ auth: { token }, reconnectionDelay: 1000, reconnectionDelayMax: 10000 });
    let refreshTimer;
    const refresh = () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => callback.current(), 150);
    };
    socket.on('connect', () => { setStatus('connected'); refresh(); });
    socket.on('disconnect', () => setStatus('disconnected'));
    socket.io.on('reconnect_attempt', () => setStatus('reconnecting'));
    socket.on('connect_error', error => {
      if (error.data?.code === 'UNAUTHORIZED') { setStatus('unauthorized'); socket.disconnect(); }
      else setStatus('disconnected');
    });
    socket.on('auth:expired', () => { socket.disconnect(); setStatus('unauthorized'); });
    socket.on('expense:created', refresh);
    return () => {
      clearTimeout(refreshTimer);
      socket.removeAllListeners(); socket.io.removeAllListeners(); socket.disconnect();
    };
  }, [token]);
  return status;
}
