<template>
  <el-form
    ref="formRef"
    :model="infoForm"
    :rules="rules"
    label-position="left"
    label-width="var(--gen-label-width)"
    class="basic-info-form"
  >
    <section class="config-section">
      <h3>基本信息</h3>
      <el-form-item label="表名称" prop="tableName">
        <el-input v-model="infoForm.tableName" placeholder="请输入表名称" />
      </el-form-item>
      <el-form-item label="表描述" prop="tableComment">
        <el-input v-model="infoForm.tableComment" placeholder="请输入表描述" />
      </el-form-item>
      <el-form-item label="实体类名称" prop="className">
        <el-input v-model="infoForm.className" placeholder="请输入实体类名称" />
      </el-form-item>
      <el-form-item label="作者" prop="functionAuthor">
        <el-input v-model="infoForm.functionAuthor" placeholder="请输入作者" />
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="infoForm.remark" type="textarea" :rows="3" />
      </el-form-item>
    </section>
  </el-form>
</template>

<script setup lang="ts">
import type { FormInstance } from 'element-plus';
import type { DbTableVO } from '@/api/tool/gen/types';

const props = defineProps<{ info: Partial<DbTableVO> }>();
const infoForm = computed(() => props.info);
const formRef = ref<FormInstance>();
const rules = {
  tableName: [{ required: true, whitespace: true, message: '请输入表名称', trigger: 'blur' }],
  tableComment: [{ required: true, whitespace: true, message: '请输入表描述', trigger: 'blur' }],
  className: [{ required: true, whitespace: true, message: '请输入实体类名称', trigger: 'blur' }],
  functionAuthor: [{ required: true, whitespace: true, message: '请输入作者', trigger: 'blur' }]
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
</script>

<style scoped>
.basic-info-form {
  display: contents;
}
</style>
