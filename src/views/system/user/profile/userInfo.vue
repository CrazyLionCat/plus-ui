<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    width="min(480px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    :close-on-click-modal="!saving"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    @update:model-value="emit('update:modelValue', $event)"
    @closed="reset"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      :disabled="saving"
      label-position="top"
      @submit.prevent="submit"
    >
      <el-form-item v-if="!isUnbind" :label="fieldLabel" prop="value">
        <el-radio-group v-if="field === 'gender'" v-model="form.value">
          <el-radio v-for="dict in sys_user_gender" :key="dict.value" :value="dict.value">{{ dict.label }}</el-radio>
        </el-radio-group>
        <el-input
          v-else
          v-model.trim="form.value"
          :maxlength="field === 'phoneNumber' ? 11 : field === 'email' ? 50 : 30"
          :show-word-limit="field === 'nickName'"
          :placeholder="`请输入${fieldLabel}`"
        />
      </el-form-item>
      <el-form-item v-if="hasChanges" label="登录密码" prop="password">
        <el-input
          v-model="form.password"
          type="password"
          show-password
          autocomplete="current-password"
          placeholder="请输入当前登录密码"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button data-action="cancel" :disabled="saving" @click="emit('update:modelValue', false)">取消</el-button>
      <el-button
        :data-action="isUnbind ? 'danger' : 'submit'"
        :type="isUnbind ? 'danger' : 'primary'"
        :loading="saving"
        :disabled="!hasChanges"
        @click="submit"
      >
        {{ isUnbind ? '确认解绑' : '确认' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import type { UserVO, UserProfileForm, UserInfoVO } from '@/api/system/user/types';
import { getUserProfile, updateUserProfile } from '@/api/system/user';
import modal from '@/plugins/modal';
import { useUserStore } from '@/store/modules/user';
import { useDict } from '@/utils/dict';
import { extractErrorMessage, isHandledRequestError } from '@/utils/request';

const props = defineProps<{
  modelValue: boolean;
  field: 'nickName' | 'gender' | 'phoneNumber' | 'email';
  user: Partial<UserVO>;
  unbind?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; saved: []; refreshed: [data: UserInfoVO] }>();
const { sys_user_gender } = toRefs<any>(useDict('sys_user_gender'));
const userStore = useUserStore();
const formRef = ref<ElFormInstance>();
const form = reactive({ value: '', password: '' });
const saving = ref(false);
const fieldLabel = computed(
  () => ({ nickName: '用户昵称', gender: '性别', phoneNumber: '手机号码', email: '邮箱' })[props.field]
);
const isContact = computed(() => props.field === 'phoneNumber' || props.field === 'email');
const isUnbind = computed(() => isContact.value && props.unbind);
const hasChanges = computed(() =>
  isUnbind.value ? Boolean(props.user[props.field]) : form.value.trim() !== (props.user[props.field] || '')
);
const title = computed(
  () => `${isUnbind.value ? '解绑' : isContact.value && !props.user[props.field] ? '绑定' : '修改'}${fieldLabel.value}`
);
const rules = computed<ElFormRules>(() => ({
  value: isUnbind.value
    ? []
    : [
        { required: true, whitespace: true, message: `请填写${fieldLabel.value}`, trigger: ['blur', 'change'] },
        ...(props.field === 'phoneNumber'
          ? [{ pattern: /^1[3-9]\d{9}$/, message: '请输入正确的11位手机号码', trigger: ['blur', 'change'] }]
          : []),
        ...(props.field === 'email'
          ? [
              {
                type: 'email' as const,
                max: 50,
                message: '请输入正确的邮箱地址，长度不超过50个字符',
                trigger: ['blur', 'change']
              }
            ]
          : [])
      ],
  password: hasChanges.value ? [{ required: true, message: '请输入当前登录密码', trigger: 'blur' }] : []
}));
watch(
  hasChanges,
  changed => {
    if (!changed) {
      form.password = '';
      formRef.value?.clearValidate('password');
    }
  },
  { flush: 'sync' }
);
watch(
  () => props.modelValue,
  open => {
    form.password = '';
    if (open) {
      form.value = props.user[props.field] || '';
      formRef.value?.clearValidate();
    }
  }
);
const reset = () => {
  Object.assign(form, { value: '', password: '' });
  formRef.value?.clearValidate();
};
const submit = async () => {
  if (saving.value || !hasChanges.value) return;
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid || saving.value || !hasChanges.value) return;
  if (isUnbind.value && !props.user[props.field]) return;
  saving.value = true;
  try {
    const field = props.field;
    const unbinding = isUnbind.value;
    const binding = isContact.value && !props.user[field];
    let refreshed = false;
    const profile: UserProfileForm = {
      password: form.password,
      [props.field]: isUnbind.value ? '' : form.value.trim()
    };
    try {
      await updateUserProfile(profile, false);
    } catch (error) {
      const current = await getUserProfile(false).catch(() => null);
      if (current?.data) {
        emit('refreshed', current.data);
        refreshed = true;
      }
      // 只以重新查询到的字段值确认结果，查询失败时保留编辑内容以便重试。
      if (!current?.data?.user || (current.data.user[field] || '') !== profile[field]) {
        if (!isHandledRequestError(error)) {
          modal.msgError(
            current?.data?.user
              ? (await extractErrorMessage(error)) || '修改失败，请重试'
              : '暂时无法确认修改结果，请刷新资料后查看'
          );
        }
        return;
      }
    }
    if (field === 'nickName') userStore.nickname = profile.nickName!;
    form.password = '';
    modal.msgSuccess(unbinding ? '解绑成功' : binding ? '绑定成功' : '修改成功');
    emit('update:modelValue', false);
    if (!refreshed) emit('saved');
  } finally {
    saving.value = false;
  }
};
</script>
