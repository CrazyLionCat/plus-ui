<template>
  <div ref="pageRef" class="gen-edit-page" :style="{ height: `${pageHeight}px` }">
    <el-card v-loading="loading || saving" shadow="never" class="gen-edit-card">
      <div class="gen-edit-toolbar">
        <div class="gen-edit-tabbar">
          <el-tabs v-model="activeName" class="gen-edit-tabs">
            <el-tab-pane label="生成配置" name="genInfo" />
            <el-tab-pane label="字段配置" name="columnInfo" />
          </el-tabs>
          <div class="gen-edit-actions">
            <span v-if="hasChanges" class="unsaved-state" role="status">未保存</span>
            <el-button data-action="cancel" :disabled="saving" @click="close">返回</el-button>
            <el-button
              data-action="cancel"
              type="info"
              icon="Refresh"
              :disabled="loading || saving"
              @click="resetDetail"
            >
              重置
            </el-button>
            <el-button
              data-action="submit"
              type="primary"
              :loading="saving"
              :disabled="loading || loadError"
              @click="submitForm"
            >
              保存
            </el-button>
          </div>
        </div>
        <el-result v-if="loadError" icon="error" title="加载生成配置失败">
          <template #extra>
            <el-button data-action="sync" @click="loadDetail">重新加载</el-button>
          </template>
        </el-result>
        <div v-if="!loadError" v-show="activeName === 'genInfo'" class="gen-edit-panel config-panel">
          <div class="config-form">
            <basic-info-form ref="basicInfo" :info="info" />
            <gen-info-form ref="genInfo" :info="info" :columns="columns" />
          </div>
        </div>
        <div v-if="!loadError" v-show="activeName === 'columnInfo'" class="gen-edit-panel columns-pane">
          <el-table :data="columns" row-key="columnId" height="100%" border class="columns-table">
            <el-table-column label="字段" width="140" fixed="left" align="center">
              <template #default="{ row }">
                <div class="column-name">{{ row.columnName }}</div>
                <div class="cell-detail">{{ row.columnType || '—' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="字段描述" min-width="150" show-overflow-tooltip align="center">
              <template #default="{ row }">{{ row.columnComment || '—' }}</template>
            </el-table-column>
            <el-table-column label="Java 属性" width="140" show-overflow-tooltip align="center">
              <template #default="{ row }">
                <div>{{ row.javaField || '—' }}</div>
                <div v-if="row.javaType" class="cell-detail">{{ row.javaType }}</div>
              </template>
            </el-table-column>
            <el-table-column label="前端规则" align="center">
              <el-table-column v-for="scene in scenes" :key="scene.key" :label="scene.label" width="55" align="center">
                <template #default="{ row }">
                  <span v-if="isEnabled(row[scene.key])" class="scene-enabled" role="img" aria-label="已启用">
                    <el-icon><Check /></el-icon>
                  </span>
                  <span v-else class="cell-detail" role="img" aria-label="未启用">–</span>
                </template>
              </el-table-column>
              <el-table-column label="组件 / 字典" width="100" show-overflow-tooltip align="center">
                <template #default="{ row }">
                  <div>{{ htmlLabels.get(row.htmlType) ?? (row.htmlType || '—') }}</div>
                  <div v-if="row.dictType" class="cell-detail">{{ dictNames.get(row.dictType) ?? row.dictType }}</div>
                </template>
              </el-table-column>
            </el-table-column>
            <el-table-column label="后端规则" width="140" align="center">
              <template #default="{ row }">
                <div class="constraints-summary">
                  <span v-if="isEnabled(row.isRequired)">必填</span>
                  <span v-if="uniqueColumnNames.has(row.columnName)">唯一</span>
                  <span v-if="sortColumnName === row.columnName">排序</span>
                  <span
                    v-if="
                      !isEnabled(row.isRequired) &&
                      !uniqueColumnNames.has(row.columnName) &&
                      sortColumnName !== row.columnName
                    "
                    class="cell-detail"
                  >
                    —
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="112" align="center" fixed="right" class-name="table-actions">
              <template #default="{ $index }">
                <el-button data-action="edit" type="primary" link @click="editColumn($index)">编辑配置</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </el-card>

    <el-dialog
      v-model="dialog.visible"
      :title="dialog.title"
      width="min(1040px, calc(100vw - 24px))"
      top="5vh"
      class="gen-column-dialog"
      append-to-body
      destroy-on-close
      :close-on-click-modal="false"
    >
      <column-config-form
        v-if="dialog.visible && editorItems.length"
        ref="columnConfig"
        :items="editorItems"
        :active-index="editingIndex"
        :other-sort-field="sortColumnName === editingColumn?.columnName ? undefined : sortColumnName"
        :used-java-fields="otherJavaFields"
        :frontend-type="info.frontendType"
        :dict-options="dictOptions"
        :dict-loading="dictLoading"
        @select="editColumn"
        @load-dictionaries="loadDictionaries"
      />
      <template #footer>
        <el-button data-action="view" type="info" :disabled="editingIndex <= 0" @click="editColumn(editingIndex - 1)">
          上一项
        </el-button>
        <el-button
          data-action="edit"
          type="primary"
          :disabled="editingIndex + 1 >= columns.length"
          @click="editColumn(editingIndex + 1)"
        >
          下一项
        </el-button>
        <el-button data-action="cancel" type="info" @click="resetEditingColumn">重置</el-button>
        <el-button data-action="cancel" type="info" @click="closeColumnDialog">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="GenEdit" lang="ts">
import { Check } from '@element-plus/icons-vue';
import { useElementBounding, useWindowScroll, useWindowSize } from '@vueuse/core';
import { ElMessageBox } from 'element-plus';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import type { DictTypeVO } from '@/api/system/dict/type/types';
import type { DbColumnVO, DbTableForm, DbTableVO } from '@/api/tool/gen/types';
import { optionselect as getDictOptionselect } from '@/api/system/dict/type';
import { getGenTable, updateGenTable } from '@/api/tool/gen';
import { useLoading } from '@/hooks/async/useLoading';
import { useDialogState } from '@/hooks/dialog/useDialogState';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import type { ColumnEditorDraft, ColumnEditorItem } from './columnRules';
import BasicInfoForm from './basicInfoForm.vue';
import ColumnConfigForm from './columnConfigForm.vue';
import {
  htmlTypes,
  isEnabled,
  isStatusColumn,
  isValidJavaField,
  scenes,
  sortableTypes,
  supportsDictionary
} from './columnRules';
import GenInfoForm from './genInfoForm.vue';

const route = useRoute();
const router = useRouter();
const activeName = ref('genInfo');
const pageRef = ref<HTMLElement>();
const { top: pageTop } = useElementBounding(pageRef);
const { height: viewportHeight } = useWindowSize();
const { y: scrollY } = useWindowScroll();
const pageHeight = computed(() => Math.max(320, viewportHeight.value - pageTop.value - scrollY.value - 12));
const { loading, withLoading } = useLoading(true);
const { loading: saving, withLoading: withSaving } = useLoading();
const { loading: dictLoading, withLoading: withDictLoading } = useLoading();
const { dialog, openDialog: openColumnDialog, closeDialog: closeColumnDialog } = useDialogState();
const loadError = ref(false);
const columns = ref<DbColumnVO[]>([]);
const defaultColumns = ref<DbColumnVO[]>([]);
const info = ref<Partial<DbTableVO>>({});
const defaultInfo = ref<Partial<DbTableVO>>({});
const editorItems = ref<ColumnEditorItem[]>([]);
const dictOptions = ref<DictTypeVO[]>([]);
let dictLoaded = false;
let loadSequence = 0;
let pendingLoads = 0;
const savedSnapshot = ref('');
const snapshot = () => JSON.stringify([info.value, columns.value]);
const hasChanges = computed(() => !!savedSnapshot.value && savedSnapshot.value !== snapshot());
const htmlLabels = new Map(htmlTypes.map(option => [option.value, option.label]));
const dictNames = computed(() => new Map(dictOptions.value.map(option => [option.dictType, option.dictName])));

const basicInfo = ref<InstanceType<typeof BasicInfoForm>>();
const genInfo = ref<InstanceType<typeof GenInfoForm>>();
const columnConfig = ref<InstanceType<typeof ColumnConfigForm>>();
const editingIndex = ref(-1);
const editingColumn = computed(() => columns.value[editingIndex.value]);
const otherJavaFields = computed(() =>
  columns.value.filter((_, index) => index !== editingIndex.value).map(column => column.javaField)
);
const findColumn = (name?: string) =>
  name
    ? (columns.value.find(column => column.columnName === name) ??
      columns.value.find(column => column.javaField === name))
    : undefined;
const toColumnName = (name?: string) => (name ? (findColumn(name)?.columnName ?? name) : '');
const toOptionValue = (name?: string) => (name ? (findColumn(name)?.javaField ?? name) : '');
const uniqueColumnNames = computed(
  () =>
    new Set<string>(info.value.enableUnique ? (info.value.uniqueFields ?? []).map(toColumnName).filter(Boolean) : [])
);
const sortColumnName = computed<string | undefined>(() =>
  info.value.enableSort ? findColumn(info.value.sortField)?.columnName : undefined
);

const loadDictionaries = async () => {
  if (dictLoaded || dictLoading.value) return;
  try {
    await withDictLoading(async () => {
      const response = await getDictOptionselect();
      dictOptions.value = response.data ?? [];
      dictLoaded = true;
    });
  } catch {
    // 请求层已提示失败，再次展开字典下拉框时重试。
  }
};

watch(activeName, name => {
  if (name === 'columnInfo') void loadDictionaries();
});

const editColumn = (index: number) => {
  if (!columns.value[index]) return;
  editingIndex.value = index;
  openColumnDialog('字段配置');
};

const createEditorDraft = (column: DbColumnVO, unique: boolean, sort: boolean): ColumnEditorDraft => {
  const draftScenes = scenes.filter(scene => isEnabled(column[scene.key])).map(scene => scene.key);
  return {
    columnComment: column.columnComment ?? '',
    javaField: column.javaField ?? '',
    javaType: column.javaType ?? '',
    htmlType: column.htmlType ?? '',
    queryType: draftScenes.includes('isQuery') ? column.queryType || 'EQ' : '',
    dictType: column.dictType ?? '',
    scenes: draftScenes,
    required: isEnabled(column.isRequired),
    unique,
    sort
  };
};

const findColumnIn = (items: DbColumnVO[], name?: string) =>
  name ? items.find(column => [column.javaField, column.columnName].includes(name)) : undefined;

const clearInvalidLinkedColumns = (items: DbColumnVO[]) => {
  const statusColumn = findColumnIn(items, info.value.statusField);
  if (info.value.statusField && (!statusColumn || !isStatusColumn(statusColumn))) {
    info.value.statusField = '';
  }
  const treeOrderColumn = findColumnIn(items, info.value.treeOrderField);
  if (info.value.treeOrderField && !sortableTypes.includes(treeOrderColumn?.javaType ?? '')) {
    info.value.treeOrderField = '';
  }
};

const updateColumnFromDraft = (item: ColumnEditorItem) => {
  const column = { ...item.column };
  const draft = item.draft;
  column.columnComment = draft.columnComment;
  column.javaField = draft.javaField;
  column.javaType = draft.javaType || item.column.javaType;
  column.htmlType = draft.htmlType || item.column.htmlType;
  column.queryType = draft.scenes.includes('isQuery') ? draft.queryType || 'EQ' : '';
  column.dictType = supportsDictionary(draft.htmlType) ? draft.dictType : '';
  for (const scene of scenes) {
    const enabled = draft.scenes.includes(scene.key);
    if (enabled !== isEnabled(column[scene.key])) column[scene.key] = enabled ? '1' : '0';
  }
  if (draft.required !== isEnabled(column.isRequired)) column.isRequired = draft.required ? '1' : '0';
  return column;
};

watch(
  editorItems,
  items => {
    if (!items.length) return;
    const nextColumns = items.map(updateColumnFromDraft);
    const columnsChanged = JSON.stringify(nextColumns) !== JSON.stringify(columns.value);
    if (columnsChanged) {
      for (const [index, nextColumn] of nextColumns.entries()) {
        const previousJavaField = columns.value[index]?.javaField;
        if (previousJavaField && previousJavaField !== nextColumn.javaField) {
          for (const key of linkedColumnOptions) {
            if (info.value[key] === previousJavaField) info.value[key] = nextColumn.javaField;
          }
        }
      }
      columns.value = nextColumns;
    }
    const uniqueFields = new Set<string>();
    for (const [index, item] of items.entries()) {
      if (item.draft.unique) uniqueFields.add(nextColumns[index].javaField);
    }
    info.value.uniqueFields = [...uniqueFields];
    info.value.enableUnique = uniqueFields.size > 0;
    const activeSortItem = items[editingIndex.value]?.draft.sort ? items[editingIndex.value] : undefined;
    const sortItem = activeSortItem ?? items.find(item => item.draft.sort);
    if (sortItem) {
      for (const item of items) {
        if (item !== sortItem) item.draft.sort = false;
      }
    }
    info.value.sortField = sortItem?.draft.javaField ?? '';
    info.value.enableSort = Boolean(sortItem);
    clearInvalidLinkedColumns(nextColumns);
  },
  { deep: true }
);

const resetEditingColumn = () => {
  const original = defaultColumns.value[editingIndex.value];
  const item = editorItems.value[editingIndex.value];
  if (!original || !item) return;
  item.column = { ...original };
  item.draft = createEditorDraft(
    original,
    Boolean(defaultInfo.value.enableUnique) &&
      (defaultInfo.value.uniqueFields ?? []).some(
        field => field === original.javaField || field === original.columnName
      ),
    Boolean(defaultInfo.value.enableSort) &&
      (defaultInfo.value.sortField === original.javaField || defaultInfo.value.sortField === original.columnName)
  );
};

const linkedColumnOptions = [
  'statusField',
  'treeCode',
  'treeName',
  'treeParentCode',
  'treeAncestorsField',
  'treeOrderField'
] as const;

const syncEditorColumns = () => {
  const nextColumns = editorItems.value.map(updateColumnFromDraft);
  for (const [index, nextColumn] of nextColumns.entries()) {
    const previousJavaField = columns.value[index]?.javaField;
    if (previousJavaField && previousJavaField !== nextColumn.javaField) {
      for (const key of linkedColumnOptions) {
        if (info.value[key] === previousJavaField) info.value[key] = nextColumn.javaField;
      }
    }
  }
  columns.value = nextColumns;
  info.value.uniqueFields = editorItems.value.filter(item => item.draft.unique).map(item => item.draft.javaField);
  info.value.enableUnique = info.value.uniqueFields.length > 0;
  const sortItem = editorItems.value.find(item => item.draft.sort);
  info.value.sortField = sortItem?.draft.javaField ?? '';
  info.value.enableSort = Boolean(sortItem);
  clearInvalidLinkedColumns(nextColumns);
};

const close = async () => {
  const current = router.currentRoute.value;
  const failure = await router.push({
    path: '/tool/gen',
    query: { t: Date.now().toString(), pageNum: route.query.pageNum }
  });
  if (!failure) await tab.closePage(current);
};

const resetDetail = async () => {
  if (loading.value || saving.value) return;
  if (hasChanges.value) {
    try {
      await ElMessageBox.confirm('重置后将使用服务端配置覆盖当前修改，是否继续？', '重置配置', {
        confirmButtonText: '重置',
        cancelButtonText: '取消',
        type: 'warning'
      });
    } catch {
      return;
    }
  }
  closeColumnDialog();
  await loadDetail();
};

const confirmLeaveIfChanged = async () => {
  if (!hasChanges.value) return true;
  if (saving.value) return false;
  let action: 'confirm' | 'cancel' | 'close';
  try {
    await ElMessageBox.confirm('当前修改尚未保存。保存后离开，还是放弃本次修改？', '未保存的修改', {
      confirmButtonText: '保存并离开',
      cancelButtonText: '放弃修改',
      distinguishCancelAndClose: true,
      type: 'warning'
    });
    action = 'confirm';
  } catch (reason) {
    action = reason === 'cancel' ? 'cancel' : 'close';
  }
  if (action === 'cancel') return true;
  if (action === 'close') return false;
  return saveChanges();
};

onBeforeRouteLeave(confirmLeaveIfChanged);
onBeforeRouteUpdate(confirmLeaveIfChanged);

const saveChanges = async () => {
  if (loading.value || saving.value || loadError.value) return false;
  try {
    return await withSaving(async () => {
      await nextTick();
      syncEditorColumns();
      const sections = [basicInfo.value, genInfo.value];
      const results = await Promise.all(sections.map(section => section?.validate()));
      const invalid = results.findIndex(valid => !valid);
      if (invalid !== -1) {
        activeName.value = 'genInfo';
        await nextTick();
        sections[invalid]?.focusFirstError();
        return false;
      }
      const javaFields = editorItems.value.map(item => item.draft.javaField.trim());
      const invalidJavaFieldIndex = editorItems.value.findIndex(item => !isValidJavaField(item.draft.javaField.trim()));
      const duplicateJavaFieldIndex = javaFields.findIndex((field, index) => javaFields.indexOf(field) !== index);
      const invalidIndex = invalidJavaFieldIndex >= 0 ? invalidJavaFieldIndex : duplicateJavaFieldIndex;
      if (invalidIndex >= 0) {
        activeName.value = 'columnInfo';
        await nextTick();
        editColumn(invalidIndex);
        await nextTick();
        await columnConfig.value?.validate();
        columnConfig.value?.focusFirstError();
        return false;
      }
      const params = {
        treeCode: findColumn(info.value.treeCode)?.columnName ?? '',
        treeName: findColumn(info.value.treeName)?.columnName ?? '',
        treeParentCode: findColumn(info.value.treeParentCode)?.columnName ?? '',
        parentMenuId: info.value.parentMenuId,
        enableExport: info.value.enableExport,
        enableStatus: Boolean(info.value.statusField),
        statusField: findColumn(info.value.statusField)?.javaField ?? '',
        enableUnique: info.value.enableUnique,
        uniqueFields: info.value.enableUnique
          ? [...uniqueColumnNames.value].map(name => findColumn(name)?.javaField ?? name)
          : [],
        enableSort: info.value.enableSort,
        sortField: info.value.enableSort ? (findColumn(sortColumnName.value)?.javaField ?? '') : '',
        treeRootValue: info.value.treeRootValue,
        treeAncestors: findColumn(info.value.treeAncestorsField)?.columnName ?? '',
        treeOrderField: findColumn(info.value.treeOrderField)?.columnName ?? ''
      };
      const response = await updateGenTable({ ...info.value, columns: columns.value, params } as DbTableForm);
      savedSnapshot.value = snapshot();
      modal.msgSuccess(response.msg || '保存成功');
      return true;
    });
  } catch {
    return false;
  }
};

const submitForm = async () => {
  if (await saveChanges()) await close();
};

watch(
  hasChanges,
  (changed, _previous, onCleanup) => {
    if (!changed) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    onCleanup(() => window.removeEventListener('beforeunload', handleBeforeUnload));
  },
  { flush: 'sync' }
);

const loadDetail = async () => {
  const requestId = ++loadSequence;
  const tableId = route.params.tableId;
  loadError.value = false;
  pendingLoads++;
  loading.value = true;
  try {
    if (typeof tableId !== 'string') throw new Error('缺少数据表 ID');
    const { data: detail } = await getGenTable(tableId);
    if (requestId !== loadSequence || route.params.tableId !== tableId) return;
    if (!detail?.info) throw new Error('未获取到数据表信息');
    const table = detail.info;
    columns.value = (detail.rows ?? []).map(column =>
      supportsDictionary(column.htmlType) ? column : { ...column, dictType: '' }
    );
    info.value = {
      ...table,
      enableExport: table.enableExport ?? true,
      statusField: table.enableStatus === false ? '' : toOptionValue(table.statusField),
      enableUnique: table.enableUnique ?? false,
      uniqueFields: [...new Set((table.uniqueFields ?? []).map(toOptionValue))],
      enableSort: table.enableSort ?? false,
      sortField: toOptionValue(table.sortField),
      frontendType: table.frontendType || 'vue',
      treeRootValue: table.treeRootValue ?? '0'
    };
    // 统一显示旧配置中的 Java 属性引用，后续编辑属性名不影响字段关联。
    for (const key of linkedColumnOptions) info.value[key] = toOptionValue(table[key]);
    defaultColumns.value = columns.value.map(column => ({ ...column }));
    defaultInfo.value = JSON.parse(JSON.stringify(info.value)) as Partial<DbTableVO>;
    editorItems.value = columns.value.map(column => {
      const unique =
        Boolean(info.value.enableUnique) &&
        (info.value.uniqueFields ?? []).some(field => [column.columnName, column.javaField].includes(field));
      const sort =
        Boolean(info.value.enableSort) && [column.columnName, column.javaField].includes(info.value.sortField ?? '');
      return { column: { ...column }, draft: createEditorDraft(column, unique, sort) };
    });
    await nextTick();
    if (requestId === loadSequence) savedSnapshot.value = snapshot();
  } catch {
    if (requestId === loadSequence) loadError.value = true;
  } finally {
    pendingLoads--;
    loading.value = pendingLoads > 0;
  }
};

watch(
  () => route.params.tableId,
  () => void loadDetail(),
  { immediate: true }
);
</script>

<style scoped lang="scss">
.gen-edit-card {
  height: 100%;

  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
}

.gen-edit-toolbar {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.gen-edit-tabbar {
  display: flex;
  flex: 0 0 40px;
  align-items: flex-start;
  min-width: 0;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--el-border-color-light);
  background: var(--app-surface-bg);
}

.gen-edit-tabs {
  flex: 1 1 auto;
  min-width: 0;
  height: 39px;

  :deep(.el-tabs__content) {
    display: none !important;
  }

  :deep(.el-tabs__header) {
    margin: 0;
    border: 0;
  }
}

.gen-edit-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  padding: 0 4px 7px 12px;
  background: var(--app-surface-bg);

  .el-button + .el-button {
    margin-left: 0;
  }
}

.gen-edit-panel {
  flex: 1 1 auto;
  min-height: 0;
}

.config-panel {
  overflow: auto;
  container-type: inline-size;
}

.columns-pane {
  overflow: hidden;
}

.unsaved-state {
  color: var(--el-color-warning);
  font-size: 12px;
  white-space: nowrap;
}

.config-form {
  --gen-label-width: 116px;
  --gen-card-padding: 16px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  padding: 4px 2px 12px;

  :deep(.config-section) {
    min-width: 0;
    padding: var(--gen-card-padding);
    border: 1px solid var(--app-surface-border);
    border-radius: var(--app-radius-base);
    background: var(--app-surface-bg);
  }

  :deep(.config-section h3) {
    margin: 0 0 16px;
    color: var(--el-text-color-primary);
    font-size: 15px;
    line-height: 22px;
    font-weight: 600;
  }

  :deep(.config-section .tree-section-title) {
    margin-top: 20px;
    padding-top: 14px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  :deep(.el-form-item) {
    margin: 0 0 16px;
  }

  :deep(.el-form-item:last-child) {
    margin-bottom: 0;
  }

  :deep(.el-form-item__label) {
    position: relative;
    align-items: center;
    box-sizing: border-box;
    padding: 0 6px 0 12px;
    white-space: nowrap;
  }

  :deep(.el-form-item__label::before) {
    position: absolute;
    left: 0;
    margin: 0;
  }

  :deep(.el-form-item__label .el-icon) {
    flex: none;
    margin-left: 3px;
    font-size: 12px;
  }

  :deep(.el-form-item__content) {
    min-width: 0;
  }

  :deep(.el-select) {
    width: 100%;
  }

  :deep(.el-form-item__error) {
    position: static;
    flex: 0 0 100%;
    padding-top: 4px;
    overflow-wrap: anywhere;
  }

  :deep(.template-options) {
    gap: 0 8px;
  }

  :deep(.template-options .el-radio) {
    margin-right: 0;
  }

  :deep(.template-options .el-radio__label) {
    padding-left: 4px;
  }
}

@container (max-width: 900px) {
  .config-form {
    --gen-label-width: 106px;
    --gen-card-padding: 12px;
    gap: 12px;
  }
}

@container (max-width: 735px) {
  .config-form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container (max-width: 525px) {
  .config-form {
    grid-template-columns: minmax(0, 1fr);
  }
}

.scene-enabled {
  display: inline-flex;
  vertical-align: middle;
  color: var(--el-color-success-dark-2);
  font-size: 16px;
}

.cell-detail {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 18px;
}

.constraints-summary {
  display: flex;
  flex-wrap: wrap;
  column-gap: 7px;
  font-size: 12px;
}

.constraints-summary > span + span::before {
  margin-right: 7px;
  color: var(--el-text-color-placeholder);
  content: '·';
}

@media (max-width: 600px) {
  .gen-edit-tabs :deep(.el-tabs__item) {
    padding-inline: 5px;
  }

  .gen-edit-actions {
    gap: 4px;
    padding-right: 0;
    padding-left: 4px;

    .el-button {
      padding-inline: 8px;
    }
  }

  .unsaved-state {
    display: none;
  }
}
</style>

<style lang="scss">
.gen-column-dialog {
  display: flex;
  flex-direction: column;
  height: min(640px, 90vh);
  height: min(640px, 90dvh);

  .el-dialog__body {
    display: grid;
    flex: 1;
    grid-template-rows: minmax(0, 1fr);
    min-height: 0;
    overflow: hidden;
  }

  .el-dialog__header,
  .el-dialog__footer {
    flex-shrink: 0;
  }
}
</style>
