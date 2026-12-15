<template>
  <div class="p-2 app-container tool-gen-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div>
              <span class="panel-kicker">Search Filters</span>
              <h3>筛选条件</h3>
            </div>
          </div>
        </template>
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" class="query-form">
          <el-form-item label="数据源" prop="dataName">
            <el-select v-model="queryParams.dataName" filterable clearable placeholder="请选择/输入数据源名称">
              <el-option key="" label="全部" value="" />
              <el-option v-for="item in dataNameList" :key="item" :label="item" :value="item"></el-option>
            </el-select>
          </el-form-item>
          <el-form-item label="表名称" prop="tableName">
            <el-input v-model="queryParams.tableName" placeholder="请输入表名称" clearable @keyup.enter="handleQuery" />
          </el-form-item>
          <el-form-item label="表描述" prop="tableComment">
            <el-input
              v-model="queryParams.tableComment"
              placeholder="请输入表描述"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item label="创建时间">
            <el-date-picker
              v-model="dateRange"
              type="daterange"
              value-format="YYYY-MM-DD"
              range-separator="-"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
            />
          </el-form-item>
          <el-form-item>
            <el-button data-action="edit" type="primary" icon="Search" @click="handleQuery">搜索</el-button>
            <el-button data-action="cancel" icon="Refresh" @click="resetQuery">重置</el-button>
          </el-form-item>
        </el-form>
      </el-card>
    </div>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <span class="panel-kicker">Code Generator</span>
            <h3>数据表列表</h3>
            <p>共 {{ total }} 条记录，支持导入表结构、同步数据库和代码预览生成。</p>
          </div>
          <div class="toolbar-actions">
            <el-button
              data-action="export"
              v-hasPermi="['tool:gen:code']"
              type="primary"
              plain
              icon="Download"
              @click="handleGenTable()"
            >
              生成
            </el-button>
            <el-button
              data-action="add"
              v-hasPermi="['tool:gen:import']"
              type="info"
              plain
              icon="Upload"
              @click="openImportTable"
            >
              导入
            </el-button>
            <el-button
              data-action="edit"
              v-hasPermi="['tool:gen:edit']"
              type="success"
              plain
              icon="Edit"
              :disabled="single"
              @click="handleEditTable()"
            >
              修改
            </el-button>
            <el-button
              data-action="danger"
              v-hasPermi="['tool:gen:remove']"
              type="danger"
              plain
              icon="Delete"
              :disabled="multiple"
              @click="handleDelete()"
            >
              删除
            </el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table
        v-loading="loading"
        border
        class="data-table"
        :data="tableList"
        @selection-change="handleTableSelectionChange"
      >
        <el-table-column type="selection" align="center" width="55"></el-table-column>
        <el-table-column label="序号" type="index" width="70" align="center">
          <template #default="scope">
            {{ (queryParams.pageNum - 1) * queryParams.pageSize + scope.$index + 1 }}
          </template>
        </el-table-column>
        <el-table-column label="数据源" align="center" prop="dataName" min-width="110" :show-overflow-tooltip="true" />
        <el-table-column label="表名称" align="center" prop="tableName" min-width="160" :show-overflow-tooltip="true" />
        <el-table-column
          label="表描述"
          align="center"
          prop="tableComment"
          min-width="150"
          :show-overflow-tooltip="true"
        />
        <el-table-column label="实体" align="center" prop="className" min-width="130" :show-overflow-tooltip="true" />
        <el-table-column label="模板类型" align="center" width="100">
          <template #default="scope">
            <el-tag :type="scope.row.tplCategory === 'tree' ? 'warning' : 'primary'" effect="light">
              {{ scope.row.tplCategory === 'tree' ? '树表' : '单表' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="前端类型" align="center" width="100">
          <template #default="scope">
            <el-tag :type="scope.row.frontendType === 'react' ? 'success' : 'info'" effect="light">
              {{ scope.row.frontendType === 'react' ? 'React' : 'Vue' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" align="center" prop="createTime" width="170" />
        <el-table-column label="更新时间" align="center" prop="updateTime" width="170" />
        <el-table-column label="操作" fixed="right" align="center" width="228" class-name="table-actions">
          <template #default="scope">
            <div class="table-action-buttons is-icon">
              <el-tooltip content="预览" placement="top">
                <el-button
                  data-action="view"
                  v-hasPermi="['tool:gen:preview']"
                  link
                  type="info"
                  icon="View"
                  @click="handlePreview(scope.row)"
                ></el-button>
              </el-tooltip>
              <el-tooltip content="编辑" placement="top">
                <el-button
                  data-action="edit"
                  v-hasPermi="['tool:gen:edit']"
                  link
                  type="primary"
                  icon="Edit"
                  @click="handleEditTable(scope.row)"
                ></el-button>
              </el-tooltip>
              <el-tooltip content="删除" placement="top">
                <el-button
                  data-action="danger"
                  v-hasPermi="['tool:gen:remove']"
                  link
                  type="danger"
                  icon="Delete"
                  @click="handleDelete(scope.row)"
                ></el-button>
              </el-tooltip>
              <el-tooltip content="同步" placement="top">
                <el-button
                  data-action="sync"
                  v-hasPermi="['tool:gen:edit']"
                  link
                  type="warning"
                  icon="Refresh"
                  @click="handleSynchDb(scope.row)"
                ></el-button>
              </el-tooltip>
              <el-tooltip content="生成代码" placement="top">
                <el-button
                  data-action="export"
                  v-hasPermi="['tool:gen:code']"
                  link
                  type="success"
                  icon="Download"
                  @click="handleGenTable(scope.row)"
                ></el-button>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
      </el-table>
      <pagination
        v-show="total > 0"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        :total="total"
        @pagination="getList"
      />
    </el-card>

    <!-- 预览界面 -->
    <el-dialog
      v-model="dialog.visible"
      :title="dialog.title"
      width="min(1440px, calc(100vw - 64px))"
      top="5vh"
      append-to-body
      class="gen-preview-dialog"
    >
      <div
        v-loading="preview.loading"
        class="preview-layout"
        ref="previewLayoutRef"
        :style="{ '--preview-file-width': `${preview.fileWidth}px` }"
      >
        <aside class="preview-file-panel">
          <el-tree
            :data="previewFileTree"
            :props="previewTreeProps"
            :current-node-key="preview.activeKey"
            node-key="key"
            highlight-current
            default-expand-all
            :expand-on-click-node="false"
            @node-click="handlePreviewFileSelect"
          >
            <template #default="{ data }">
              <span class="preview-file-node">
                <el-icon>
                  <Folder v-if="data.children?.length" />
                  <Document v-else />
                </el-icon>
                <el-tooltip :content="data.label" placement="right" :show-after="400">
                  <span class="preview-file-name">{{ data.label }}</span>
                </el-tooltip>
              </span>
            </template>
          </el-tree>
        </aside>
        <div
          class="preview-resizer"
          role="separator"
          aria-label="调整文件列表宽度"
          aria-orientation="vertical"
          :aria-valuenow="preview.fileWidth"
          tabindex="0"
          @pointerdown="startResizePreview"
          @keydown.left.prevent="resizePreviewByKey(-16)"
          @keydown.right.prevent="resizePreviewByKey(16)"
        ></div>
        <section class="preview-code-panel">
          <div class="preview-code-toolbar">
            <span class="preview-file-path">{{ preview.activePath }}</span>
            <div class="preview-code-actions">
              <el-button
                v-if="preview.activeKey"
                data-action="view"
                link
                type="info"
                @click="preview.highlightEnabled = !preview.highlightEnabled"
              >
                {{ preview.highlightEnabled ? '纯文本' : '语法高亮' }}
              </el-button>
              <el-button
                v-if="preview.activeKey"
                v-copyText="preview.data[preview.activeKey]"
                v-copyText:callback="copyTextSuccess"
                data-action="copy"
                link
                type="primary"
                icon="DocumentCopy"
              >
                复制
              </el-button>
            </div>
          </div>
          <highlightjs
            v-if="preview.activeKey && preview.highlightEnabled"
            :language="previewLanguage"
            :code="preview.data[preview.activeKey]"
          />
          <pre
            v-else-if="preview.activeKey"
            class="preview-plain-code"
          ><code>{{ preview.data[preview.activeKey] }}</code></pre>
          <el-empty v-else description="没有可预览的文件" />
        </section>
      </div>
    </el-dialog>
    <import-table ref="importRef" @ok="handleQuery" />
  </div>
</template>

<script setup name="Gen" lang="ts">
import { isNavigationFailure, NavigationFailureType, useRoute } from 'vue-router';
import { delTable, getDataNames, listTable, previewTable, synchDb } from '@/api/tool/gen';
import { TableQuery, TableVO } from '@/api/tool/gen/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useDialogState } from '@/hooks/dialog/useDialogState';
import { useDateRangeQuery } from '@/hooks/form/useDateRangeQuery';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import download from '@/plugins/download';
import modal from '@/plugins/modal';
import router from '@/router';
import ImportTable from './importTable.vue';

const route = useRoute();

const tableList = ref<TableVO[]>([]);
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);
const { dateRange, applyDateRange, resetDateRange } = useDateRangeQuery();
const uniqueId = ref('');
const dataNameList = ref<Array<string>>([]);

const queryFormRef = ref<ElFormInstance>();
const importRef = ref<InstanceType<typeof ImportTable>>();
const selectedRows = ref<TableVO[]>([]);

const queryParams = ref<TableQuery>({
  pageNum: 1,
  pageSize: 10,
  tableName: '',
  tableComment: '',
  dataName: ''
});

const preview = ref<{
  data: Record<string, string>;
  activeKey: string;
  activePath: string;
  loading: boolean;
  highlightEnabled: boolean;
  fileWidth: number;
}>({
  data: {},
  activeKey: '',
  activePath: '',
  loading: false,
  highlightEnabled: true,
  fileWidth: 240
});
type PreviewFileNode = { label: string; key?: string; children?: PreviewFileNode[] };
const previewTreeProps = { label: 'label', children: 'children' };
const previewLayoutRef = ref<HTMLElement>();
let stopPreviewResize: (() => void) | undefined;
let previewRequestId = 0;
const previewLanguage = computed(() => {
  const extension = preview.value.activePath.split('.').pop()?.toLowerCase();
  const languageByExtension: Record<string, string> = {
    java: 'java',
    xml: 'xml',
    sql: 'sql',
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    json: 'json',
    html: 'xml',
    css: 'css',
    scss: 'scss',
    yml: 'yaml',
    yaml: 'yaml'
  };
  return extension ? (languageByExtension[extension] ?? 'plaintext') : 'plaintext';
});
const previewFileTree = computed<PreviewFileNode[]>(() => {
  const roots: PreviewFileNode[] = [];
  for (const path of Object.keys(preview.value.data)) {
    const parts = path.split('/');
    let nodes = roots;
    parts.forEach((part, index) => {
      let node = nodes.find(item => item.label === part);
      if (!node) {
        node = { label: part, key: parts.slice(0, index + 1).join('/') };
        nodes.push(node);
      }
      if (index === parts.length - 1) {
        node.key = path;
      } else {
        node.children ??= [];
        nodes = node.children;
      }
    });
  }
  const compressFolders = (nodes: PreviewFileNode[]): PreviewFileNode[] =>
    nodes.map(node => {
      if (!node.children?.length) return node;
      const pathParts = [node.label];
      let current = node;
      while (current.children?.length === 1 && current.children[0].children?.length) {
        current = current.children[0];
        pathParts.push(current.label);
      }
      return {
        ...current,
        label: pathParts.join(' / '),
        children: compressFolders(current.children ?? [])
      };
    });
  return sortPreviewNodes(compressFolders(roots));
});
/** 判断节点或其子节点中是否包含后端 Java 文件 */
const hasBackendJavaFile = (node: PreviewFileNode): boolean =>
  node.children?.length ? node.children.some(hasBackendJavaFile) : node.label.endsWith('.java');
/** 按 IDEA 项目树习惯排序：含后端 Java 文件的节点优先，其次目录，最后按名称自然排序 */
const sortPreviewNodes = (nodes: PreviewFileNode[]): PreviewFileNode[] =>
  nodes
    .toSorted((left, right) => {
      const leftJava = hasBackendJavaFile(left);
      const rightJava = hasBackendJavaFile(right);
      if (leftJava !== rightJava) return leftJava ? -1 : 1;
      const leftFolder = !!left.children?.length;
      const rightFolder = !!right.children?.length;
      if (leftFolder !== rightFolder) return leftFolder ? -1 : 1;
      return left.label.localeCompare(right.label, undefined, { numeric: true });
    })
    .map(node => (node.children ? { ...node, children: sortPreviewNodes(node.children) } : node));
const collectPreviewFileKeys = (nodes: PreviewFileNode[]): string[] =>
  nodes.flatMap(node => (node.children ? collectPreviewFileKeys(node.children) : node.key ? [node.key] : []));
const {
  ids,
  single,
  multiple,
  handleSelectionChange: updateSelection
} = useTableSelection<TableVO>(item => item.tableId);
const { dialog, openDialog: openPreviewDialog } = useDialogState('代码预览');

const handleTableSelectionChange = (selection: TableVO[]) => {
  selectedRows.value = selection;
  updateSelection(selection);
};

/** 查询多数据源名称 */
const getDataNameList = async () => {
  const res = await getDataNames();
  dataNameList.value = res.data;
};

/** 查询表集合 */
const getList = async () => {
  await withLoading(async () => {
    const res = await listTable(applyDateRange(queryParams.value));
    tableList.value = res.data?.rows;
    total.value = res.data?.total;
  });
};
/** 搜索按钮操作 */
const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};
/** 生成代码操作 */
const handleGenTable = async (row?: Partial<TableVO>) => {
  const currentRows = row ? [row] : selectedRows.value;
  if (!currentRows.length) {
    modal.msgError('请选择要生成的数据');
    return;
  }

  const zipIds = currentRows.map(item => item.tableId).join(',');
  download.zip('/tool/gen/batchGenCode?tableIdStr=' + zipIds, 'ruoyi.zip');
};
/** 同步数据库操作 */
const handleSynchDb = async (row: Partial<TableVO>) => {
  const tableId = row.tableId;
  await modal.confirm('确认要强制同步"' + row.tableName + '"表结构吗？');
  await synchDb(tableId);
  modal.msgSuccess('同步成功');
};
/** 打开导入表弹窗 */
const openImportTable = () => {
  importRef.value?.show(queryParams.value.dataName);
};
const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  resetExtras: () => resetDateRange(),
  afterReset: () => {
    handleQuery();
  }
});
/** 预览按钮 */
const handlePreview = async (row: Partial<TableVO>) => {
  const requestId = ++previewRequestId;
  preview.value.data = {};
  preview.value.activeKey = '';
  preview.value.activePath = '';
  preview.value.loading = true;
  preview.value.highlightEnabled = true;
  openPreviewDialog();
  try {
    const res = await previewTable(row.tableId);
    if (requestId !== previewRequestId) return;
    const data = res.data ?? {};
    preview.value.data = data;
    const firstFile = collectPreviewFileKeys(previewFileTree.value)[0];
    preview.value.activeKey = firstFile ?? '';
    preview.value.activePath = firstFile ?? '';
  } finally {
    if (requestId === previewRequestId) preview.value.loading = false;
  }
};
/** 切换代码预览文件。 */
const handlePreviewFileSelect = (node: PreviewFileNode) => {
  if (!node.key || node.children?.length) return;
  preview.value.activeKey = node.key;
  preview.value.activePath = node.key;
};
const resizePreviewByKey = (offset: number) => {
  preview.value.fileWidth = Math.min(480, Math.max(200, preview.value.fileWidth + offset));
};
const startResizePreview = (event: PointerEvent) => {
  if (event.button !== 0 || stopPreviewResize) return;
  event.preventDefault();
  const startX = event.clientX;
  const startWidth = preview.value.fileWidth;
  let currentWidth = startWidth;
  const layout = previewLayoutRef.value;
  if (!layout) return;
  const resize = (moveEvent: PointerEvent) => {
    currentWidth = Math.min(480, Math.max(200, startWidth + moveEvent.clientX - startX));
    layout.style.setProperty('--preview-file-width', `${currentWidth}px`);
  };
  const stopResize = () => {
    window.removeEventListener('pointermove', resize);
    window.removeEventListener('pointerup', stopResize);
    window.removeEventListener('pointercancel', stopResize);
    window.removeEventListener('blur', stopResize);
    document.body.classList.remove('is-resizing-preview');
    stopPreviewResize = undefined;
    preview.value.fileWidth = currentWidth;
  };
  stopPreviewResize = stopResize;
  document.body.classList.add('is-resizing-preview');
  window.addEventListener('pointermove', resize);
  window.addEventListener('pointerup', stopResize);
  window.addEventListener('pointercancel', stopResize);
  window.addEventListener('blur', stopResize);
};
/** 复制代码成功 */
const copyTextSuccess = () => {
  modal.msgSuccess('复制成功');
};
/** 修改按钮操作 */
const handleEditTable = (row?: Partial<TableVO>) => {
  const tableId = row?.tableId || ids.value[0];
  if (!tableId) {
    modal.msgWarning('请先选择数据表');
    return;
  }
  void router
    .push({
      path: '/tool/gen-edit/index/' + tableId,
      query: { pageNum: queryParams.value.pageNum }
    })
    .then(failure => {
      if (
        failure &&
        !isNavigationFailure(failure, NavigationFailureType.duplicated) &&
        !isNavigationFailure(failure, NavigationFailureType.cancelled)
      ) {
        modal.msgError('打开生成配置失败，请重试');
      }
    })
    .catch(() => {
      modal.msgError('打开生成配置失败，请重试');
    });
};
/** 删除按钮操作 */
const handleDelete = async (row?: Partial<TableVO>) => {
  const tableIds = row?.tableId || ids.value;
  await modal.confirm('是否确认删除表编号为"' + tableIds + '"的数据项？');
  await delTable(tableIds);
  await getList();
  modal.msgSuccess('删除成功');
};

onMounted(() => {
  const time = route.query.t;
  if (time != null && time != uniqueId.value) {
    uniqueId.value = time as string;
    queryParams.value.pageNum = Number(route.query.pageNum);
    resetDateRange();
    queryFormRef.value?.resetFields();
  }
  getList();
  getDataNameList();
});

onBeforeUnmount(() => {
  previewRequestId++;
  stopPreviewResize?.();
  document.body.classList.remove('is-resizing-preview');
});
</script>

<style lang="scss" scoped>
@use '@/assets/styles/components/page-shell' as pageShell;

@include pageShell.table-crud-page;

:global(.gen-preview-dialog .el-dialog__body) {
  padding-top: 8px;
}

:global(.gen-preview-dialog .preview-layout) {
  display: grid;
  grid-template-columns: minmax(0, var(--preview-file-width)) 8px minmax(0, 1fr);
  height: min(68vh, 720px);
  min-height: 360px;
}

:global(.gen-preview-dialog .preview-resizer) {
  position: relative;
  cursor: col-resize;
  touch-action: none;
}

:global(.gen-preview-dialog .preview-resizer::after) {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 3px;
  width: 2px;
  border-radius: 2px;
  background: var(--app-surface-border);
  content: '';
  transition: background-color 0.15s ease;
}

:global(.gen-preview-dialog .preview-resizer:hover::after),
:global(.gen-preview-dialog .preview-resizer:focus-visible::after) {
  background: var(--el-color-primary);
}

:global(body.is-resizing-preview) {
  cursor: col-resize !important;
  user-select: none;
}

:global(.gen-preview-dialog .preview-file-panel),
:global(.gen-preview-dialog .preview-code-panel) {
  min-width: 0;
  overflow: auto;
  border: 1px solid var(--app-surface-border);
  border-radius: var(--app-radius-md);
  background: var(--app-surface-bg);
}

:global(.gen-preview-dialog .preview-file-panel) {
  padding: 8px;
}

:global(.gen-preview-dialog .preview-file-node) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

:global(.gen-preview-dialog .preview-file-name) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(.gen-preview-dialog .preview-code-toolbar) {
  position: sticky;
  z-index: 1;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 42px;
  padding: 0 12px;
  border-bottom: 1px solid var(--app-surface-border);
  background: var(--app-surface-bg);
}

:global(.gen-preview-dialog .preview-code-actions) {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}

:global(.gen-preview-dialog .preview-file-path) {
  overflow: hidden;
  color: var(--app-text-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(.gen-preview-dialog .preview-code-panel pre) {
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  overflow: auto;
  border-radius: 0;
}

:global(.gen-preview-dialog .preview-plain-code) {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-height: 0;
  padding: 16px;
  overflow: auto;
  color: #abb2bf;
  background: #282c34;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre;
}

:global(.gen-preview-dialog .preview-code-panel) {
  display: flex;
  flex-direction: column;
}

@media (max-width: 700px) {
  :global(.gen-preview-dialog .preview-layout) {
    grid-template-columns: minmax(0, min(var(--preview-file-width), 34vw)) 8px minmax(0, 1fr);
    gap: 8px;
    height: 68vh;
    min-height: 300px;
  }
}
</style>
