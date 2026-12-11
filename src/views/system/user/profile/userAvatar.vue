<template>
  <div class="user-info-head">
    <button type="button" class="avatar-button" title="修改头像" aria-label="修改头像" @click="editCropper">
      <img :src="userStore.avatar" alt="用户头像" class="img-circle img-lg" />
      <span class="avatar-overlay" aria-hidden="true">
        <el-icon><Camera /></el-icon>
      </span>
    </button>
    <el-dialog
      v-model="open"
      title="修改头像"
      width="min(720px, calc(100vw - 32px))"
      append-to-body
      destroy-on-close
      :close-on-click-modal="!saving"
      :close-on-press-escape="!saving"
      :show-close="!saving"
      @opened="initializeCropper(userStore.getAvatarBlob() || userStore.avatar)"
      @closed="reset"
    >
      <div class="avatar-editor">
        <div class="crop-section">
          <div v-loading="imageLoading" class="crop-stage" :class="{ 'is-saving': saving }">
            <div ref="cropperHost" class="cropper-host"></div>
            <div v-if="imageError" class="crop-error">图片加载失败，请重新选择图片</div>
          </div>
          <div class="crop-tools">
            <el-upload
              ref="imageUploadRef"
              accept="image/jpeg,image/png,image/webp"
              :auto-upload="false"
              :show-file-list="false"
              :on-change="selectImage"
              :disabled="saving || imageLoading"
            >
              <el-button data-action="edit" :disabled="saving" icon="Upload">选择图片</el-button>
            </el-upload>
            <el-button-group>
              <el-button
                data-action="edit"
                icon="Plus"
                title="放大"
                aria-label="放大"
                :disabled="!canEdit"
                @click="transformImage('zoom', 0.1)"
              />
              <el-button
                data-action="edit"
                icon="Minus"
                title="缩小"
                aria-label="缩小"
                :disabled="!canEdit"
                @click="transformImage('zoom', -0.1)"
              />
              <el-button
                data-action="edit"
                icon="RefreshLeft"
                title="向左旋转"
                aria-label="向左旋转"
                :disabled="!canEdit"
                @click="transformImage('rotate', -90)"
              />
              <el-button
                data-action="edit"
                icon="RefreshRight"
                title="向右旋转"
                aria-label="向右旋转"
                :disabled="!canEdit"
                @click="transformImage('rotate', 90)"
              />
            </el-button-group>
          </div>
        </div>
        <div class="preview-section">
          <span class="preview-label">预览</span>
          <div class="avatar-preview">
            <canvas
              ref="previewCanvas"
              width="128"
              height="128"
              class="preview-canvas"
              aria-label="头像裁剪预览"
            ></canvas>
            <el-icon v-if="!imageReady"><User /></el-icon>
          </div>
        </div>
      </div>
      <el-form
        v-if="hasChanges"
        ref="avatarFormRef"
        :model="avatarForm"
        :rules="avatarRules"
        :disabled="saving"
        label-position="top"
        class="avatar-password"
        @submit.prevent="saveAvatar"
      >
        <el-form-item label="登录密码" prop="password">
          <el-input
            v-model="avatarForm.password"
            type="password"
            show-password
            autocomplete="current-password"
            placeholder="请输入当前登录密码"
          />
        </el-form-item>
      </el-form>
      <el-progress v-if="saving" :percentage="50" indeterminate :show-text="false" />
      <template #footer>
        <el-button data-action="cancel" :disabled="saving" @click="open = false">取消</el-button>
        <el-button
          data-action="submit"
          type="primary"
          :loading="saving"
          :disabled="!canEdit || !hasChanges"
          @click="saveAvatar"
        >
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import type { UploadFile, UploadInstance } from 'element-plus';
import { useResizeObserver } from '@vueuse/core';
import Cropper from 'cropperjs';
import type { OssUploadVO } from '@/api/system/oss/types';
import { uploadOss } from '@/api/system/oss';
import { getUserProfile, updateUserProfile } from '@/api/system/user';
import modal from '@/plugins/modal';
import { useUserStore } from '@/store/modules/user';
import { extractErrorMessage, isHandledRequestError } from '@/utils/request';
import { validateAvatarFile } from './avatarFile';

const userStore = useUserStore();
const open = ref(false);
const saving = ref(false);
const imageLoading = ref(false);
const imageReady = ref(false);
const imageError = ref(false);
const hasChanges = ref(false);
const cropperHost = ref<HTMLElement>();
const previewCanvas = ref<HTMLCanvasElement>();
const imageUploadRef = ref<UploadInstance>();
const avatarFormRef = ref<ElFormInstance>();
const avatarForm = reactive({ password: '' });
const avatarRules: ElFormRules = { password: [{ required: true, message: '请输入当前登录密码', trigger: 'blur' }] };
const canEdit = computed(() => imageReady.value && !imageLoading.value && !saving.value);
let cropper: Cropper | undefined;
let imageUrl: string | undefined;
let loadVersion = 0;
let cropVersion = 0;
let resizing = false;
let uploadedAvatar: { version: number; data: OssUploadVO; blob: Blob } | undefined;
const discardUpload = () => {
  uploadedAvatar = undefined;
};
let canvasSize: { width: number; height: number } | undefined;
let previewFrame = 0;
let previewTimer: ReturnType<typeof setTimeout> | undefined;
let previewDirty = false;
let previewBusy = false;
let previewImmediate = false;
let lastPreviewTime = 0;

// 拖动时每 100ms 最多绘制一次；松手后跳过间隔，立即补齐最终选区预览。
const schedulePreview = (immediate = false) => {
  previewDirty = true;
  previewImmediate ||= immediate;
  if (immediate && previewTimer !== undefined) {
    clearTimeout(previewTimer);
    previewTimer = undefined;
  }
  if (previewFrame || previewBusy || previewTimer !== undefined) return;
  previewFrame = requestAnimationFrame(async time => {
    previewFrame = 0;
    const remaining = 100 - (time - lastPreviewTime);
    if (!previewImmediate && remaining > 0) {
      previewTimer = setTimeout(() => {
        previewTimer = undefined;
        schedulePreview();
      }, remaining);
      return;
    }
    const selection = cropper?.getCropperSelection();
    if (!selection || !previewCanvas.value || !imageReady.value) return;
    const version = loadVersion;
    previewDirty = false;
    previewImmediate = false;
    previewBusy = true;
    lastPreviewTime = time;
    try {
      const canvas = await selection.$toCanvas({ width: 128, height: 128 });
      if (version !== loadVersion) return;
      const context = previewCanvas.value?.getContext('2d');
      context?.clearRect(0, 0, 128, 128);
      context?.drawImage(canvas, 0, 0);
    } catch {
      // 图片切换或组件销毁时，忽略已失效的预览，保存时仍会报告导出错误。
    } finally {
      previewBusy = false;
      if (previewDirty && imageReady.value) schedulePreview();
    }
  });
};

const handleCropChange = () => {
  // 适配窗口只改变显示尺寸，不算用户编辑，也不使已上传的裁剪结果失效。
  if (!imageReady.value || resizing) return;
  hasChanges.value = true;
  cropVersion++;
  if (uploadedAvatar) discardUpload();
  schedulePreview();
};
const handleCropEnd = () => schedulePreview(true);

// 裁剪框可移动和缩放，始终保持正方形；导出尺寸独立于选区显示尺寸。
const cropperTemplate = `
  <cropper-canvas background style="height: 100%; width: 100%;">
    <cropper-image rotatable scalable translatable></cropper-image>
    <cropper-shade></cropper-shade>
    <cropper-handle action="move" plain></cropper-handle>
    <cropper-selection aspect-ratio="1" movable resizable outlined>
      <cropper-grid role="grid" covered></cropper-grid>
      <cropper-handle action="move" theme-color="transparent"></cropper-handle>
      <cropper-handle action="n-resize"></cropper-handle>
      <cropper-handle action="e-resize"></cropper-handle>
      <cropper-handle action="s-resize"></cropper-handle>
      <cropper-handle action="w-resize"></cropper-handle>
      <cropper-handle action="ne-resize"></cropper-handle>
      <cropper-handle action="nw-resize"></cropper-handle>
      <cropper-handle action="se-resize"></cropper-handle>
      <cropper-handle action="sw-resize"></cropper-handle>
    </cropper-selection>
  </cropper-canvas>`;

const editCropper = () => {
  open.value = true;
};

const destroyCropper = () => {
  cancelAnimationFrame(previewFrame);
  clearTimeout(previewTimer);
  previewFrame = 0;
  previewTimer = undefined;
  previewDirty = false;
  previewImmediate = false;
  lastPreviewTime = 0;
  canvasSize = undefined;
  previewCanvas.value?.getContext('2d')?.clearRect(0, 0, 128, 128);
  cropper?.destroy();
  cropper = undefined;
  cropperHost.value?.replaceChildren();
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = undefined;
};

const fitImage = () => {
  const canvas = cropper?.getCropperCanvas();
  const image = cropper?.getCropperImage();
  const selection = cropper?.getCropperSelection();
  if (!canvas || !image || !selection || !canvas.clientWidth || !canvas.clientHeight) return;
  image.$center('contain');
  const imageRect = image.getBoundingClientRect();
  const size = Math.min(imageRect.width, imageRect.height, canvas.clientWidth, canvas.clientHeight);
  selection.$change((canvas.clientWidth - size) / 2, (canvas.clientHeight - size) / 2, size, size, 1);
  canvasSize = { width: canvas.clientWidth, height: canvas.clientHeight };
};

const initializeCropper = async (source: string | Blob) => {
  const version = ++loadVersion;
  imageReady.value = false;
  imageLoading.value = true;
  imageError.value = false;
  hasChanges.value = false;
  discardUpload();
  destroyCropper();
  // 独立地址由裁剪窗口持有，store 替换缓存时不会让当前编辑中的图片失效。
  if (source instanceof Blob) imageUrl = URL.createObjectURL(source);
  const sourceUrl = typeof source === 'string' ? source : imageUrl!;
  await nextTick();
  if (!open.value || version !== loadVersion || !cropperHost.value) return;
  try {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.alt = '待裁剪头像';
    image.src = sourceUrl;
    const editor = new Cropper(image, { container: cropperHost.value, template: cropperTemplate });
    cropper = editor;
    const cropperImage = editor.getCropperImage();
    const selection = editor.getCropperSelection();
    if (!cropperImage || !selection) throw new Error('裁剪组件初始化失败');
    await cropperImage.$ready();
    if (!open.value || version !== loadVersion) return;
    fitImage();
    // 图片变换及选区尺寸变化都会使缓存的上传结果失效。
    cropperImage.addEventListener('transform', handleCropChange);
    selection.addEventListener('change', handleCropChange);
    editor.getCropperCanvas()?.addEventListener('actionend', handleCropEnd);
    cropVersion++;
    imageReady.value = true;
    schedulePreview();
  } catch {
    if (version === loadVersion && open.value) imageError.value = true;
  } finally {
    if (version === loadVersion) imageLoading.value = false;
  }
};

useResizeObserver(cropperHost, () => {
  if (!imageReady.value || saving.value || !canvasSize) return;
  const canvas = cropper?.getCropperCanvas();
  const image = cropper?.getCropperImage();
  const selection = cropper?.getCropperSelection();
  if (!canvas || !image || !selection || !canvas.clientWidth || !canvas.clientHeight) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvasSize.width === width && canvasSize.height === height) return;
  // 图片和选区使用同一缩放、平移，保留所选原图区域及旋转角度。
  const scale = Math.min(width / canvasSize.width, height / canvasSize.height);
  const offsetX = (width - canvasSize.width * scale) / 2;
  const offsetY = (height - canvasSize.height * scale) / 2;
  const [a, b, c, d, e, f] = image.$getTransform();
  const centerX = image.offsetWidth / 2;
  const centerY = image.offsetHeight / 2;
  resizing = true;
  try {
    image.$setTransform(
      a * scale,
      b * scale,
      c * scale,
      d * scale,
      (centerX + e) * scale + offsetX - centerX,
      (centerY + f) * scale + offsetY - centerY
    );
    selection.$change(
      selection.x * scale + offsetX,
      selection.y * scale + offsetY,
      selection.width * scale,
      selection.height * scale,
      1
    );
  } finally {
    resizing = false;
  }
  canvasSize = { width, height };
  schedulePreview(true);
});

const transformImage = (action: 'zoom' | 'rotate', amount: number) => {
  if (!canEdit.value) return;
  const image = cropper?.getCropperImage();
  if (action === 'zoom') image?.$zoom(amount);
  else image?.$rotate(`${amount}deg`);
};

const selectImage = async (file: UploadFile) => {
  if (!file.raw || saving.value || imageLoading.value) return;
  const version = loadVersion;
  imageLoading.value = true;
  try {
    await validateAvatarFile(file.raw);
    if (!open.value || version !== loadVersion) return;
    await initializeCropper(file.raw);
    if (open.value && imageReady.value) hasChanges.value = true;
  } catch (error) {
    if (open.value && version === loadVersion)
      modal.msgError(error instanceof Error ? error.message : '无法读取图片，请重新选择');
  } finally {
    // 上传组件无需保留原文件列表，裁剪器已持有当前图片的独立地址。
    imageUploadRef.value?.clearFiles();
    if (version === loadVersion) imageLoading.value = false;
  }
};

watch(
  saving,
  value => {
    const canvas = cropper?.getCropperCanvas();
    if (canvas) canvas.disabled = value;
  },
  { flush: 'sync' }
);

/** 优先导出固定尺寸 WebP，浏览器不支持时使用其返回的 PNG；未改变裁剪时复用上传结果。 */
const saveAvatar = async () => {
  if (!canEdit.value || !hasChanges.value) return;
  const valid = await avatarFormRef.value?.validate().catch(() => false);
  const selection = cropper?.getCropperSelection();
  if (!valid || !canEdit.value || !hasChanges.value || !selection) return;
  saving.value = true;
  const editingVersion = loadVersion;
  try {
    const version = cropVersion;
    if (!uploadedAvatar || uploadedAvatar.version !== version) {
      const blob = await selection
        .$toCanvas({ width: 256, height: 256 })
        .then(
          canvas =>
            new Promise<Blob>((resolve, reject) => {
              canvas.toBlob(
                value => {
                  if (value) {
                    resolve(value);
                  } else {
                    reject(new Error('头像导出失败'));
                  }
                },
                'image/webp',
                0.85
              );
            })
        )
        .catch(() => {
          modal.msgError('头像导出失败，请重新选择图片');
          return null;
        });
      if (!blob) return;
      if (editingVersion !== loadVersion) return;
      const formData = new FormData();
      // Safari 不支持 Canvas 编码 WebP 时会返回 PNG，文件名保持与实际编码一致。
      const extension = blob.type === 'image/webp' ? 'webp' : 'png';
      formData.append('file', blob, `avatar.${extension}`);
      const res = await uploadOss(formData);
      if (editingVersion !== loadVersion) {
        return;
      }
      uploadedAvatar = { version, data: res.data, blob };
    }
    const candidate = uploadedAvatar;
    try {
      await updateUserProfile({ avatar: candidate.data.ossId, password: avatarForm.password }, false);
    } catch (error) {
      // 响应丢失不代表写入失败；重新读取当前头像确认结果，不据此删除上传文件。
      const current = await getUserProfile(false).catch(() => null);
      if (!current?.data?.user) {
        if (!isHandledRequestError(error)) modal.msgError('暂时无法确认头像修改结果，请刷新资料后查看');
        return;
      }
      if (!current || String(current.data.user.avatar ?? '') !== String(candidate.data.ossId)) {
        throw error;
      }
    }
    if (editingVersion !== loadVersion) return;
    await userStore.cacheAvatar(candidate.blob);
    avatarForm.password = '';
    open.value = false;
    modal.msgSuccess('修改成功');
  } catch (error) {
    if (!isHandledRequestError(error)) modal.msgError((await extractErrorMessage(error)) || '头像保存失败，请重试');
  } finally {
    saving.value = false;
  }
};

const reset = () => {
  loadVersion++;
  destroyCropper();
  discardUpload();
  imageUploadRef.value?.clearFiles();
  imageLoading.value = false;
  imageReady.value = false;
  imageError.value = false;
  hasChanges.value = false;
  avatarForm.password = '';
  avatarFormRef.value?.clearValidate();
};
onBeforeUnmount(reset);
</script>

<style lang="scss" scoped>
.user-info-head {
  position: relative;
  display: inline-block;
  width: 120px;
  height: 120px;
}
.avatar-button {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}
.img-circle {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
  border: 4px solid var(--app-surface-border);
  box-shadow: var(--app-shadow-sm);
}
.avatar-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 24px;
  opacity: 0;
  transition: opacity 0.2s;
  pointer-events: none;
}
.avatar-button:hover .avatar-overlay,
.avatar-button:focus-visible .avatar-overlay {
  opacity: 1;
}
.avatar-editor {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 160px;
  gap: 24px;
}
.crop-section {
  min-width: 0;
}
.crop-stage {
  position: relative;
  height: 300px;
  overflow: hidden;
  border-radius: var(--app-radius-md);
  background: var(--app-elevated-soft-bg);
}
.crop-stage.is-saving {
  pointer-events: none;
}
.crop-error {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: var(--app-elevated-soft-bg);
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.crop-tools {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
}
.preview-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding-top: 16px;
}
.preview-label {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.avatar-preview {
  position: relative;
  width: 128px;
  height: 128px;
  overflow: hidden;
  border-radius: 50%;
  background: var(--app-elevated-soft-bg);
  box-shadow: 0 0 0 1px var(--app-surface-border);
}
.avatar-preview > .el-icon {
  width: 100%;
  height: 100%;
  color: var(--el-text-color-placeholder);
  font-size: 40px;
}
.cropper-host,
.preview-canvas {
  width: 100%;
  height: 100%;
}
.preview-canvas {
  display: block;
}
.avatar-preview > .el-icon {
  position: absolute;
  inset: 0;
}
.avatar-password {
  margin-top: 20px;
}
@media (max-width: 600px) {
  .avatar-editor {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .crop-stage {
    height: 240px;
  }
  .preview-section {
    flex-direction: row;
    justify-content: center;
    padding-top: 0;
  }
}
</style>
