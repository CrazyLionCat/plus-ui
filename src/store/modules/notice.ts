import { defineStore } from 'pinia';
import { computed, reactive } from 'vue';
import cache from '@/plugins/cache';

export interface NoticeItem {
  messageId?: string | number;
  title?: string;
  category?: string;
  type?: string;
  source?: string;
  read: boolean;
  message: string;
  content?: string | null;
  data?: unknown;
  path?: string | null;
  timestamp?: number;
  time: string;
}

export const useNoticeStore = defineStore('notice', () => {
  const state = reactive({ notices: [] as NoticeItem[] });
  let owner = '';
  const counts = computed(() => {
    const result = { system: 0, notice: 0, workflow: 0 };
    for (const item of state.notices) {
      if (!item.read) result[item.category === 'notice' || item.category === 'workflow' ? item.category : 'system']++;
    }
    return result;
  });
  const unreadCount = computed(() => counts.value.system + counts.value.notice + counts.value.workflow);
  const recent = computed(() => new Map(state.notices.map(item => [String(item.messageId), item.read])));

  const persist = () => {
    if (!owner) return;
    try {
      cache.local.setJSON(
        'message:read:' + owner,
        state.notices.filter(item => item.read).map(item => String(item.messageId))
      );
    } catch {
      // 浏览器禁用本地存储时，仅保留本次会话的阅读状态。
    }
  };

  // 服务端按分类返回最新的 100 条，只持久化仍在这三个列表内的已读 ID。
  const syncRecent = (userId: string, notices: NoticeItem[]) => {
    const ids = new Set<string>();
    if (owner === userId) {
      recent.value.forEach((read, id) => {
        if (read) ids.add(id);
      });
    }
    owner = userId;
    try {
      const saved = userId && cache.local.getJSON('message:read:' + userId);
      if (Array.isArray(saved)) saved.forEach(id => ids.add(String(id)));
    } catch {
      // 损坏的缓存由本次同步结果覆盖。
    }
    state.notices = notices.map(item => ({ ...item, read: ids.has(String(item.messageId)) }));
    persist();
  };

  const markReadBatch = (messageIds: Array<string | number>) => {
    const ids = new Set(messageIds.map(String));
    for (const item of state.notices) {
      if (ids.has(String(item.messageId))) item.read = true;
    }
    persist();
  };

  const clearNotice = () => {
    owner = '';
    state.notices = [];
  };

  return { state, counts, unreadCount, recent, syncRecent, markReadBatch, clearNotice };
});
