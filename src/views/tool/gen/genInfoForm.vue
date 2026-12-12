<template>
  <el-form
    ref="formRef"
    :model="infoForm"
    :rules="rules"
    label-position="left"
    label-width="var(--gen-label-width)"
    class="gen-info-form"
  >
    <section class="config-section">
      <h3>规则配置</h3>
      <el-form-item>
        <template #label>
          上级菜单
          <el-tooltip content="分配到指定菜单下，例如 系统管理" placement="top">
            <el-icon><question-filled /></el-icon>
          </el-tooltip>
        </template>
        <el-tree-select
          v-model="infoForm.parentMenuId"
          :data="menuOptions"
          :props="{ value: 'menuId', label: 'menuName', children: 'children' } as any"
          value-key="menuId"
          node-key="menuId"
          placeholder="选择上级菜单"
          check-strictly
          filterable
          clearable
          highlight-current
        />
      </el-form-item>
      <el-form-item prop="packageName">
        <template #label>
          生成包路径
          <el-tooltip content="生成在哪个java包下，例如 com.ruoyi.system" placement="top">
            <el-icon><question-filled /></el-icon>
          </el-tooltip>
        </template>
        <el-input v-model="infoForm.packageName" />
      </el-form-item>

      <el-form-item prop="moduleName">
        <template #label>
          生成模块名
          <el-tooltip content="可理解为子系统名，例如 system" placement="top">
            <el-icon><question-filled /></el-icon>
          </el-tooltip>
        </template>
        <el-input v-model="infoForm.moduleName" />
      </el-form-item>

      <el-form-item prop="businessName">
        <template #label>
          生成业务名
          <el-tooltip content="可理解为功能英文名，例如 user" placement="top">
            <el-icon><question-filled /></el-icon>
          </el-tooltip>
        </template>
        <el-input v-model="infoForm.businessName" />
      </el-form-item>

      <el-form-item prop="functionName">
        <template #label>
          生成功能名
          <el-tooltip content="用作类描述，例如 用户" placement="top">
            <el-icon><question-filled /></el-icon>
          </el-tooltip>
        </template>
        <el-input v-model="infoForm.functionName" />
      </el-form-item>

      <el-form-item prop="tplCategory">
        <template #label>生成模板</template>
        <el-radio-group v-model="infoForm.tplCategory" class="template-options">
          <el-radio value="crud">单表</el-radio>
          <el-radio value="tree">树表</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item prop="frontendType">
        <template #label>
          前端模板
          <el-tooltip content="对应后端 resources/fm 下的模板目录，例如 vue、react" placement="top">
            <el-icon><question-filled /></el-icon>
          </el-tooltip>
        </template>
        <el-radio-group v-model="infoForm.frontendType" class="template-options">
          <el-radio v-for="item in frontendTypeOptions" :key="item.value" :value="item.value">
            {{ item.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>
    </section>
    <section class="config-section">
      <h3>附加能力</h3>
      <el-form-item>
        <template #label>
          导出能力
          <el-tooltip content="关闭后将不生成导出接口与按钮" placement="top">
            <el-icon><question-filled /></el-icon>
          </el-tooltip>
        </template>
        <el-switch v-model="infoForm.enableExport" />
      </el-form-item>
      <el-form-item prop="statusField">
        <template #label>
          状态切换
          <el-tooltip content="选择字段后生成状态接口和列表开关，清空即关闭" placement="top">
            <el-icon><question-filled /></el-icon>
          </el-tooltip>
        </template>
        <el-select v-model="infoForm.statusField" clearable value-on-clear="" placeholder="未启用">
          <el-option
            v-for="column in statusColumns"
            :key="column.columnName"
            :label="columnLabel(column)"
            :value="column.javaField"
          />
        </el-select>
      </el-form-item>

      <template v-if="infoForm.tplCategory === 'tree'">
        <h3 class="tree-section-title">树表设置</h3>
        <el-form-item prop="treeCode" required>
          <template #label>
            编码字段
            <el-tooltip content="树显示的编码字段名， 如：dept_id" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-select v-model="infoForm.treeCode" placeholder="请选择">
            <el-option
              v-for="column in columns"
              :key="column.columnName"
              :label="columnLabel(column)"
              :value="column.javaField"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item prop="treeParentCode" required>
          <template #label>
            父编码字段
            <el-tooltip content="树显示的父编码字段名， 如：parent_Id" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-select v-model="infoForm.treeParentCode" placeholder="请选择">
            <el-option
              v-for="column in columns"
              :key="column.columnName"
              :label="columnLabel(column)"
              :value="column.javaField"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item prop="treeName" required>
          <template #label>
            名称字段
            <el-tooltip content="树节点的显示名称字段名， 如：dept_name" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-select v-model="infoForm.treeName" placeholder="请选择">
            <el-option
              v-for="column in columns"
              :key="column.columnName"
              :label="columnLabel(column)"
              :value="column.javaField"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item prop="treeRootValue" required>
          <template #label>
            根节点值
            <el-tooltip content="默认是 0，用于根节点 parentId 的默认值" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-input v-model="infoForm.treeRootValue" placeholder="默认 0" />
        </el-form-item>
        <el-form-item prop="treeAncestorsField">
          <template #label>
            祖级字段
            <el-tooltip
              content="选择 ancestors 一类字段后，生成器会自动维护祖级链，避免依赖数据库递归语法"
              placement="top"
            >
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-select v-model="infoForm.treeAncestorsField" clearable value-on-clear="" placeholder="请选择">
            <el-option
              v-for="column in columns"
              :key="column.columnName"
              :label="columnLabel(column)"
              :value="column.javaField"
            />
          </el-select>
        </el-form-item>
        <el-form-item prop="treeOrderField">
          <template #label>
            排序字段
            <el-tooltip content="列表默认按祖级、父节点、排序字段、主键升序排列" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-select v-model="infoForm.treeOrderField" clearable value-on-clear="" placeholder="请选择">
            <el-option
              v-for="column in sortableColumns"
              :key="column.columnName"
              :label="columnLabel(column)"
              :value="column.javaField"
            />
          </el-select>
        </el-form-item>
      </template>
    </section>
  </el-form>
</template>

<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus';
import type { DbColumnVO, DbTableVO } from '@/api/tool/gen/types';
import { listMenu } from '@/api/system/menu';
import { handleTree } from '@/utils/ruoyi';
import { isStatusColumn, sortableTypes } from './columnRules';

interface MenuOptionsType {
  menuId: number | string;
  menuName: string;
  children?: MenuOptionsType[];
}

const menuOptions = ref<Array<MenuOptionsType>>([]);
const formRef = ref<FormInstance>();
const frontendTypeOptions = [
  { label: 'Vue', value: 'vue' },
  { label: 'React', value: 'react' }
];

const props = defineProps<{
  info: Partial<DbTableVO>;
  columns: DbColumnVO[];
}>();
const infoForm = computed(() => props.info);
const statusColumns = computed(() => props.columns.filter(isStatusColumn));
const sortableColumns = computed(() => props.columns.filter(column => sortableTypes.includes(column.javaType)));
const columnLabel = (column: DbColumnVO) =>
  column.columnComment ? `${column.columnName}：${column.columnComment}` : column.columnName;

const validateColumn = (columns: DbColumnVO[], value: string, callback: (error?: Error) => void) => {
  callback(
    value && !columns.some(column => [column.columnName, column.javaField].includes(value))
      ? new Error('字段不可用，请重新选择')
      : undefined
  );
};

// 树表字段只在对应表单项挂载时参与校验。
const rules: FormRules = {
  tplCategory: [{ required: true, message: '请选择生成模板', trigger: 'change' }],
  frontendType: [
    { required: true, message: '请选择前端模板', trigger: 'change' },
    { pattern: /^[A-Za-z0-9_-]+$/, message: '仅支持字母、数字、下划线和中划线', trigger: 'change' }
  ],
  packageName: [{ required: true, whitespace: true, message: '请输入生成包路径', trigger: 'blur' }],
  moduleName: [{ required: true, whitespace: true, message: '请输入生成模块名', trigger: 'blur' }],
  businessName: [{ required: true, whitespace: true, message: '请输入生成业务名', trigger: 'blur' }],
  functionName: [{ required: true, whitespace: true, message: '请输入生成功能名', trigger: 'blur' }],
  treeCode: [
    { required: true, message: '请选择编码字段', trigger: 'change' },
    { validator: (_rule, value, callback) => validateColumn(props.columns, value, callback), trigger: 'change' }
  ],
  treeParentCode: [
    { required: true, message: '请选择父编码字段', trigger: 'change' },
    {
      validator: (_rule, value, callback) => {
        if (
          value &&
          [
            infoForm.value.treeCode,
            props.columns.find(column => column.columnName === infoForm.value.treeCode)?.javaField
          ].includes(value)
        ) {
          callback(new Error('不能与编码字段相同'));
          return;
        }
        validateColumn(props.columns, value, callback);
      },
      trigger: 'change'
    }
  ],
  treeName: [
    { required: true, message: '请选择名称字段', trigger: 'change' },
    { validator: (_rule, value, callback) => validateColumn(props.columns, value, callback), trigger: 'change' }
  ],
  treeRootValue: [
    {
      validator: (_rule, value, callback) => {
        if (infoForm.value.tplCategory === 'tree' && !String(value ?? '').trim()) {
          callback(new Error('请输入根节点值'));
          return;
        }
        callback();
      },
      trigger: 'blur'
    }
  ],
  statusField: [
    {
      validator: (_rule, value, callback) => {
        validateColumn(statusColumns.value, value, callback);
      },
      trigger: 'change'
    }
  ],
  treeAncestorsField: [
    { validator: (_rule, value, callback) => validateColumn(props.columns, value, callback), trigger: 'change' }
  ],
  treeOrderField: [
    { validator: (_rule, value, callback) => validateColumn(sortableColumns.value, value, callback), trigger: 'change' }
  ]
};

/** 查询菜单下拉树结构 */
const getMenuTreeselect = async () => {
  const res = await listMenu();
  const data = handleTree<MenuOptionsType>(res.data, 'menuId');

  if (data) {
    menuOptions.value = data;
  }
};

async function validate(): Promise<boolean> {
  if (!formRef.value) return false;
  try {
    await formRef.value.validate();
    return true;
  } catch {
    return false;
  }
}

const focusFirstError = () => {
  const field = formRef.value?.fields.find(item => item.validateState === 'error');
  if (!field) return;
  formRef.value?.scrollToField(field.propString);
  field.$el?.querySelector<HTMLElement>('input, textarea, [tabindex="0"]')?.focus({ preventScroll: true });
};

defineExpose({ validate, focusFirstError });

watch(
  () => infoForm.value.treeCode,
  async () => {
    const parentField = formRef.value?.fields.find(field => field.propString === 'treeParentCode');
    if (parentField?.validateState === 'error') {
      await formRef.value?.validateField('treeParentCode').catch(() => {});
    }
  }
);

onMounted(() => {
  getMenuTreeselect().catch(() => {
    // 请求失败由请求层提示，其余配置仍可编辑。
  });
});
</script>

<style scoped>
.gen-info-form {
  display: contents;
}
</style>
