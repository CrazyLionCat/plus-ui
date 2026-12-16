import { useLayoutEffect, useRef } from 'react';
import { globalHeaders } from '@/api/request';

export function useWarmFlowFrame(onClose?: () => void) {
  const iframe = useRef<HTMLIFrameElement>(null);
  useLayoutEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = iframe.current;
      if (!frame?.contentWindow || event.source !== frame.contentWindow || !frame.getAttribute('src')) return;
      const origin = new URL(frame.src).origin;
      if (event.origin !== origin || origin === 'null') return;

      if (event.data?.method === 'auth-request') {
        frame.contentWindow.postMessage({ method: 'auth', headers: globalHeaders() }, origin);
      } else if (event.data?.method === 'close') {
        onClose?.();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onClose]);
  return iframe;
}
