import { defineStore } from 'pinia';
import { computed, reactive } from 'vue';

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
  const state = reactive({
    notices: [] as NoticeItem[],
    counts: { system: 0, notice: 0, workflow: 0 }
  });

  const unreadCount = computed(() => state.counts.system + state.counts.notice + state.counts.workflow);
  const categoryOf = (notice: NoticeItem): keyof typeof state.counts =>
    notice.category === 'notice' || notice.category === 'workflow' ? notice.category : 'system';

  // 同步请求期间保留实时变更，避免较旧的查询结果覆盖推送或已读操作。
  let revision = 0;
  const changes: Array<{ revision: number; ids: string[] }> = [];
  let syncing = false;

  const sortNotices = () => {
    state.notices.sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
  };

  const beginSync = () => {
    syncing = true;
    changes.length = 0;
    return revision;
  };

  const finishSync = (notices: NoticeItem[], counts: typeof state.counts, startRevision: number) => {
    state.counts = { ...counts };
    state.notices = [...notices];
    changes.filter(change => change.revision > startRevision).forEach(change => removeReadNotices(change.ids));
    syncing = false;
    changes.length = 0;
    sortNotices();
  };

  const cancelSync = () => {
    syncing = false;
    changes.length = 0;
  };

  const removeNotices = (messageIds: Array<string | number>) => {
    const ids = new Set(messageIds.map(String));
    state.notices = state.notices.filter(item => item.messageId == null || !ids.has(String(item.messageId)));
  };

  const removeReadNotices = (messageIds: Array<string | number>) => {
    const ids = new Set(messageIds.map(String));
    state.notices.forEach(item => {
      if (item.messageId != null && ids.has(String(item.messageId))) {
        const category = categoryOf(item);
        state.counts[category] = Math.max(0, state.counts[category] - 1);
      }
    });
    removeNotices(messageIds);
  };

  const markReadBatch = (messageIds: Array<string | number>) => {
    removeReadNotices(messageIds);
    if (syncing) {
      changes.push({ revision: ++revision, ids: messageIds.map(String) });
    }
  };

  const clearNotice = () => {
    state.notices = [];
    state.counts = { system: 0, notice: 0, workflow: 0 };
    syncing = false;
    changes.length = 0;
  };
  return {
    state,
    unreadCount,
    beginSync,
    finishSync,
    cancelSync,
    markReadBatch,
    clearNotice
  };
});
