import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useNoticeStore } from '../../store/modules/notice';

const { getMessageBox } = vi.hoisted(() => ({ getMessageBox: vi.fn() }));
vi.mock('@/api/system/message', () => ({ getMessageBox }));
vi.mock('@/utils/request', () => ({ default: vi.fn() }));
vi.mock('@/utils/auth', () => ({ getToken: () => 'token' }));
vi.mock('element-plus', () => ({ ElNotification: vi.fn() }));

const message = (id: number) => ({ messageId: id, category: 'system', type: 'message', source: 'backend', title: '消息', message: '提醒' });

beforeEach(() => {
  setActivePinia(createPinia());
  getMessageBox.mockReset();
  vi.stubGlobal('window', { addEventListener: vi.fn() });
  vi.stubGlobal('document', { addEventListener: vi.fn(), visibilityState: 'visible' });
  vi.stubEnv('VITE_APP_MESSAGE_ENABLED', 'true');
});

describe('消息盒子同步', () => {
  it('使用服务端未读总数而非最多十条的列表长度', async () => {
    getMessageBox.mockResolvedValue({ data: { systemCount: 25, noticeCount: 3, workflowCount: 2,
      systemList: Array.from({ length: 10 }, (_, index) => message(index + 1)), noticeList: [], workflowList: [] } });
    const { initMessageBox } = await import('../push');
    await initMessageBox();
    const store = useNoticeStore();
    expect(store.state.notices).toHaveLength(10);
    expect(store.state.counts).toEqual({ system: 25, notice: 3, workflow: 2 });
    expect(store.unreadCount).toBe(30);
  });

  it('已读操作与查询并发时，后续查询重新获取正确数量和列表', async () => {
    let resolveFirst!: (value: unknown) => void;
    getMessageBox.mockReturnValueOnce(new Promise(resolve => { resolveFirst = resolve; }));
    getMessageBox.mockResolvedValueOnce({ data: { systemCount: 1, noticeCount: 0, workflowCount: 0,
      systemList: [message(2)], noticeList: [], workflowList: [] } });
    const { initMessageBox } = await import('../push');
    const store = useNoticeStore();
    const pending = initMessageBox();
    store.markReadBatch([1]);
    const refresh = initMessageBox();
    resolveFirst({ data: { systemCount: 2, noticeCount: 0, workflowCount: 0,
      systemList: [message(1), message(2)], noticeList: [], workflowList: [] } });
    await Promise.all([pending, refresh]);
    expect(getMessageBox).toHaveBeenCalledTimes(2);
    expect(store.state.counts.system).toBe(1);
    expect(store.state.notices.map(item => item.messageId)).toEqual([2]);
  });
});
