<template>
  <div ref="noticeBoxRef" class="layout-navbars-breadcrumb-user-news" :class="{ 'is-expanded': expanded }">
    <div class="head-box">
      <div class="head-box-title">{{ expanded ? '消息记录' : '消息盒子' }}</div>
      <div class="head-box-actions">
        <template v-if="!expanded">
          <el-button
            data-action="read"
            class="head-box-toggle"
            type="primary"
            link
            size="small"
            :disabled="!currentNewsList.length"
            @click="readAll"
          >
            当前列表已读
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
      <el-tab-pane label="系统" name="system">
        <template #label>
          <span class="message-tab-label">
            系统
            <el-badge
              v-if="tabCount.system > 0"
              :value="tabCount.system"
              :max="99"
              type="danger"
              class="message-tab-count"
            />
          </span>
        </template>
      </el-tab-pane>
      <el-tab-pane label="通知" name="notice">
        <template #label>
          <span class="message-tab-label">
            通知
            <el-badge
              v-if="tabCount.notice > 0"
              :value="tabCount.notice"
              :max="99"
              type="danger"
              class="message-tab-count"
            />
          </span>
        </template>
      </el-tab-pane>
      <el-tab-pane label="工作" name="workflow">
        <template #label>
          <span class="message-tab-label">
            工作
            <el-badge
              v-if="tabCount.workflow > 0"
              :value="tabCount.workflow"
              :max="99"
              type="danger"
              class="message-tab-count"
            />
          </span>
        </template>
      </el-tab-pane>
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
                <span v-if="v.read !== undefined" class="message-read-status" :class="{ 'is-unread': !v.read }">
                  <span v-if="!v.read" class="unread-dot" aria-hidden="true"></span>
                  {{ v.read ? '已读' : '未读' }}
                </span>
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
                v-if="v.read === false && v.messageId != null"
                data-action="read"
                class="read-action"
                type="primary"
                link
                size="small"
                :disabled="isLoading"
                @click="markRead(v)"
              >
                标记已读
              </el-button>
            </div>
          </div>
        </div>
      </template>
      <el-empty v-else-if="!isLoading" :description="emptyDescription"></el-empty>
    </div>
    <div v-if="expanded && !historyFailed" class="history-footer">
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
import type { MessageVO } from '@/api/system/message/types';
import type { NoticeItem } from '@/store/modules/notice';
import { getMessageList } from '@/api/system/message';
import router from '@/router';
import { useNoticeStore } from '@/store/modules/notice';
import { resolveOssContent } from '@/utils/ossContent';
import { initMessageBox } from '@/utils/push';
import { NOTICE_GROUP } from '@/utils/push-message';
import { sanitizeHtml } from '@/utils/sanitize';

const props = withDefaults(defineProps<{ expanded?: boolean }>(), { expanded: false });
const emit = defineEmits<{ expand: []; navigate: [] }>();
const noticeStore = useNoticeStore();

const activeTab = defineModel<string>('activeTab', { default: NOTICE_GROUP.SYSTEM });
const historyPage = ref(1);
const historyPageSize = ref(10);
const historyTotal = ref(0);
const historyRows = ref<MessageVO[]>([]);
const historyLoading = ref(false);
const historyFailed = ref(false);
const expandedMessageIds = ref<Set<string>>(new Set());
const expandableMessageIds = ref<Set<string>>(new Set());
const loading = ref(false);
const loadFailed = ref(false);
const noticeBoxRef = ref<HTMLElement>();
const newsList = computed(() => noticeStore.state.notices);
const safeContents = ref<Record<string, string>>({});
let refreshSequence = 0;
let historySequence = 0;
let resizeObserver: ResizeObserver | undefined;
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
  if (props.expanded) void refreshHistory();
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
      category: activeTab.value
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

watch(activeTab, () => {
  expandedMessageIds.value = new Set();
  historySequence++;
  historyLoading.value = false;
  if (!props.expanded) return;
  historyRows.value = [];
  historyTotal.value = 0;
  if (historyPage.value !== 1) {
    historyPage.value = 1;
    return;
  }
  void refreshHistory();
});

watch([historyPage, historyPageSize], () => {
  if (props.expanded) {
    expandedMessageIds.value = new Set();
    historyRows.value = [];
    void refreshHistory();
  }
});

watch([activeTab, historyPage, historyPageSize], async () => {
  await nextTick();
  noticeBoxRef.value?.querySelector('.content-box')?.scrollTo({ top: 0 });
});

// 只监听消息盒子同步，切换分类与标记已读不额外请求。
watch(newsList, (current, previous) => {
  if (!props.expanded) return;
  const latestId = (items: NoticeItem[]) => items.find(item => item.category === activeTab.value)?.messageId;
  if (latestId(current) !== latestId(previous)) void refreshHistory();
});

onBeforeUnmount(() => {
  historySequence++;
  resizeObserver?.disconnect();
});

const tabCount = computed(() => noticeStore.counts);
const currentNewsList = computed(() => newsList.value.filter(item => !item.read && item.category === activeTab.value));
const displayedMessages = computed(() =>
  props.expanded
    ? historyRows.value.map(item => ({
        ...item,
        read: noticeStore.recent.get(String(item.messageId)),
        time: item.createTime ?? ''
      }))
    : currentNewsList.value
);
type DisplayedMessage = Pick<NoticeItem, 'messageId' | 'path'> & { read?: boolean };

const isLoading = computed(() => (props.expanded ? historyLoading.value : loading.value));
const showLoadError = computed(() => (props.expanded ? historyFailed.value : loadFailed.value));
const reloadList = () => (props.expanded ? refreshHistory() : refreshMessages());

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
  if (props.expanded) {
    const categoryName =
      activeTab.value === NOTICE_GROUP.NOTICE ? '通知' : activeTab.value === NOTICE_GROUP.WORKFLOW ? '工作' : '系统';
    return `暂无${categoryName}消息记录`;
  }
  if (activeTab.value === NOTICE_GROUP.NOTICE) {
    return '暂无未读通知公告';
  }
  if (activeTab.value === NOTICE_GROUP.WORKFLOW) {
    return '暂无未读工作流消息';
  }
  return '暂无未读系统消息';
});

const markRead = (current: DisplayedMessage) => {
  if (current.read === false && current.messageId != null) noticeStore.markReadBatch([current.messageId]);
};

const openNotice = async (current: DisplayedMessage) => {
  const path = current.path;
  if (!path) return;
  markRead(current);
  const failure = await router.push(path);
  if (!failure || router.currentRoute.value.fullPath === router.resolve(path).fullPath) {
    emit('navigate');
  }
};

const readAll = () => {
  noticeStore.markReadBatch(currentNewsList.value.flatMap(item => (item.messageId == null ? [] : [item.messageId])));
};
</script>

<style lang="scss" scoped>
.layout-navbars-breadcrumb-user-news {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;

  .head-box :deep(.el-radio-group) {
    display: flex;
    flex-wrap: nowrap;
    gap: 12px;
    padding: 0;
  }

  .head-box :deep(.el-radio-button + .el-radio-button) {
    margin-left: 0;
  }

  .head-box :deep(.el-radio-button__inner) {
    padding: 7px 12px;
    border: 0 !important;
    border-radius: var(--app-radius-sm) !important;
    background: transparent;
    box-shadow: none !important;
    color: var(--app-text-muted);
    transition:
      background-color 0.2s ease,
      color 0.2s ease;
  }

  .head-box :deep(.el-radio-button.is-active .el-radio-button__inner) {
    color: var(--app-accent-strong);
    background: var(--app-accent-soft);
    font-weight: 600;
  }

  .head-box {
    display: flex;
    flex: 0 0 auto;

    box-sizing: border-box;
    color: var(--app-text-title);
    justify-content: space-between;
    min-height: 34px;
    align-items: center;
    padding: 0;
    gap: 12px;

    .head-box-title {
      font-size: 12px;
      font-weight: 600;
    }

    .head-box-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 16px;
      min-width: 0;
    }

    .head-box-toggle {
      font-weight: 500;
    }
  }

  .message-tabs {
    flex: 0 0 auto;
    padding: 4px;
    border-radius: var(--app-radius-md);
    background: var(--app-elevated-soft-bg);

    :deep(.el-tabs__header) {
      margin-bottom: 0;
    }

    :deep(.el-tabs__nav-wrap::after),
    :deep(.el-tabs__active-bar) {
      display: none;
    }

    :deep(.el-tabs__nav) {
      --message-tab-index: 0;
      position: relative;
      isolation: isolate;
      width: 100%;
      gap: 0;

      &:has([id='tab-notice'][aria-selected='true']) {
        --message-tab-index: 1;
      }

      &:has([id='tab-workflow'][aria-selected='true']) {
        --message-tab-index: 2;
      }

      &::before {
        content: '';
        position: absolute;
        inset: 0 auto 0 0;
        z-index: -1;
        width: calc(100% / 3);
        border-radius: var(--app-radius-sm);
        background: var(--app-surface-bg);
        box-shadow: var(--app-shadow-sm);
        transform: translateX(calc(var(--message-tab-index) * 100%));
        transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }
    }

    :deep(.el-tabs__item) {
      flex: 1 1 0;
      font-size: 13px;
      height: 36px;
      padding: 0 12px !important;
      margin: 0;
      color: var(--app-text-muted);
      border: 0;
      background: transparent;
      transition: color 0.2s ease;

      &:hover {
        color: var(--app-accent-strong);
      }

      &.is-active {
        color: var(--app-accent-strong);
        font-weight: 600;
      }
    }

    .message-tab-label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .message-tab-count {
      display: inline-flex;

      :deep(.el-badge__content) {
        height: 18px;
        min-width: 18px;
        padding: 0 5px;
        border: 0;
        border-radius: 9px;
        font-size: 11px;
        line-height: 18px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      :deep(.el-tabs__nav::before),
      :deep(.el-tabs__item) {
        transition: none;
      }
    }
  }

  .history-footer {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: flex-end;
    padding: 4px 0 0;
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
    padding: 2px 2px 4px;
    scrollbar-gutter: stable;

    .content-box-item {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      padding: 12px;
      margin: 0 0 8px;
      border: 1px solid var(--app-surface-border);
      border-radius: var(--app-radius-base);
      background: var(--app-surface-bg);
      transition:
        border-color 0.2s ease,
        background-color 0.2s ease;

      &:last-child {
        margin-bottom: 0;
      }

      &:hover {
        border-color: var(--el-color-primary-light-5);
        background: var(--app-elevated-soft-bg);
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
        gap: 8px;
        min-width: 0;
      }

      .message-read-status {
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
        gap: 5px;
        font-size: 12px;
        color: var(--app-text-muted);

        &.is-unread {
          color: var(--el-color-danger);
        }
      }

      .unread-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: currentColor;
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
        font-size: 14px;
        font-weight: 600;
        color: var(--app-text-title);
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
      padding: 0;
      row-gap: 8px;
    }

    .head-box-actions {
      margin-left: auto;
      flex-wrap: wrap;
    }
  }

  :deep(.el-empty__description p) {
    font-size: 13px;
  }
}
</style>
