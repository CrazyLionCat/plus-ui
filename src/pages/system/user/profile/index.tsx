import './profile.less';
import {
  DeleteOutlined,
  RotateLeftOutlined,
  RotateRightOutlined,
  CameraOutlined,
  UserOutlined,
  LockOutlined,
  LinkOutlined,
  DesktopOutlined,
  HistoryOutlined,
  FileTextOutlined
} from '@ant-design/icons';
import { PageContainer, ProTable, type ProColumns } from '@ant-design/pro-components';
import { history, useSearchParams } from '@umijs/max';
import { useRequest } from 'ahooks';
import {
  Avatar,
  Button,
  Card,
  Skeleton,
  Result,
  Form,
  Image,
  Input,
  message,
  Modal,
  Progress,
  Popconfirm,
  Radio,
  Slider,
  Space,
  Tabs,
  Upload,
  type UploadProps
} from 'antd';
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import CropperModule, { type Area, type CropperProps, type Point } from 'react-easy-crop';
import type { OnlineVO } from '@/api/monitor/online/types';
import type { SocialAuthVO } from '@/api/system/social/types';
import type { UserInfoVO, UserProfileForm } from '@/api/system/user/types';
import { logout } from '@/api/login';
import { delOnline, getOnline } from '@/api/monitor/online';
import { uploadOss } from '@/api/system/oss';
import { authRouterUrl, authUnlock, getAuthPlatforms, getAuthList } from '@/api/system/social/auth';
import { getUserProfile, updateUserProfile, updateUserPwd } from '@/api/system/user';
import giteeIcon from '@/assets/icons/svg/gitee.svg';
import githubIcon from '@/assets/icons/svg/github.svg';
import maxkeyIcon from '@/assets/icons/svg/maxkey.svg';
import topiamIcon from '@/assets/icons/svg/topiam.svg';
import wechatIcon from '@/assets/icons/svg/wechat.svg';
import defaultAvatar from '@/assets/images/profile.jpg';
import DeviceValue from '@/components/common/DeviceValue';
import DictTag from '@/components/common/DictTag';
import { useDict } from '@/hooks/useDict';
import { useLoading } from '@/hooks/useLoading';
import { usePermissionStore } from '@/stores/permissionStore';
import { useTagsViewStore } from '@/stores/tagsViewStore';
import { useUserStore } from '@/stores/userStore';
import { getToken, removeToken } from '@/utils/auth';
import { dictOptions } from '@/utils/dict';
import { closePush } from '@/utils/push';
import { getUploadErrorMessage, validateUploadFile } from '@/utils/upload';
import AccountLog from './AccountLog';

// react-easy-crop 6.2.x 的 CommonJS 类型声明遗漏了默认导出，运行时仍为默认组件。
type CropperComponentProps = Partial<CropperProps> & Pick<CropperProps, 'crop' | 'onCropChange'>;
const Cropper = CropperModule as unknown as ComponentType<CropperComponentProps>;

const socialProviders = [
  { source: 'wechat', label: '微信', icon: wechatIcon },
  { source: 'maxkey', label: 'MaxKey', icon: maxkeyIcon },
  { source: 'topiam', label: 'TopIam', icon: topiamIcon },
  { source: 'gitee', label: 'Gitee', icon: giteeIcon },
  { source: 'github', label: 'GitHub', icon: githubIcon }
];
const avatarFileTypes = ['png', 'jpg', 'jpeg'];
const avatarOutputSize = 200;
const initialAvatarCrop: Point = { x: 0, y: 0 };

function socialProvider(source?: string) {
  return socialProviders.find(item => item.source === source?.toLowerCase());
}

function socialLabel(source?: string) {
  return socialProvider(source)?.label || source || '-';
}

function socialIcon(source?: string) {
  const provider = socialProvider(source);
  if (!provider) return null;
  return <img className="social-provider-icon" src={provider.icon} alt="" />;
}

function socialProviderNode(source?: string) {
  return (
    <span className="social-provider-name">
      {socialIcon(source)}
      <span>{socialLabel(source)}</span>
    </span>
  );
}

function createImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', error => reject(error));
    image.src = url;
  });
}

function getRadianAngle(degreeValue: number) {
  return (degreeValue * Math.PI) / 180;
}

function rotateSize(width: number, height: number, rotation: number) {
  const rotRad = getRadianAngle(rotation);
  return {
    width: Math.abs(Math.cos(rotRad) * width) + Math.abs(Math.sin(rotRad) * height),
    height: Math.abs(Math.sin(rotRad) * width) + Math.abs(Math.cos(rotRad) * height)
  };
}

async function getCroppedAvatarBlob(imageSrc: string, crop: Area, rotation: number) {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rotRad = getRadianAngle(rotation);
  const { width: bBoxWidth, height: bBoxHeight } = rotateSize(image.naturalWidth, image.naturalHeight, rotation);

  canvas.width = bBoxWidth;
  canvas.height = bBoxHeight;
  ctx.translate(bBoxWidth / 2, bBoxHeight / 2);
  ctx.rotate(rotRad);
  ctx.translate(-image.naturalWidth / 2, -image.naturalHeight / 2);
  ctx.drawImage(image, 0, 0);

  const croppedCanvas = document.createElement('canvas');
  const croppedCtx = croppedCanvas.getContext('2d');
  if (!croppedCtx) return null;

  croppedCanvas.width = avatarOutputSize;
  croppedCanvas.height = avatarOutputSize;
  croppedCtx.drawImage(canvas, crop.x, crop.y, crop.width, crop.height, 0, 0, avatarOutputSize, avatarOutputSize);

  return new Promise<Blob | null>(resolve => croppedCanvas.toBlob(resolve, 'image/png'));
}

function avatarUploadFileName(fileName: string) {
  return fileName.replace(/\.[^.]+$/, '') || 'avatar';
}

function normalizeOnlineDevices(payload: OnlineVO[] | { rows?: OnlineVO[] } | undefined) {
  if (Array.isArray(payload)) return payload;
  return payload?.rows || [];
}

export default function Profile() {
  const [userForm] = Form.useForm<UserProfileForm>();
  const [pwdForm] = Form.useForm<{ oldPassword: string; newPassword: string; confirmPassword: string }>();
  const reloadMenus = usePermissionStore(state => state.reloadMenus);
  const dicts = useDict('sys_user_gender', 'sys_device_type');
  const [profile, setProfile] = useState<UserInfoVO>();
  const [params] = useSearchParams();
  const [progress, setProgress] = useState(0);
  const [section, setSection] = useState(
    params.get('section') === 'applications' || params.get('tab') === 'social' ? 'applications' : 'profile'
  );
  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const { loading: saving, withLoading: save } = useLoading();
  const online = useRequest(getOnline, { ready: section === 'devices' });
  const socials = useRequest(getAuthList, { ready: section === 'applications' });
  const providers = useRequest(getAuthPlatforms, { ready: section === 'applications' });
  const devices = normalizeOnlineDevices(online.data?.data);
  const auths = socials.data?.data || [];
  const platforms = providers.data?.data || [];
  const configured = (source?: string) => platforms.find(item => item.toLowerCase() === source?.toLowerCase());
  const available = platforms.filter(source => !auths.some(row => configured(row.source) === source));
  const { loading, withLoading } = useLoading();
  const { loading: avatarUploading, withLoading: withAvatarUploading } = useLoading();
  const [avatarCropOpen, setAvatarCropOpen] = useState(false);
  const [avatarCropUrl, setAvatarCropUrl] = useState('');
  const [avatarFileName, setAvatarFileName] = useState('avatar.png');
  const [avatarCrop, setAvatarCrop] = useState<Point>(initialAvatarCrop);
  const [avatarZoom, setAvatarZoom] = useState(1);
  const [avatarRotation, setAvatarRotation] = useState(0);
  const [avatarCroppedAreaPixels, setAvatarCroppedAreaPixels] = useState<Area>();
  const user = profile?.user || {};
  const genderOptions = useMemo(() => dictOptions(dicts.sys_user_gender), [dicts.sys_user_gender]);

  const onAvatarCropComplete = useCallback((_croppedArea: Area, croppedAreaPixels: Area) => {
    setAvatarCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const loadProfile = useCallback(async () => {
    await withLoading(async () => {
      setFailed(false);
      try {
        const profileRes = await getUserProfile();
        setProfile(profileRes.data);
      } catch {
        setFailed(true);
      }
    });
  }, [withLoading]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const submitUserInfo = async () => {
    const values = await userForm.validateFields();
    const profileForm: UserProfileForm = {
      nickName: values.nickName?.trim(),
      phoneNumber: values.phoneNumber,
      email: values.email,
      gender: values.gender
    };
    await updateUserProfile(profileForm);
    setEditOpen(false);
    message.success('修改成功');
    await reloadMenus();
    await loadProfile();
  };

  const submitPwd = async () => {
    const values = await pwdForm.validateFields();
    await updateUserPwd(values.oldPassword, values.newPassword);
    setPasswordOpen(false);
    message.success('修改成功');
    pwdForm.resetFields();
  };

  const uploadProps: UploadProps = {
    showUploadList: false,
    accept: avatarFileTypes.map(item => `.${item}`).join(','),
    beforeUpload: file => {
      if (
        !validateUploadFile(file, { fileTypes: avatarFileTypes, maxSizeMB: 5, fileKind: '头像图片', matchMime: true })
      ) {
        return Upload.LIST_IGNORE;
      }
      if (avatarCropUrl) {
        window.URL.revokeObjectURL(avatarCropUrl);
      }
      setAvatarFileName(file.name || 'avatar.png');
      setAvatarCrop(initialAvatarCrop);
      setAvatarZoom(1);
      setAvatarRotation(0);
      setAvatarCroppedAreaPixels(undefined);
      setAvatarCropUrl(window.URL.createObjectURL(file));
      setAvatarCropOpen(true);
      return Upload.LIST_IGNORE;
    }
  };

  const closeAvatarCrop = () => {
    if (avatarCropUrl) {
      window.URL.revokeObjectURL(avatarCropUrl);
    }
    setAvatarCropOpen(false);
    setAvatarCropUrl('');
    setAvatarCrop(initialAvatarCrop);
    setAvatarZoom(1);
    setAvatarRotation(0);
    setAvatarCroppedAreaPixels(undefined);
  };

  const submitAvatarCrop = async () => {
    if (!avatarCropUrl || !avatarCroppedAreaPixels) {
      message.warning('请先选择头像图片');
      return;
    }
    const blob = await getCroppedAvatarBlob(avatarCropUrl, avatarCroppedAreaPixels, avatarRotation);
    if (!blob) {
      message.error('头像裁剪失败');
      return;
    }
    const formData = new FormData();
    formData.append('file', blob, `${avatarUploadFileName(avatarFileName)}.png`);
    await withAvatarUploading(async () => {
      try {
        setProgress(0);
        const res = await uploadOss(formData, setProgress);
        if (!res.data.ossId) {
          throw new Error('头像上传失败');
        }
        try {
          await updateUserProfile({ avatar: res.data.ossId });
        } catch (error) {
          const current = await getUserProfile();
          if (String(current.data.user?.avatar) !== String(res.data.ossId)) throw error;
        }
        message.success('修改成功');
        closeAvatarCrop();
        await reloadMenus();
        await loadProfile();
      } catch (error) {
        message.error(getUploadErrorMessage(error, '头像上传失败'));
      }
    });
  };

  const deleteDevice = async (row: OnlineVO) => {
    if (row.tokenId === getToken()) {
      try {
        await logout();
      } finally {
        closePush();
        removeToken();
        useUserStore.getState().clearUserInfo();
        usePermissionStore.getState().clearMenus();
        useTagsViewStore.getState().resetTags();
        history.replace('/login');
      }
      return;
    }
    await delOnline(row.tokenId);
    message.success('删除成功');
    online.refresh();
  };

  const unlockAuth = async (row: SocialAuthVO) => {
    await authUnlock(row.id);
    message.success('解绑成功');
    socials.refresh();
  };

  const bindAuth = async (source: string) => {
    const res = await authRouterUrl(source);
    window.location.assign(res.data);
  };

  const deviceColumns: ProColumns<OnlineVO>[] = [
    {
      title: '设备类型',
      dataIndex: 'deviceType',
      width: 120,
      render: (_, row) => <DictTag options={dicts.sys_device_type} value={row.deviceType} />
    },
    { title: '主机', dataIndex: 'ipaddr', ellipsis: true },
    { title: '登录地点', dataIndex: 'loginLocation', ellipsis: true },
    { title: '操作系统', dataIndex: 'os', render: (_, row) => <DeviceValue value={row.os} /> },
    { title: '浏览器', dataIndex: 'browser', render: (_, row) => <DeviceValue browser value={row.browser} /> },
    { title: '登录时间', dataIndex: 'loginTime', valueType: 'dateTime', width: 170 },
    {
      title: '操作',
      valueType: 'option',
      width: 125,
      fixed: 'right',
      render: (_, row) => (
        <Popconfirm
          title={row.tokenId === getToken() ? '确认退出当前设备？' : '确认强制下线此设备？'}
          onConfirm={() => deleteDevice(row)}
        >
          <Button type="link" danger size="small">
            {row.tokenId === getToken() ? '退出当前设备' : '强制下线'}
          </Button>
        </Popconfirm>
      )
    }
  ];

  const authColumns: ProColumns<SocialAuthVO>[] = [
    { title: '绑定账号平台', dataIndex: 'source', width: 160, render: (_, row) => socialProviderNode(row.source) },
    {
      title: '头像',
      dataIndex: 'avatar',
      width: 100,
      render: (_, row) => <Image width={44} height={44} src={row.avatar || defaultAvatar} />
    },
    { title: '第三方账号', dataIndex: 'userName', ellipsis: true },
    { title: '绑定时间', dataIndex: 'createTime', valueType: 'dateTime', width: 170 },
    {
      title: '操作',
      valueType: 'option',
      width: 128,
      fixed: 'right',
      render: (_, row) => (
        <Space>
          {configured(row.source) && (
            <Popconfirm
              title="更换后原账号将不能用于登录，是否继续？"
              onConfirm={() => bindAuth(configured(row.source)!)}
            >
              <Button type="link" size="small">
                更换
              </Button>
            </Popconfirm>
          )}
          <Popconfirm
            title={`您确定要解除"${socialLabel(row.source)}"的账号绑定吗？`}
            onConfirm={() => unlockAuth(row)}
          >
            <Button type="link" danger size="small" icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      )
    }
  ];

  const phone = user.phoneNumber;
  const email = user.email;
  const at = email?.indexOf('@') ?? -1;
  const row = (label: string, value: React.ReactNode, full = false) => (
    <div className={full ? 'profile-line full' : 'profile-line'}>
      <span>{label}</span>
      <div>{value}</div>
    </div>
  );
  const edit = (
    <Button
      type="link"
      onClick={() => {
        userForm.resetFields();
        userForm.setFieldsValue(user);
        setEditOpen(true);
      }}
    >
      编辑资料
    </Button>
  );
  const details = (
    <div className="profile-details">
      <div className="profile-avatar">
        <Upload {...uploadProps}>
          <button type="button" aria-label="修改头像">
            <Avatar size={128} src={user.avatarUrl || defaultAvatar} />
            <CameraOutlined />
          </button>
        </Upload>
        <h3>{user.nickName || user.userName || '用户'}</h3>
      </div>
      <h4>基本信息{edit}</h4>
      <div className="profile-grid">
        {row('用户昵称', user.nickName || '未填写')}
        {row('性别', genderOptions.find(option => String(option.value) === String(user.gender))?.label || '未填写')}
      </div>
      <h4>账号信息</h4>
      <div className="profile-grid">
        {row('账号名', user.userName || '-')}
        {row('用户 ID', user.userId ?? '-')}
        {row('所属部门', user.deptName || '未分配')}
        {row('所属岗位', profile?.postGroup || '未分配')}
        {row('所属角色', profile?.roleGroup || '未分配', true)}
        {row('最后登录 IP', user.loginIp || '-')}
        {row('最后登录时间', user.loginDate || '-')}
        {row('创建时间', user.createTime || '-', true)}
      </div>
    </div>
  );
  const security = (
    <div className="profile-details">
      <h4>登录方式</h4>
      <div className="profile-line">
        <span>登录密码</span>
        <div>用于账号登录和身份验证</div>
        <Button
          type="link"
          onClick={() => {
            pwdForm.resetFields();
            setPasswordOpen(true);
          }}
        >
          修改密码
        </Button>
      </div>
      <h4>联系方式{edit}</h4>
      {row('手机号码', !phone ? '未绑定' : phone.length > 7 ? phone.slice(0, 3) + '****' + phone.slice(-4) : '****')}
      {row('电子邮箱', !email ? '未绑定' : at > 0 ? email.slice(0, Math.min(2, at)) + '***' + email.slice(at) : '****')}
    </div>
  );
  const settings = (body: React.ReactNode) =>
    failed ? (
      <Result
        status="error"
        title="个人资料加载失败"
        extra={
          <Button loading={loading} onClick={loadProfile}>
            重试
          </Button>
        }
      />
    ) : !profile ? (
      <Skeleton active paragraph={{ rows: 8 }} />
    ) : (
      body
    );
  return (
    <PageContainer title={false}>
      <Card className="profile-shell" styles={{ body: { padding: 0 } }}>
        <Tabs
          activeKey={section}
          onChange={setSection}
          tabBarGutter={28}
          items={[
            { key: 'profile', icon: <UserOutlined />, label: '个人资料', children: settings(details) },
            { key: 'security', icon: <LockOutlined />, label: '账号安全', children: settings(security) },
            {
              key: 'applications',
              icon: <LinkOutlined />,
              label: '授权应用',
              children: (
                <Space orientation="vertical" size={16} style={{ width: '100%' }}>
                  <ProTable<SocialAuthVO>
                    loading={socials.loading}
                    rowKey="id"
                    columns={authColumns}
                    scroll={{ x: 900 }}
                    options={false}
                    dataSource={auths}
                    search={false}
                    pagination={false}
                  />
                  <Space wrap>
                    {providers.error || socials.error ? (
                      <Button
                        onClick={() => {
                          providers.refresh();
                          socials.refresh();
                        }}
                      >
                        重新加载绑定信息
                      </Button>
                    ) : (
                      available.map(source => (
                        <Button
                          key={source}
                          disabled={socials.loading}
                          icon={socialIcon(source)}
                          onClick={() => bindAuth(source)}
                        >
                          {socialLabel(source)}
                        </Button>
                      ))
                    )}
                  </Space>
                </Space>
              )
            },
            {
              key: 'devices',
              icon: <DesktopOutlined />,
              label: '登录设备',
              children: online.error ? (
                <Result
                  status="error"
                  title="设备列表加载失败"
                  extra={<Button onClick={online.refresh}>重试</Button>}
                />
              ) : (
                <ProTable<OnlineVO>
                  loading={online.loading}
                  rowKey="tokenId"
                  columns={deviceColumns}
                  scroll={{ x: 1000 }}
                  options={false}
                  dataSource={devices}
                  search={false}
                  pagination={false}
                />
              )
            },
            { key: 'history', icon: <HistoryOutlined />, label: '登录历史', children: <AccountLog login /> },
            { key: 'activity', icon: <FileTextOutlined />, label: '账号动态', children: <AccountLog /> }
          ]}
        />
      </Card>
      <Modal
        forceRender
        title="编辑资料"
        open={editOpen}
        confirmLoading={saving}
        onOk={() => save(submitUserInfo)}
        onCancel={() => setEditOpen(false)}
      >
        {' '}
        <Form form={userForm} layout="vertical" style={{ maxWidth: 560 }}>
          <Form.Item
            name="nickName"
            label="用户昵称"
            rules={[{ required: true, whitespace: true, message: '用户昵称不能为空' }]}
          >
            <Input maxLength={30} />
          </Form.Item>
          <Form.Item
            name="phoneNumber"
            label="手机号码"
            rules={[{ pattern: /^1[3456789][0-9]\d{8}$/, message: '请输入正确的手机号码' }]}
          >
            <Input maxLength={11} />
          </Form.Item>
          <Form.Item name="email" label="邮箱" rules={[{ type: 'email', message: '请输入正确的邮箱地址' }]}>
            <Input maxLength={50} />
          </Form.Item>
          <Form.Item name="gender" label="性别">
            <Radio.Group options={genderOptions} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        forceRender
        title="修改密码"
        open={passwordOpen}
        confirmLoading={saving}
        onOk={() => save(submitPwd)}
        onCancel={() => setPasswordOpen(false)}
      >
        {' '}
        <Form form={pwdForm} layout="vertical" style={{ maxWidth: 560 }}>
          <Form.Item name="oldPassword" label="旧密码" rules={[{ required: true, message: '旧密码不能为空' }]}>
            <Input.Password placeholder="请输入旧密码" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[
              { required: true, message: '新密码不能为空' },
              { min: 6, max: 20, message: '长度在 6 到 20 个字符' },
              { pattern: /^[^<>"'|\\]+$/, message: '不能包含非法字符：< > " \' \\ |' }
            ]}
          >
            <Input.Password placeholder="请输入新密码" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="确认密码"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: '确认密码不能为空' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) return Promise.resolve();
                  return Promise.reject(new Error('两次输入的密码不一致'));
                }
              })
            ]}
          >
            <Input.Password placeholder="请确认新密码" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="裁剪头像"
        open={avatarCropOpen}
        width={640}
        confirmLoading={avatarUploading}
        onOk={submitAvatarCrop}
        onCancel={closeAvatarCrop}
        destroyOnHidden
      >
        {avatarUploading && <Progress percent={progress} />}
        {avatarCropUrl && (
          <div className="avatar-cropper-react">
            <div style={{ position: 'relative', height: 360, width: '100%', background: '#111', borderRadius: 6 }}>
              <Cropper
                image={avatarCropUrl}
                crop={avatarCrop}
                zoom={avatarZoom}
                rotation={avatarRotation}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setAvatarCrop}
                onZoomChange={setAvatarZoom}
                onRotationChange={setAvatarRotation}
                onCropComplete={onAvatarCropComplete}
              />
            </div>
            <Space orientation="vertical" size={12} style={{ marginTop: 12, width: '100%' }}>
              <Space>
                <Button icon={<RotateLeftOutlined />} onClick={() => setAvatarRotation(value => value - 90)}>
                  左旋转
                </Button>
                <Button icon={<RotateRightOutlined />} onClick={() => setAvatarRotation(value => value + 90)}>
                  右旋转
                </Button>
              </Space>
              <Slider min={1} max={3} step={0.1} value={avatarZoom} onChange={setAvatarZoom} />
            </Space>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
}
