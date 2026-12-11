<template>
  <div ref="noticeBoxRef" class="layout-navbars-breadcrumb-user-news" :class="{ 'is-expanded': expanded }">
    <div class="head-box">
      <el-radio-group v-if="expanded" v-model="view" size="small" aria-label="消息视图">
        <el-radio-button value="unread">未读消息</el-radio-button>
        <el-radio-button value="history">消息记录</el-radio-button>
      </el-radio-group>
      <div v-else class="head-box-title">消息盒子</div>
      <div class="head-box-actions">
        <template v-if="view === 'unread'">
          <el-button
            data-action="submit"
            class="head-box-toggle"
            type="primary"
            plain
            size="small"
            :disabled="busy || !currentNewsList.length"
            @click="readAll"
          >
            当前列表已读
          </el-button>
        </template>
        <template v-else>
          <el-radio-group v-model="historyFilter" size="small" aria-label="阅读状态">
            <el-radio-button value="all">全部</el-radio-button>
            <el-radio-button value="unread">未读</el-radio-button>
            <el-radio-button value="read">已读</el-radio-button>
          </el-radio-group>
          <el-button
            data-action="sync"
            class="head-box-toggle"
            type="primary"
            plain
            size="small"
            :disabled="historyLoading"
            @click="refreshHistory"
          >
            刷新
          </el-button>
        </template>
        <el-tooltip v-if="!expanded" content="展开消息盒子" placement="top">
          <el-button
            data-action="view"
            aria-label="展开消息盒子"
            type="primary"
            link
            icon="FullScreen"
            @click="emit('expand')"
          />
        </el-tooltip>
      </div>
    </div>
    <el-tabs v-model="activeTab" class="message-tabs" stretch>
      <el-tab-pane :label="view === 'unread' ? `系统 ${tabCount.system}` : '系统'" name="system"></el-tab-pane>
      <el-tab-pane :label="view === 'unread' ? `通知 ${tabCount.notice}` : '通知'" name="notice"></el-tab-pane>
      <el-tab-pane :label="view === 'unread' ? `工作 ${tabCount.workflow}` : '工作'" name="workflow"></el-tab-pane>
    </el-tabs>
    <div v-loading="isLoading" class="content-box">
      <el-empty v-if="showLoadError" description="消息加载失败">
        <el-button data-action="sync" type="primary" link @click="reloadList">重新加载</el-button>
      </el-empty>
      <template v-else-if="displayedMessages.length > 0">
        <div
          v-for="(v, k) in displayedMessages"
          :key="v.messageId ?? k"
          class="content-box-item"
          :class="{ 'is-message-expanded': isMessageExpanded(v.messageId) }"
          :data-message-id="v.messageId"
        >
          <div class="item-conten">
            <div class="content-box-header">
              <div class="message-heading">
                <div class="content-box-title">{{ v.title || '消息' }}</div>
                <el-tag v-if="view === 'history'" size="small" :type="v.read ? 'info' : 'primary'" effect="light">
                  {{ v.read ? '已读' : '未读' }}
                </el-tag>
              </div>
              <div class="message-actions">
                <el-button
                  v-if="canExpandMessage(v.messageId)"
                  data-action="view"
                  class="detail-action"
                  type="primary"
                  link
                  size="small"
                  :aria-expanded="isMessageExpanded(v.messageId)"
                  @click="toggleMessageExpanded(v.messageId)"
                >
                  {{ isMessageExpanded(v.messageId) ? '收起' : '展开' }}
                  <el-icon>
                    <ArrowUp v-if="isMessageExpanded(v.messageId)" />
                    <ArrowDown v-else />
                  </el-icon>
                </el-button>
                <el-button
                  data-action="view"
                  v-if="v.path"
                  class="detail-action"
                  type="primary"
                  link
                  size="small"
                  :disabled="busy"
                  @click="openNotice(v)"
                >
                  查看详情
                  <el-icon><ArrowRight /></el-icon>
                </el-button>
              </div>
            </div>
            <div class="content-box-message">{{ v.message }}</div>
            <div v-if="v.content" class="content-box-msg" v-html="safeContents[String(v.messageId)] || ''"></div>
            <div class="content-box-footer">
              <span class="content-box-time">{{ v.time }}</span>
              <el-button
                v-if="!v.read && v.messageId != null"
                data-action="submit"
                class="read-action"
                type="primary"
                link
                size="small"
                :disabled="busy || isLoading"
                @click="markRead(v)"
              >
                {{ view === 'history' ? '标记已读' : '已读' }}
              </el-button>
            </div>
          </div>
        </div>
      </template>
      <el-empty v-else-if="!isLoading" :description="emptyDescription"></el-empty>
    </div>
    <div v-if="view === 'history' && !historyFailed" class="history-footer">
      <pagination
        v-model:page="historyPage"
        v-model:limit="historyPageSize"
        class="history-pagination"
        :auto-scroll="false"
        :hidden="historyTotal === 0"
        :total="historyTotal"
      />
    </div>
  </div>
</template>

<script setup lang="ts" name="layoutBreadcrumbUserNews">
import type { MessageHistoryVO } from '@/api/system/message/types';
import type { NoticeItem } from '@/store/modules/notice';
import { getMessageList, markMessagesRead } from '@/api/system/message';
import router from '@/router';
import { useNoticeStore } from '@/store/modules/notice';
import { resolveOssContent } from '@/utils/ossContent';
import { initMessageBox } from '@/utils/push';
import { NOTICE_GROUP } from '@/utils/push-message';
import { sanitizeHtml } from '@/utils/sanitize';

withDefaults(defineProps<{ expanded?: boolean }>(), { expanded: false });
const emit = defineEmits<{ expand: []; navigate: [] }>();
const noticeStore = useNoticeStore();

const activeTab = defineModel<string>('activeTab', { default: NOTICE_GROUP.SYSTEM });
const view = ref<'unread' | 'history'>('unread');
const historyFilter = ref<'all' | 'unread' | 'read'>('all');
const historyPage = ref(1);
const historyPageSize = ref(10);
const historyTotal = ref(0);
const historyRows = ref<MessageHistoryVO[]>([]);
const historyLoading = ref(false);
const historyFailed = ref(false);
const expandedMessageIds = ref<Set<string>>(new Set());
const expandableMessageIds = ref<Set<string>>(new Set());
const loading = ref(false);
const loadFailed = ref(false);
const busy = ref(false);
const noticeBoxRef = ref<HTMLElement>();
const newsList = computed(() => noticeStore.state.notices);
const safeContents = ref<Record<string, string>>({});
let refreshSequence = 0;
let historySequence = 0;
let resizeObserver: ResizeObserver | undefined;
let historyStoreSyncPaused = false;
let disposed = false;
let readSyncPromise: Promise<void> | undefined;
let historyRefreshPending = false;

const refreshMessages = async () => {
  const sequence = ++refreshSequence;
  loading.value = true;
  try {
    await initMessageBox();
    if (sequence === refreshSequence) loadFailed.value = false;
  } catch {
    if (sequence === refreshSequence) loadFailed.value = true;
  } finally {
    if (sequence === refreshSequence) loading.value = false;
  }
};

onMounted(() => {
  void refreshMessages();
  if (noticeBoxRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      void nextTick().then(measureExpandableMessages);
    });
    resizeObserver.observe(noticeBoxRef.value);
  }
});

const refreshHistory = async () => {
  const sequence = ++historySequence;
  historyLoading.value = true;
  historyFailed.value = false;
  try {
    const { data } = await getMessageList({
      pageNum: historyPage.value,
      pageSize: historyPageSize.value,
      category: activeTab.value,
      readStatus: historyFilter.value === 'all' ? undefined : historyFilter.value === 'read' ? 1 : 0
    });
    if (sequence !== historySequence) return;
    if (!data) throw new Error('缺少消息记录分页数据');
    historyRows.value = data.rows;
    historyTotal.value = data.total;
    const lastPage = Math.max(1, Math.ceil(data.total / historyPageSize.value));
    if (historyPage.value > lastPage) historyPage.value = lastPage;
  } catch {
    if (sequence === historySequence) historyFailed.value = true;
  } finally {
    if (sequence === historySequence) historyLoading.value = false;
  }
};

watch([view, activeTab, historyFilter], ([currentView]) => {
  expandedMessageIds.value = new Set();
  if (currentView !== 'history') return;
  historyRows.value = [];
  historyTotal.value = 0;
  if (historyPage.value !== 1) {
    historyPage.value = 1;
    return;
  }
  void refreshHistory();
});

watch([historyPage, historyPageSize], () => {
  if (view.value === 'history') {
    expandedMessageIds.value = new Set();
    historyRows.value = [];
    void refreshHistory();
  }
});

// 实时推送和已读操作先更新消息盒子，历史记录同步刷新当前筛选结果。
watch(newsList, () => {
  if (!historyStoreSyncPaused && view.value === 'history' && historyFilter.value !== 'read') {
    void refreshHistory();
  }
});

onBeforeUnmount(() => {
  disposed = true;
  historySequence++;
  resizeObserver?.disconnect();
});

const tabCount = computed(() => noticeStore.state.counts);

const currentNewsList = computed(() => {
  return newsList.value.filter(item => {
    return (item.category || NOTICE_GROUP.SYSTEM) === activeTab.value;
  });
});

const displayedMessages = computed(() =>
  view.value === 'history'
    ? historyRows.value.map(item => ({ ...item, read: item.readStatus === 1, time: item.createTime ?? '' }))
    : currentNewsList.value
);
type DisplayedMessage = Pick<NoticeItem, 'messageId' | 'read' | 'path'>;

const isLoading = computed(() => (view.value === 'history' ? historyLoading.value : loading.value));
const showLoadError = computed(() => (view.value === 'history' ? historyFailed.value : loadFailed.value));
const reloadList = () => (view.value === 'history' ? refreshHistory() : refreshMessages());

const isMessageExpanded = (messageId?: string | number) => {
  return messageId != null && expandedMessageIds.value.has(String(messageId));
};

const canExpandMessage = (messageId?: string | number) => {
  return messageId != null && expandableMessageIds.value.has(String(messageId));
};

const toggleMessageExpanded = (messageId?: string | number) => {
  if (messageId == null) return;
  const key = String(messageId);
  const next = new Set(expandedMessageIds.value);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  expandedMessageIds.value = next;
};

const measureExpandableMessages = () => {
  const box = noticeBoxRef.value;
  if (!box) return;
  const next = new Set<string>();
  box.querySelectorAll<HTMLElement>('.content-box-item').forEach(item => {
    const messageId = item.dataset.messageId;
    if (!messageId || item.classList.contains('is-message-expanded')) return;
    const clipped = Array.from(item.querySelectorAll<HTMLElement>('.content-box-message, .content-box-msg')).some(
      element => element.scrollHeight > element.clientHeight + 1
    );
    if (clipped) next.add(messageId);
  });
  expandedMessageIds.value.forEach(messageId => next.add(messageId));
  if (
    next.size === expandableMessageIds.value.size &&
    [...next].every(messageId => expandableMessageIds.value.has(messageId))
  ) {
    return;
  }
  expandableMessageIds.value = next;
};

const syncAfterRead = () => {
  historyRefreshPending ||= view.value === 'history' && historyFilter.value !== 'read';
  historyStoreSyncPaused = true;
  if (readSyncPromise) return;
  readSyncPromise = initMessageBox()
    .catch(() => {
      // 本地阅读状态已更新，后台同步失败时由下一次消息同步恢复计数。
    })
    .finally(() => {
      historyStoreSyncPaused = false;
      const shouldRefreshHistory = historyRefreshPending && view.value === 'history' && historyFilter.value !== 'read';
      historyRefreshPending = false;
      readSyncPromise = undefined;
      if (!disposed && shouldRefreshHistory) {
        void refreshHistory();
      }
    });
};

// 消息正文可能包含富文本和 OSS 标记；仅在列表变化时解析，过期结果不覆盖新列表。
watch(
  displayedMessages,
  async (items, _previous, onCleanup) => {
    let cancelled = false;
    onCleanup(() => {
      cancelled = true;
    });
    const contents = await Promise.all(
      items
        .filter(item => item.content && item.messageId != null)
        .map(async item => {
          const html = await resolveOssContent(item.content!);
          return [String(item.messageId), sanitizeHtml(html)] as const;
        })
    );
    if (!cancelled) {
      safeContents.value = Object.fromEntries(contents);
      await nextTick();
      if (!cancelled) measureExpandableMessages();
    }
  },
  { immediate: true }
);

const emptyDescription = computed(() => {
  if (view.value === 'history') {
    const categoryName =
      activeTab.value === NOTICE_GROUP.NOTICE ? '通知' : activeTab.value === NOTICE_GROUP.WORKFLOW ? '工作' : '系统';
    if (historyFilter.value === 'read') return `暂无已读${categoryName}消息`;
    if (historyFilter.value === 'unread') return `暂无未读${categoryName}消息`;
    return `暂无${categoryName}消息记录`;
  }
  if (activeTab.value === NOTICE_GROUP.NOTICE) {
    return '暂无通知公告消息';
  }
  if (activeTab.value === NOTICE_GROUP.WORKFLOW) {
    return '暂无工作流消息';
  }
  return '暂无系统消息';
});

// 已读失败时保留消息供重试，成功后即时更新本地未读状态。
const markRead = async (current: DisplayedMessage) => {
  if (busy.value || current.messageId == null) return false;
  busy.value = true;
  try {
    await markMessagesRead([current.messageId]);
    noticeStore.markReadBatch([current.messageId]);
    syncAfterRead();
    return true;
  } catch {
    return false;
  } finally {
    busy.value = false;
  }
};

const openNotice = async (current: DisplayedMessage) => {
  if (current.path && (current.read || (await markRead(current)))) {
    await router.push(current.path);
    emit('navigate');
  }
};

const readAll = async () => {
  if (busy.value) return;
  const ids = currentNewsList.value
    .map(item => item.messageId)
    .filter((id): id is string | number => id !== undefined && id !== null);
  if (!ids.length) return;
  busy.value = true;
  try {
    await markMessagesRead(ids);
    noticeStore.markReadBatch(ids);
    syncAfterRead();
  } catch {
    // 请求层已提示错误，保留未读消息供重试。
  } finally {
    busy.value = false;
  }
};
</script>

<style lang="scss" scoped>
.layout-navbars-breadcrumb-user-news {
  display: flex;
  flex-direction: column;
  min-width: 0;

  .head-box :deep(.el-radio-group) {
    display: flex;
    gap: 8px;
  }

  .head-box :deep(.el-radio-button + .el-radio-button) {
    margin-left: 0;
  }

  .head-box :deep(.el-radio-button__inner) {
    border-left: 1px solid var(--el-border-color) !important;
    border-radius: var(--el-border-radius-base) !important;
  }

  .head-box {
    display: flex;
    flex: 0 0 40px;
    border-bottom: 1px solid var(--app-surface-border);
    box-sizing: border-box;
    color: var(--app-text-title);
    justify-content: space-between;
    height: 40px;
    align-items: center;
    padding: 0 2px 10px;

    .head-box-title {
      font-size: 12px;
      font-weight: 600;
    }

    .head-box-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 12px;
      min-width: 0;
    }

    .head-box-toggle {
      font-weight: 500;
    }
  }

  .message-tabs {
    flex: 0 0 auto;
    padding-top: 6px;

    :deep(.el-tabs__header) {
      margin-bottom: 0;
    }

    :deep(.el-tabs__nav-wrap::after) {
      background: var(--app-surface-border);
    }

    :deep(.el-tabs__item) {
      font-size: 12px;
      height: 34px;
      color: var(--app-text-muted);
    }

    :deep(.el-tabs__item.is-active) {
      color: var(--app-accent-strong);
      font-weight: 600;
    }
  }

  .history-footer {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: flex-end;
    padding: 8px 2px 0;
    border-top: 1px solid var(--app-surface-border);
  }

  .history-pagination {
    margin-top: 0;
    padding-top: 0;
    border-top: 0;
    flex: 0 0 auto;

    :deep(.el-pagination) {
      flex-wrap: wrap;
      justify-content: flex-end;
      row-gap: 8px;
    }
  }

  .content-box {
    height: 300px;
    overflow: auto;
    font-size: 13px;
    padding: 8px 0 0;

    .content-box-item {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      padding: 12px;
      margin: 4px 0 10px;
      border: 1px solid var(--app-surface-border);
      border-radius: 12px;
      transition:
        background-color 0.2s ease,
        transform 0.2s ease;

      &:hover {
        background: var(--app-accent-soft);
        transform: translateY(-1px);
      }

      .content-box-message,
      .content-box-msg {
        color: var(--el-text-color-secondary);
        margin: 2px 0 0;
        display: -webkit-box;
        overflow: hidden;
        text-overflow: ellipsis;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow-wrap: anywhere;

        :deep(img) {
          max-width: 100%;
          height: auto;
        }

        :deep(p) {
          margin: 0;
        }
      }

      &.is-message-expanded {
        .content-box-message,
        .content-box-msg {
          display: block;
          overflow: visible;
          white-space: pre-wrap;
          -webkit-line-clamp: unset;
        }
      }

      .content-box-time {
        color: var(--app-text-muted);
        font-size: 12px;
        min-width: 0;
      }

      .content-box-header,
      .content-box-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .message-actions {
        display: flex;
        flex-shrink: 0;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 4px;
      }

      .message-heading {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        min-width: 0;
      }

      .detail-action,
      .read-action {
        flex-shrink: 0;
        white-space: nowrap;
      }

      .item-conten {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 6px;
        color: var(--app-text-title);
        line-height: 1.6;
      }

      .content-box-title {
        min-width: 0;
        overflow-wrap: anywhere;
        font-size: 12px;
        font-weight: 600;
        color: var(--app-accent-strong);
      }
    }
  }

  &.is-expanded {
    height: min(70vh, 680px);
    max-height: calc(100dvh - 180px);
    min-height: 0;

    .content-box {
      flex: 1;
      height: auto;
      min-height: 0;
    }
  }

  @media (max-width: 768px) {
    &.is-expanded {
      height: calc(100dvh - 120px);
      max-height: calc(100dvh - 120px);
    }

    .history-footer {
      padding-top: 6px;
    }

    .head-box {
      flex-basis: auto;
      flex-wrap: wrap;
      height: auto;
      min-height: 40px;
      padding-bottom: 8px;
      row-gap: 8px;
    }

    .head-box-actions {
      margin-left: auto;
    }
  }

  :deep(.el-empty__description p) {
    font-size: 13px;
  }
}
</style>
