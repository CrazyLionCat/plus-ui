<template>
  <div class="layout-navbars-breadcrumb-user-news" :class="{ 'is-expanded': expanded }">
    <div class="head-box">
      <div class="head-box-title">{{ expanded ? '未读消息' : '消息盒子' }}</div>
      <div class="head-box-actions">
        <el-button class="head-box-btn" type="primary" link :disabled="busy || !currentNewsList.length" @click="readAll">当前列表已读</el-button>
        <el-tooltip v-if="!expanded" content="展开消息盒子" placement="top">
          <el-button aria-label="展开消息盒子" type="primary" link icon="FullScreen" @click="emit('expand')" />
        </el-tooltip>
      </div>
    </div>
    <el-tabs v-model="activeTab" class="message-tabs" stretch>
      <el-tab-pane :label="`系统 ${tabCount.system}`" name="system"></el-tab-pane>
      <el-tab-pane :label="`通知 ${tabCount.notice}`" name="notice"></el-tab-pane>
      <el-tab-pane :label="`工作 ${tabCount.workflow}`" name="workflow"></el-tab-pane>
    </el-tabs>
    <div v-loading="loading" class="content-box">
      <el-empty v-if="loadFailed" description="消息加载失败">
        <el-button type="primary" link @click="refreshMessages">重新加载</el-button>
      </el-empty>
      <template v-else-if="currentNewsList.length > 0">
        <div v-for="(v, k) in currentNewsList" :key="v.messageId ?? k" class="content-box-item">
          <div class="item-conten">
            <div class="content-box-header">
              <div class="content-box-title">{{ v.title || '消息' }}</div>
              <el-button v-if="v.path" class="detail-action" type="primary" link :disabled="busy" @click="openNotice(v)">
                查看详情 <el-icon><ArrowRight /></el-icon>
              </el-button>
            </div>
            <div>{{ v.message }}</div>
            <div v-if="v.content" class="content-box-msg" v-html="safeContents[String(v.messageId)] || ''"></div>
            <div class="content-box-footer">
              <span class="content-box-time">{{ v.time }}</span>
              <el-button v-if="v.messageId != null" class="read-action" type="primary" link :disabled="busy" @click="markRead(v)">已读</el-button>
            </div>
          </div>
        </div>
      </template>
      <el-empty v-else :description="emptyDescription"></el-empty>
    </div>
  </div>
</template>

<script setup lang="ts" name="layoutBreadcrumbUserNews">
import router from '@/router';
import { useNoticeStore } from '@/store/modules/notice';
import type { NoticeItem } from '@/store/modules/notice';
import { markMessagesRead } from '@/api/system/message';
import { NOTICE_GROUP } from '@/utils/push-message';
import { initMessageBox } from '@/utils/push';
import { resolveOssContent } from '@/utils/ossContent';
import { sanitizeHtml } from '@/utils/sanitize';

withDefaults(defineProps<{ expanded?: boolean }>(), { expanded: false });
const emit = defineEmits<{ expand: []; navigate: [] }>();
const noticeStore = useNoticeStore();

const activeTab = defineModel<string>('activeTab', { default: NOTICE_GROUP.SYSTEM });
const loading = ref(false);
const loadFailed = ref(false);
const busy = ref(false);
const newsList = computed(() => noticeStore.state.notices);
const safeContents = ref<Record<string, string>>({});
let refreshSequence = 0;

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

onMounted(refreshMessages);

// 消息正文可能包含富文本和 OSS 标记；仅在列表变化时解析，过期结果不覆盖新列表。
watch(newsList, async (items, _previous, onCleanup) => {
  let cancelled = false;
  onCleanup(() => { cancelled = true; });
  const contents = await Promise.all(items.filter(item => item.content && item.messageId != null).map(async item => {
    const html = await resolveOssContent(item.content!);
    return [String(item.messageId), sanitizeHtml(html)] as const;
  }));
  if (!cancelled) {
    safeContents.value = Object.fromEntries(contents);
  }
}, { immediate: true });

const tabCount = computed(() => noticeStore.state.counts);

const currentNewsList = computed(() => {
  return newsList.value.filter(item => {
    return (item.category || NOTICE_GROUP.SYSTEM) === activeTab.value;
  });
});

const emptyDescription = computed(() => {
  if (activeTab.value === NOTICE_GROUP.NOTICE) {
    return '暂无通知公告消息';
  }
  if (activeTab.value === NOTICE_GROUP.WORKFLOW) {
    return '暂无工作流消息';
  }
  return '暂无系统消息';
});

// 已读失败时保留消息供重试，成功后同步未读总数并补充列表。
const markRead = async (current: NoticeItem) => {
  if (busy.value || current.messageId == null) return false;
  busy.value = true;
  try {
    await markMessagesRead([current.messageId]);
    noticeStore.markReadBatch([current.messageId]);
    void refreshMessages();
    return true;
  } catch {
    return false;
  } finally {
    busy.value = false;
  }
};

const openNotice = async (current: NoticeItem) => {
  if (await markRead(current) && current.path) {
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
    void refreshMessages();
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

  .head-box {
    display: flex;
    border-bottom: 1px solid var(--app-surface-border);
    box-sizing: border-box;
    color: var(--app-text-title);
    justify-content: space-between;
    height: 40px;
    align-items: center;
    padding: 0 2px 10px;

    .head-box-title {
      font-size: 14px;
      font-weight: 600;
    }

    .head-box-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .head-box-btn {
      color: var(--app-accent-strong);
      font-size: 12px;
      font-weight: 600;
      opacity: 0.8;

      &:hover {
        opacity: 1;
      }
    }
  }

  .message-tabs {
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
      margin: 4px 0;
      border-radius: 12px;
      transition:
        background-color 0.2s ease,
        transform 0.2s ease;

      &:hover {
        background: var(--app-accent-soft);
        transform: translateY(-1px);
      }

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
    .content-box {
      height: min(60vh, 600px);

      .content-box-item {
        border: 1px solid var(--app-surface-border);
        margin-bottom: 10px;
      }

      .content-box-msg {
        display: block;
        overflow: visible;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
    }
  }

  @media (max-width: 768px) {
    &.is-expanded .content-box {
      height: calc(100dvh - 200px);
    }
  }

  :deep(.el-empty__description p) {
    font-size: 13px;
  }
}
</style>
