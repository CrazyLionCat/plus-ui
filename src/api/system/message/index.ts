import type { MessageBoxVO, MessageHistoryQuery, MessageHistoryVO } from '@/api/system/message/types';
import type { PageResult } from '@/api/types';
import type { AxiosPromise } from '@/utils/api-types';
import request from '@/utils/request';

/**
 * 查询当前用户的未读消息盒子
 * @returns 按系统、通知和工作流分类的消息列表
 */
export const getMessageBox = (): AxiosPromise<MessageBoxVO> => {
  return request({
    url: '/resource/message/box',
    method: 'get'
  });
};

/**
 * 分页查询当前用户收到的消息，最新消息排在前面
 * @param query 分页参数及可选的阅读状态
 * @returns 消息记录和符合条件的总条数
 */
export const getMessageList = (query: MessageHistoryQuery): AxiosPromise<PageResult<MessageHistoryVO>> => {
  return request({
    url: '/resource/message/list',
    method: 'get',
    params: query
  });
};

/**
 * 将当前用户可见的指定消息标记为已读
 * @param messageIds 消息 ID 列表，最多 100 条
 * @returns 操作结果
 */
export const markMessagesRead = (messageIds: Array<string | number>): AxiosPromise<void> => {
  return request({
    url: '/resource/message/read',
    method: 'put',
    data: messageIds
  });
};
