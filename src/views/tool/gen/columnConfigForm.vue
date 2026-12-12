<template>
  <div class="column-editor">
    <aside ref="columnList" class="column-list" aria-label="字段列表">
      <button
        v-for="(item, index) in items"
        :key="item.column.columnId"
        type="button"
        class="column-list-item"
        :data-column-index="index"
        :class="{ 'is-active': index === activeIndex }"
        :aria-current="index === activeIndex ? 'true' : undefined"
        @click="emit('select', index)"
      >
        <span class="column-list-name">{{ item.column.columnName }}</span>
        <span class="column-list-comment">{{ item.draft.columnComment || '—' }}</span>
      </button>
    </aside>
    <div class="column-editor-content">
      <el-form ref="formRef" :model="draft" :rules="rules" label-position="top" @submit.prevent>
        <section class="rule-section">
          <h4>前端规则</h4>
          <div class="rule-grid">
            <el-form-item label="字段描述">
              <el-input v-model="draft.columnComment" />
            </el-form-item>
            <el-form-item label="使用场景">
              <el-checkbox-group v-model="draft.scenes" class="scene-options" @change="handleScenesChange">
                <el-checkbox v-for="scene in scenes" :key="scene.key" :value="scene.key">{{ scene.label }}</el-checkbox>
              </el-checkbox-group>
            </el-form-item>
            <el-form-item label="显示组件">
              <el-select v-model="draft.htmlType" @change="handleHtmlTypeChange">
                <el-option v-for="option in htmlTypes" :key="option.value" v-bind="option" />
              </el-select>
            </el-form-item>
            <el-form-item label="字典类型">
              <el-select
                v-model="draft.dictType"
                filterable
                clearable
                value-on-clear=""
                :loading="dictLoading"
                :disabled="!supportsDictionary(draft.htmlType)"
                @visible-change="handleDictVisible"
              >
                <el-option
                  v-for="dict in dictOptions"
                  :key="dict.dictType"
                  :label="dict.dictName"
                  :value="dict.dictType"
                >
                  <span>{{ dict.dictName }}</span>
                  <span class="dict-option-code">{{ dict.dictType }}</span>
                </el-option>
              </el-select>
            </el-form-item>
          </div>
        </section>
        <section class="rule-section">
          <h4>后端规则</h4>
          <div class="rule-grid">
            <el-form-item label="Java 属性" prop="javaField">
              <el-input v-model.trim="draft.javaField" />
            </el-form-item>
            <el-form-item label="Java 类型">
              <el-select v-model="draft.javaType" @change="handleJavaTypeChange">
                <el-option v-for="type in javaTypeOptions" :key="type" :label="type" :value="type" />
              </el-select>
            </el-form-item>
            <el-form-item label="查询方式">
              <el-select v-model="draft.queryType" :disabled="!draft.scenes.includes('isQuery')">
                <el-option v-for="option in queryTypes" :key="option.value" v-bind="option" />
              </el-select>
            </el-form-item>
            <el-form-item label="字段约束">
              <div class="scene-options">
                <el-checkbox v-model="draft.required">必填校验</el-checkbox>
                <el-checkbox v-model="draft.unique">组合唯一</el-checkbox>
                <el-checkbox v-model="draft.sort" :disabled="!draft.sort && !sortableTypes.includes(draft.javaType)">
                  列表排序
                </el-checkbox>
              </div>
            </el-form-item>
          </div>
          <div class="rule-hint" :class="{ 'is-placeholder': !draft.sort || !otherSortField }">
            <template v-if="draft.sort && otherSortField">应用后将替换当前排序字段 {{ otherSortField }}</template>
            <template v-else>排序字段仅能设置一个</template>
          </div>
          <div class="rule-hint" :class="{ 'is-placeholder': draft.htmlType !== 'switch' || frontendType !== 'react' }">
            React 模板使用字典开关时，请选择对应字典类型。
          </div>
        </section>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { FormRules } from 'element-plus';
import type { DictTypeVO } from '@/api/system/dict/type/types';
import type { ColumnEditorDraft, ColumnEditorItem } from './columnRules';
import {
  htmlTypes,
  isEnabled,
  isValidJavaField,
  queryTypes,
  scenes,
  sortableTypes,
  supportsDictionary
} from './columnRules';

const props = defineProps<{
  items: ColumnEditorItem[];
  activeIndex: number;
  otherSortField?: string;
  usedJavaFields: string[];
  frontendType: string;
  dictOptions: DictTypeVO[];
  dictLoading: boolean;
}>();
const emit = defineEmits<{
  select: [index: number];
  loadDictionaries: [];
}>();
const activeItem = computed(() => props.items[props.activeIndex]);
const draft = computed(() => activeItem.value?.draft);
const columnList = ref<HTMLElement>();
const formRef = ref<ElFormInstance>();
const javaTypeOptions = computed(() => {
  const javaType = draft.value?.javaType;
  return [...new Set(['String', ...sortableTypes, 'Boolean', javaType].filter(Boolean))];
});
const rules: FormRules = {
  javaField: [
    { required: true, whitespace: true, message: '请输入 Java 属性', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        callback(value && !isValidJavaField(value) ? new Error('Java 属性需为合法标识符') : undefined);
      },
      trigger: 'blur'
    },
    {
      validator: (_rule, value, callback) => {
        callback(value && props.usedJavaFields.includes(value) ? new Error('Java 属性已被其他字段使用') : undefined);
      },
      trigger: 'blur'
    }
  ]
};

const handleDictVisible = (visible: boolean) => {
  if (visible) emit('loadDictionaries');
};

const handleHtmlTypeChange = (htmlType: string) => {
  if (draft.value && !supportsDictionary(htmlType)) draft.value.dictType = '';
};

const handleScenesChange = (selectedScenes: string[]) => {
  if (!draft.value) return;
  if (selectedScenes.includes('isQuery')) {
    if (!draft.value.queryType) draft.value.queryType = 'EQ';
  } else {
    draft.value.queryType = '';
  }
};

const handleJavaTypeChange = () => {
  if (draft.value && !sortableTypes.includes(draft.value.javaType)) draft.value.sort = false;
};

const scrollActiveColumnIntoView = async () => {
  await nextTick();
  const list = columnList.value;
  const activeButton = list?.querySelector<HTMLElement>(`[data-column-index="${props.activeIndex}"]`);
  if (!list || !activeButton) return;
  const listBounds = list.getBoundingClientRect();
  const buttonBounds = activeButton.getBoundingClientRect();
  if (buttonBounds.top < listBounds.top) {
    list.scrollTop -= listBounds.top - buttonBounds.top;
  } else if (buttonBounds.bottom > listBounds.bottom) {
    list.scrollTop += buttonBounds.bottom - listBounds.bottom;
  }
};

watch(() => props.activeIndex, scrollActiveColumnIntoView, { immediate: true });

const validate = async () => {
  if (!(await formRef.value?.validate().catch(() => false))) return false;
  return true;
};

const focusFirstError = () => {
  const field = formRef.value?.fields.find(item => item.validateState === 'error');
  if (!field) return;
  formRef.value?.scrollToField(field.propString);
  field.$el?.querySelector<HTMLElement>('input, textarea, [tabindex="0"]')?.focus({ preventScroll: true });
};

defineExpose({ validate, focusFirstError });
</script>

<style scoped>
.column-editor {
  display: grid;
  grid-template-columns: minmax(180px, 0.28fr) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 16px;
  height: 100%;
}

.column-list {
  min-width: 0;
  min-height: 0;
  overflow: hidden auto;
  overscroll-behavior-y: contain;
  border: 1px solid var(--app-surface-border);
  border-radius: var(--el-border-radius-base);
}

.column-list-item {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: transparent;
  color: var(--el-text-color-primary);
  text-align: left;
  cursor: pointer;
}

.column-list-item:hover {
  background: var(--el-fill-color-light);
}

.column-list-item.is-active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  box-shadow: inset 3px 0 var(--el-color-primary);
}

.column-list-name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.column-list-comment {
  overflow: hidden;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.column-editor-content {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.column-editor-content :deep(.el-form) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  gap: 12px;
  overflow: hidden auto;
  overscroll-behavior-y: contain;
}

.rule-section {
  flex: none;
  padding: 12px 14px;
  border: 1px solid var(--app-surface-border);
  border-radius: var(--el-border-radius-base);
}

.rule-section + .rule-section {
  margin-top: 0;
}

.rule-section h4 {
  margin: 0 0 12px;
  color: var(--el-text-color-primary);
  font-size: 14px;
  font-weight: 600;
}

.rule-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}

.rule-grid :deep(.el-form-item) {
  min-width: 0;
  margin-bottom: 0;
}

.rule-grid :deep(.el-form-item__label) {
  margin-bottom: 4px;
}

.rule-grid :deep(.el-form-item__content) {
  min-height: 32px;
}

.rule-grid :deep(.el-form-item.is-error) {
  margin-bottom: 12px;
}

.rule-grid :deep(.el-select) {
  width: 100%;
}

.scene-options {
  display: flex;
  flex-wrap: wrap;
  gap: 0 14px;
}

.scene-options :deep(.el-checkbox) {
  margin-right: 0;
}

.rule-hint {
  min-height: 18px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.rule-hint.is-placeholder {
  visibility: hidden;
}

.dict-option-code {
  float: right;
  margin-left: 20px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

@media (max-width: 600px) {
  .column-editor {
    grid-template-columns: minmax(125px, 0.34fr) minmax(0, 1fr);
    gap: 10px;
  }

  .rule-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
