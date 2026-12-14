import type { PageResult, R } from '@/api/types';
import request from '@/api/request';
import type { MessageBoxVO, MessageVO } from './types';

export function getMessageBox() {
  return request<R<MessageBoxVO>>({
    url: '/resource/message/box',
    method: 'get'
  });
}

export function getMessageList(params: { category: string; pageNum: number; pageSize: number }) {
  return request<R<PageResult<MessageVO>>>({ url: '/resource/message/list', method: 'get', params });
}
