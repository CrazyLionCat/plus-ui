<template>
  <el-dialog
    :model-value="modelValue"
    title="修改登录密码"
    width="min(480px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    :close-on-click-modal="!saving"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    @update:model-value="emit('update:modelValue', $event)"
    @closed="reset"
  >
    <el-form ref="pwdRef" :model="user" :rules="rules" :disabled="saving" label-position="top" @submit.prevent="submit">
      <el-form-item label="原密码" prop="oldPassword">
        <el-input
          v-model="user.oldPassword"
          type="password"
          show-password
          autocomplete="current-password"
          placeholder="请输入原密码"
        />
      </el-form-item>
      <el-form-item label="新密码" prop="newPassword">
        <el-input
          v-model="user.newPassword"
          type="password"
          show-password
          autocomplete="new-password"
          placeholder="请输入新密码"
        />
        <div v-if="user.newPassword" class="strength">
          <span>密码强度</span>
          <i
            v-for="level in 3"
            :key="level"
            :class="{ active: level <= strength, ['level-' + strength]: level <= strength }"
          />
          <span>{{ ['', '弱', '中', '强'][strength] }}</span>
        </div>
      </el-form-item>
      <el-form-item label="确认新密码" prop="confirmPassword">
        <el-input
          v-model="user.confirmPassword"
          type="password"
          show-password
          autocomplete="new-password"
          placeholder="请再次输入新密码"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button data-action="cancel" :disabled="saving" @click="emit('update:modelValue', false)">取消</el-button>
      <el-button data-action="submit" type="primary" :loading="saving" @click="submit">确认</el-button>
    </template>
  </el-dialog>
</template>
<script setup lang="ts">
import type { ResetPwdForm } from '@/api/system/user/types';
import { updateUserPwd } from '@/api/system/user';
import modal from '@/plugins/modal';

defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();
const pwdRef = ref<ElFormInstance>();
const saving = ref(false);
const user = reactive<ResetPwdForm>({ oldPassword: '', newPassword: '', confirmPassword: '' });
const strength = computed(() => {
  const value = user.newPassword;
  const kinds = [/[a-z]/.test(value), /[A-Z]/.test(value), /\d/.test(value), /[^a-zA-Z\d]/.test(value)].filter(
    Boolean
  ).length;
  return value.length < 6 || kinds < 2 ? 1 : value.length >= 10 && kinds >= 3 ? 3 : 2;
});
const rules: ElFormRules = {
  oldPassword: [{ required: true, message: '原密码不能为空', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '新密码不能为空', trigger: 'blur' },
    { min: 6, max: 20, message: '长度在 6 到 20 个字符', trigger: 'blur' },
    { pattern: /^[^<>"'|\\]+$/, message: '不能包含非法字符：< > " \' \\ |', trigger: 'blur' },
    {
      validator: (_rule: any, value: string, callback: any) =>
        value === user.oldPassword ? callback(new Error('新密码不能与原密码相同')) : callback(),
      trigger: 'blur'
    }
  ],
  confirmPassword: [
    { required: true, message: '确认密码不能为空', trigger: 'blur' },
    {
      validator: (_rule: any, value: string, callback: any) =>
        value !== user.newPassword ? callback(new Error('两次输入的密码不一致')) : callback(),
      trigger: 'blur'
    }
  ]
};
const reset = () => {
  pwdRef.value?.resetFields();
  Object.assign(user, { oldPassword: '', newPassword: '', confirmPassword: '' });
};
const submit = async () => {
  if (saving.value) return;
  const valid = await pwdRef.value?.validate().catch(() => false);
  if (!valid || saving.value) return;
  saving.value = true;
  try {
    await updateUserPwd(user.oldPassword, user.newPassword);
    reset();
    modal.msgSuccess('修改成功');
    emit('update:modelValue', false);
  } finally {
    saving.value = false;
  }
};
</script>
<style lang="scss" scoped>
.strength {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.strength i {
  width: 30px;
  height: 4px;
  border-radius: 4px;
  background: var(--el-fill-color);
}
.strength i.level-1 {
  background: var(--el-color-danger);
}
.strength i.level-2 {
  background: var(--el-color-warning);
}
.strength i.level-3 {
  background: var(--el-color-success);
}
</style>
