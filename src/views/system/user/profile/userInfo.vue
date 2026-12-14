<template>
  <el-dialog
    v-model="visible"
    title="编辑个人资料"
    width="min(480px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    @open="initForm"
    @close="form.password = ''"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      :disabled="saving"
      label-position="top"
      @submit.prevent="submit"
    >
      <el-form-item label="用户昵称" prop="nickName">
        <el-input v-model.trim="form.nickName" maxlength="30" show-word-limit />
      </el-form-item>
      <el-form-item label="性别" prop="gender">
        <el-radio-group v-model="form.gender">
          <el-radio v-for="dict in sys_user_gender" :key="dict.value" :value="dict.value">{{ dict.label }}</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="手机号码" prop="phoneNumber">
        <el-input v-model.trim="form.phoneNumber" maxlength="11" clearable placeholder="未绑定" />
      </el-form-item>
      <el-form-item label="电子邮箱" prop="email">
        <el-input v-model.trim="form.email" maxlength="50" clearable placeholder="未绑定" />
      </el-form-item>
      <el-alert
        v-if="removed.length"
        :title="'保存后将解绑' + removed.join('和')"
        type="warning"
        :closable="false"
        show-icon
        class="mb-3"
      />
      <el-form-item label="当前登录密码" prop="password">
        <el-input
          v-model="form.password"
          type="password"
          show-password
          autocomplete="current-password"
          placeholder="请输入当前登录密码确认修改"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button data-action="cancel" :disabled="saving" @click="visible = false">取消</el-button>
      <el-button data-action="submit" type="primary" :loading="saving" :disabled="!changed.length" @click="submit">
        {{ removed.length ? '保存并解绑' : '保存' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import type { UserProfileForm, UserVO } from '@/api/system/user/types';
import { updateUserProfile } from '@/api/system/user';
import modal from '@/plugins/modal';
import { useUserStore } from '@/store/modules/user';
import { useDict } from '@/utils/dict';

const visible = defineModel<boolean>();
const props = defineProps<{ user: Partial<UserVO> }>();
const emit = defineEmits<{ saved: [] }>();
const { sys_user_gender } = toRefs<any>(useDict('sys_user_gender'));
const userStore = useUserStore();
const formRef = ref<ElFormInstance>();
const saving = ref(false);
const fields = ['nickName', 'gender', 'phoneNumber', 'email'] as const;
const original = reactive({ nickName: '', gender: '', phoneNumber: '', email: '' });
const form = reactive({ ...original, password: '' });
const changed = computed(() => fields.filter(key => form[key] !== original[key]));
const removed = computed(() => [
  ...(original.phoneNumber && !form.phoneNumber ? ['手机号码'] : []),
  ...(original.email && !form.email ? ['电子邮箱'] : [])
]);
const rules: ElFormRules = {
  nickName: [{ required: true, whitespace: true, message: '请输入用户昵称', trigger: 'blur' }],
  phoneNumber: [{ pattern: /^1[3-9]\d{9}$/, message: '请输入正确的11位手机号码', trigger: 'blur' }],
  email: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' }],
  password: [{ required: true, whitespace: true, message: '请输入当前登录密码', trigger: 'blur' }]
};

const initForm = () => {
  for (const key of fields) original[key] = props.user[key] ?? '';
  Object.assign(form, original, { password: '' });
  formRef.value?.clearValidate();
};

const submit = async () => {
  if (saving.value || !changed.value.length) return;
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid || saving.value || !changed.value.length) return;
  const profile: UserProfileForm = { password: form.password };
  for (const key of changed.value) profile[key] = form[key];
  saving.value = true;
  try {
    await updateUserProfile(profile);
    if (profile.nickName) userStore.nickname = profile.nickName;
    modal.msgSuccess('资料已更新');
    visible.value = false;
    emit('saved');
  } catch {
    // 请求层已提示失败原因，保留编辑内容供重试。
  } finally {
    form.password = '';
    saving.value = false;
  }
};
</script>
