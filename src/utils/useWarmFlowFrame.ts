import { onBeforeUnmount, onMounted, ref } from 'vue';
import { globalHeaders } from '@/utils/request';

export function useWarmFlowFrame(onClose?: () => void) {
  const iframe = ref<HTMLIFrameElement>();
  const onMessage = (event: MessageEvent) => {
    const frame = iframe.value;
    if (!frame?.contentWindow || event.source !== frame.contentWindow || !frame.getAttribute('src')) return;
    const origin = new URL(frame.src).origin;
    if (event.origin !== origin || origin === 'null') return;

    if (event.data?.method === 'auth-request') {
      frame.contentWindow.postMessage({ method: 'auth', headers: globalHeaders() }, origin);
    } else if (event.data?.method === 'close') {
      onClose?.();
    }
  };
  onMounted(() => window.addEventListener('message', onMessage));
  onBeforeUnmount(() => window.removeEventListener('message', onMessage));
  return iframe;
}
