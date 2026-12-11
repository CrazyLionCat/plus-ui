<template>
  <el-popover
    v-model:visible="visible"
    placement="bottom-end"
    :popper-options="{ modifiers: [{ name: 'preventOverflow', options: { padding: 16 } }] }"
    trigger="click"
    :width="288"
    popper-class="navbar-tools-popover"
    :hide-after="0"
  >
    <template #reference>
      <button ref="triggerRef" class="navbar-tools-trigger" type="button" aria-label="工具" :aria-expanded="visible">
        <el-icon><Grid /></el-icon>
      </button>
    </template>
    <div class="navbar-tools">
      <div class="tool-shortcuts">
        <button type="button" @click="openSearch">
          <el-icon><Search /></el-icon>
          <span>搜索</span>
        </button>
        <button type="button" :aria-pressed="isDark" @click="isDark = !isDark">
          <el-icon>
            <Sunny v-if="isDark" />
            <Moon v-else />
          </el-icon>
          <span>{{ isDark ? '浅色主题' : '深色主题' }}</span>
        </button>
        <button type="button" @click="openLink('https://plus-doc.dromara.org/')">
          <el-icon><QuestionFilled /></el-icon>
          <span>帮助文档</span>
        </button>
        <button type="button" :disabled="!isSupported" @click="toggleFullscreen">
          <el-icon><FullScreen /></el-icon>
          <span>{{ isFullscreen ? '退出全屏' : '全屏' }}</span>
        </button>
      </div>
      <div class="tool-option">
        <span>语言</span>
        <el-radio-group
          :model-value="appStore.language"
          class="tool-options"
          size="small"
          aria-label="语言"
          @change="changeLanguage"
        >
          <el-radio-button value="zh_CN">中文</el-radio-button>
          <el-radio-button value="en_US">English</el-radio-button>
        </el-radio-group>
      </div>
      <div class="tool-option">
        <span>显示密度</span>
        <el-radio-group v-model="appStore.size" class="tool-options" size="small" aria-label="显示密度">
          <el-radio-button value="large">宽松</el-radio-button>
          <el-radio-button value="default">标准</el-radio-button>
          <el-radio-button value="small">紧凑</el-radio-button>
        </el-radio-group>
      </div>
      <div class="tool-links">
        <button type="button" @click="openLink('https://gitee.com/dromara/RuoYi-Vue-Plus')">
          <svg-icon icon-class="github" />
          源码
        </button>
        <button v-if="showSettings" type="button" @click="openSettings">
          <el-icon><Setting /></el-icon>
          主题设置
        </button>
      </div>
    </div>
  </el-popover>
  <el-tooltip
    content="工具"
    placement="bottom"
    :show-after="300"
    :hide-after="0"
    :disabled="visible"
    virtual-triggering
    :virtual-ref="triggerRef"
  />
</template>

<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store/modules/app';

defineProps<{ showSettings: boolean }>();
const emit = defineEmits<{ search: []; settings: [] }>();
const appStore = useAppStore();
const { locale } = useI18n();
const visible = defineModel<boolean>('visible', { default: false });
const triggerRef = ref<HTMLElement>();
const isDark = useDark({ storageKey: 'useDarkKey', valueDark: 'dark', valueLight: 'light' });
const { isFullscreen, isSupported, toggle } = useFullscreen();

useEventListener(document, 'keydown', event => {
  if (event.key === 'Escape' && !event.defaultPrevented && visible.value) {
    visible.value = false;
    triggerRef.value?.focus();
    event.preventDefault();
  }
});

const openSearch = () => {
  visible.value = false;
  emit('search');
};
const openSettings = () => {
  visible.value = false;
  emit('settings');
};
const openLink = (url: string) => {
  visible.value = false;
  window.open(url, '_blank', 'noopener,noreferrer');
};
const toggleFullscreen = async () => {
  visible.value = false;
  try {
    await toggle();
  } catch {
    ElMessage.warning('浏览器未能切换全屏，请重试');
  }
};
const changeLanguage = (value: string | number | boolean | undefined) => {
  const language = String(value);
  locale.value = language;
  appStore.changeLanguage(language);
  ElMessage.success(language === 'en_US' ? 'Switch Language Successful!' : '切换语言成功！');
};
</script>

<style lang="scss" scoped>
.navbar-tools-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--navbar-control-size, 40px);
  height: var(--navbar-control-size, 40px);
  padding: 0;
  border: 0;
  border-radius: 12px;
  color: var(--app-text-muted);
  background: transparent;
  cursor: pointer;
  font-size: var(--navbar-tools-icon-size, 20px);
  transition:
    background-color 0.2s,
    color 0.2s;

  &:hover,
  &[aria-expanded='true'] {
    color: var(--app-accent-strong);
    background: var(--app-accent-soft);
  }
}
.navbar-tools {
  padding: 4px;
  color: var(--app-text-title);

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 0;
    border-radius: var(--app-radius-md);
    color: inherit;
    background: transparent;
    font: inherit;
    cursor: pointer;

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    &:hover,
    &:focus-visible {
      color: var(--app-accent-strong);
      background: var(--app-accent-soft);
    }
  }
}
.tool-shortcuts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 12px;

  button {
    min-height: 42px;
    background: var(--app-elevated-soft-bg);
  }
}
.tool-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;

  .tool-options {
    display: flex;
    flex-wrap: nowrap;
    gap: 6px;
    width: 156px;

    :deep(.el-radio-button) {
      flex: 1 1 0;
      min-width: 0;
      margin: 0;
    }

    :deep(.el-radio-button__inner) {
      width: 100%;
      padding: 8px 6px;
      border-left: 1px solid var(--el-border-color);
    }

    :deep(.el-radio-button.is-active .el-radio-button__inner) {
      border-color: var(--el-color-primary);
    }
  }
}
.tool-links {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
  padding-top: 8px;
  border-top: 1px solid var(--app-surface-border);

  button {
    padding: 8px;
  }
}
</style>
