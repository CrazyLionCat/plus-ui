<template>
  <span class="device-value">
    <svg-icon v-if="typeof icon === 'string'" :icon-class="icon" class="brand-icon" />
    <Icon v-else-if="icon" :icon="icon" class="brand-icon" aria-hidden="true" />
    <el-icon v-else-if="value" class="fallback-icon"><Monitor v-if="kind === 'system'" /><Connection v-else /></el-icon>
    {{ value || '-' }}
  </span>
</template>
<script setup lang="ts">
import { Icon, type IconifyIcon } from '@iconify/vue';
import edge from '@iconify-icons/logos/microsoft-edge';
import opera from '@iconify-icons/logos/opera';
import firefox from '@iconify-icons/logos/firefox';
import brave from '@iconify-icons/logos/brave';
import chrome from '@iconify-icons/logos/chrome';
import safari from '@iconify-icons/logos/safari';
import internetExplorer from '@iconify-icons/logos/internetexplorer';
import android from '@iconify-icons/logos/android-icon';
import windows from '@iconify-icons/logos/microsoft-windows-icon';
import ubuntu from '@iconify-icons/logos/ubuntu';
import linux from '@iconify-icons/logos/linux-tux';
import apple from '@iconify-icons/simple-icons/apple';

const props = defineProps<{ value?: string; kind: 'browser' | 'system' }>();
const browserIcons: [RegExp, string | IconifyIcon][] = [
  [/^(wxwork|windowswechat|micromessenger|miniprogram)$/i, 'wechat'],
  [/^qqbrowser$/i, 'qq'],
  [/^(msedge|edge|edg)(?:\b|\/)/i, edge],
  [/^(opera|opr)(?:\b|\/)/i, opera],
  [/firefox/i, firefox],
  [/brave/i, brave],
  [/chrome|chromium/i, chrome],
  [/safari/i, safari],
  [/^(internet explorer|ie|msie|msie11|iemobile|trident)/i, internetExplorer]
];
const systemIcons: [RegExp, IconifyIcon][] = [
  [/android/i, android],
  [/iphone|ipad|ipod|ios|yphone|ypad|ypod/i, apple],
  [/mac|os\s*x|darwin/i, apple],
  [/windows/i, windows],
  [/ubuntu/i, ubuntu],
  [/linux/i, linux]
];

const icon = computed(() => (props.kind === 'browser' ? browserIcons : systemIcons).find(([pattern]) => pattern.test(props.value || ''))?.[1] || '');
</script>
<style lang="scss" scoped>
.device-value { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; white-space: nowrap; }
.fallback-icon { flex-shrink: 0; color: var(--el-text-color-secondary); font-size: 17px; }
.brand-icon { flex-shrink: 0; width: 18px; height: 18px; }
</style>
