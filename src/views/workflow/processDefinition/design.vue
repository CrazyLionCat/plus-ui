<template>
  <div ref="container" class="warm-flow-designer-page">
    <iframe ref="iframe" :src="iframeUrl" frameborder="0" class="warm-flow-designer-page__iframe"></iframe>
  </div>
</template>

<script setup name="WarmFlow" lang="ts">
import { onMounted } from 'vue';
import { useRoute } from 'vue-router';
import tab from '@/plugins/tab';
import { useWarmFlowFrame } from '@/utils/useWarmFlowFrame';

const route = useRoute();
// definitionId为需要查询的流程定义id，
// disabled为是否可编辑, 例如：查看的时候不可编辑，不可保存
const iframeUrl = ref('');
const baseUrl = import.meta.env.VITE_APP_BASE_API;

const iframe = useWarmFlowFrame(close);
const open = async (definitionId, disabled) => {
  iframeUrl.value = baseUrl + `/warm-flow-ui/index.html?id=${definitionId}`;
};
/** 关闭按钮 */
function close() {
  const obj = {
    path: '/workflow/processDefinition',
    query: { activeName: route.query.activeName }
  };
  tab.closeOpenPage(obj);
}

onMounted(() => {
  open(route.query.definitionId, route.query.disabled);
});

/**
 * 对外暴露子组件方法
 */
defineExpose({
  open
});
</script>

<style lang="scss" scoped>
.warm-flow-designer-page {
  width: 100%;
  height: calc(100vh - 123px);
  overflow: hidden;
}

.with-fixed-header.with-tags-view .warm-flow-designer-page {
  height: calc(100vh - 129px);
}

.warm-flow-designer-page__iframe {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
