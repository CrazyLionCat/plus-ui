import { useIntervalFn } from '@vueuse/core';
import { ElNotification } from 'element-plus';
import type { MessageVO } from '@/api/system/message/types';
import { getMessageBox } from '@/api/system/message';
import { useNoticeStore } from '@/store/modules/notice';
import { getToken } from '@/utils/auth';
import { parsePushMessage, resolveNoticeGroup, resolveNoticeTitle, shouldAppendNotice } from '@/utils/push-message';

let closePushConnection: (() => void) | undefined;
let stopPushWatchers: Array<() => void> = [];
const KICKED_MESSAGE = 'kicked';
let pushKicked = false;
let resumePushTimer: ReturnType<typeof setTimeout> | undefined;
let connectionGeneration = 0;

const formatNoticeTime = (timestamp?: number | string) => {
  const time = timestamp ? new Date(timestamp) : new Date();
  return time.toLocaleString();
};

const appendNotice = (raw: string) => {
  const payload = parsePushMessage(raw);
  if (!shouldAppendNotice(payload)) {
    return;
  }
  const title = resolveNoticeTitle(payload);
  if (payload.messageId != null && payload.source !== 'llm') {
    // 从服务端刷新计数，避免推送与并发查询重复计数或展示非接收人的消息。
    void initMessageBox().catch(error => console.warn('消息盒子同步失败:', error));
  }
  ElNotification({
    title,
    message: payload.message ?? '',
    type: 'success',
    duration: 3000
  });
};

const handlePushMessage = (raw: string) => {
  if (raw === KICKED_MESSAGE) {
    pushKicked = true;
    closePush();
    return;
  }
  appendNotice(raw);
};

const toNoticeItem = (item: MessageVO) => {
  const timestamp = item.createTime ? new Date(item.createTime).getTime() : Date.now();
  return {
    messageId: item.messageId,
    title: item.title,
    category: resolveNoticeGroup(item),
    type: item.type,
    source: item.source,
    message: item.message ?? '',
    content: item.content,
    data: item.data ?? null,
    path: item.path,
    read: false,
    timestamp,
    time: formatNoticeTime(timestamp)
  };
};

const buildSseUrl = (path: string) => {
  return `${import.meta.env.VITE_APP_BASE_API}${path}?Authorization=Bearer ${getToken()}&clientid=${import.meta.env.VITE_APP_CLIENT_ID}`;
};

const buildWsUrl = (path: string) => {
  const protocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
  return `${protocol}${window.location.host}${buildSseUrl(path)}`;
};

const initSsePush = (url: string) => {
  const { data, error, status, close } = useEventSource(url, [], {
    autoReconnect: {
      retries: 5,
      delay: 5000,
      onFailed() {
        console.warn('SSE connection failed after 5 retries');
      }
    }
  });
  closePushConnection = close;

  const stopErrorWatch = watch(error, () => {
    console.warn('SSE connection error:', error.value);
    error.value = null;
  });

  const stopDataWatch = watch(data, () => {
    if (!data.value) return;
    handlePushMessage(data.value);
    data.value = null;
  });
  const stopStatusWatch = watch(status, value => {
    if (value === 'OPEN') {
      void initMessageBox().catch(error => console.warn('消息盒子同步失败:', error));
    }
  }, { flush: 'sync' });
  stopPushWatchers.push(stopErrorWatch, stopDataWatch, stopStatusWatch);
};

const initWsPush = (url: string) => {
  const { close } = useWebSocket(url, {
    autoReconnect: {
      retries: 3,
      delay: 1000,
      onFailed() {
        console.warn('websocket重连失败');
      }
    },
    heartbeat: {
      message: 'ping',
      responseMessage: 'pong',
      scheduler: callback => useIntervalFn(callback, 10000, { immediate: false }),
      pongTimeout: 2000
    },
    onConnected: () => {
      void initMessageBox().catch(error => console.warn('消息盒子同步失败:', error));
    },
    onMessage: (_, e) => {
      if (String(e.data) === 'pong') {
        return;
      }
      handlePushMessage(String(e.data));
    }
  });
  closePushConnection = close;
};

export const initPush = () => {
  closePush();
  if (import.meta.env.VITE_APP_MESSAGE_ENABLED === 'false') {
    return;
  }
  pushKicked = false;
  const path = import.meta.env.VITE_APP_MESSAGE_PATH || '/resource/message';
  const transport = import.meta.env.VITE_APP_MESSAGE_TRANSPORT || 'sse';
  if (transport.toLowerCase() === 'websocket') {
    initWsPush(buildWsUrl(path));
    return;
  }
  initSsePush(buildSseUrl(path));
};

let syncPromise: Promise<void> | undefined;
let syncAgain = false;

export const initMessageBox = (): Promise<void> => {
  if (import.meta.env.VITE_APP_MESSAGE_ENABLED === 'false') {
    useNoticeStore().clearNotice();
    return Promise.resolve();
  }
  if (syncPromise) {
    syncAgain = true;
    return syncPromise;
  }
  const generation = connectionGeneration;
  const sync = async () => {
    const store = useNoticeStore();
    do {
      syncAgain = false;
      const revision = store.beginSync();
      try {
        const { data } = await getMessageBox();
        if (generation !== connectionGeneration) return;
        const notices = [...(data?.systemList ?? []), ...(data?.noticeList ?? []), ...(data?.workflowList ?? [])].map(toNoticeItem);
        store.finishSync(notices, {
          system: data?.systemCount ?? 0,
          notice: data?.noticeCount ?? 0,
          workflow: data?.workflowCount ?? 0
        }, revision);
      } catch (error) {
        if (generation === connectionGeneration) store.cancelSync();
        throw error;
      }
    } while (syncAgain);
  };
  const promise = sync().finally(() => {
    if (syncPromise === promise) syncPromise = undefined;
  });
  syncPromise = promise;
  return promise;
};

export const closePush = () => {
  connectionGeneration++;
  syncPromise = undefined;
  syncAgain = false;
  closePushConnection?.();
  closePushConnection = undefined;
  stopPushWatchers.forEach(stop => stop());
  stopPushWatchers = [];
};

const resumePushIfNeeded = () => {
  if (!pushKicked || !getToken() || document.visibilityState !== 'visible') {
    return;
  }
  if (resumePushTimer) {
    clearTimeout(resumePushTimer);
  }
  resumePushTimer = setTimeout(async () => {
    resumePushTimer = undefined;
    if (!pushKicked || !getToken() || document.visibilityState !== 'visible') {
      return;
    }
    initPush();
  }, 300);
};

window.addEventListener('focus', resumePushIfNeeded);
document.addEventListener('visibilitychange', resumePushIfNeeded);
window.addEventListener('online', resumePushIfNeeded);
