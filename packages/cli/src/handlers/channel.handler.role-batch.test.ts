/**
 * @fileoverview Unit tests for the chat-when-banned switch of channel role batch-create
 */

import { ChannelHandler } from './channel.handler';
import { ChannelServiceSdk } from '../services/channel.service.sdk';
import { ChannelServiceConfig } from '../types/channel';
import { AuthConfig } from '../types/auth';

jest.mock('../services/channel.service.sdk');
const MockedChannelService = ChannelServiceSdk as jest.MockedClass<typeof ChannelServiceSdk>;

const consoleSpy = {
  log: jest.spyOn(console, 'log').mockImplementation(() => {}),
  error: jest.spyOn(console, 'error').mockImplementation(() => {})
};

// What the batch-create API answers: one account object per element sent, in the order sent.
const CREATED = [
  { account: '0028961047', role: 'Guest', nickname: '甲', chatWhenBannedEnabled: 'Y' },
  { account: '0038961047', role: 'Assistant', nickname: '乙', chatWhenBannedEnabled: 'Y' },
  { account: '0048961047', role: 'Guest', nickname: '丙', chatWhenBannedEnabled: 'Y' }
];
const SWITCH = [{ code: 'chatWhenBannedEnabled', enabled: 'N' }];

describe('ChannelHandler.batchCreateRoleAccounts', () => {
  const accounts = [
    { role: 'Guest', nickname: '甲' },
    { role: 'Assistant', nickname: '乙' },
    { role: 'Guest', nickname: '丙' }
  ];
  const base = { channelId: '8961047', accounts, force: true, output: 'json' };
  let handler: ChannelHandler;
  let service: { batchCreateAccounts: jest.Mock; updateAccountInfo: jest.Mock };
  // The JSON the command printed: the array starts with `[`
  const printed = () =>
    JSON.parse(
      consoleSpy.log.mock.calls.map((call) => String(call[0])).find((line) => line.trimStart().startsWith('[')) as string
    );

  beforeEach(() => {
    jest.clearAllMocks();
    service = {
      batchCreateAccounts: jest.fn().mockImplementation(async () => CREATED.map((item) => ({ ...item }))),
      // The update API answers with the account as it stands after the update
      updateAccountInfo: jest.fn().mockImplementation(async (params: { account: string }) => ({
        account: params.account,
        chatWhenBannedEnabled: 'N'
      }))
    };
    MockedChannelService.mockImplementation(() => service as unknown as ChannelServiceSdk);

    const authConfig: AuthConfig = {
      appId: 'test-app-id',
      appSecret: 'test-app-secret',
      userId: 'test-user-id'
    };
    const serviceConfig: ChannelServiceConfig = {
      baseUrl: 'https://api.polyv.net',
      timeout: 30000,
      maxRetries: 3,
      debug: false
    };
    handler = new ChannelHandler(authConfig, serviceConfig);
  });

  afterAll(() => {
    Object.values(consoleSpy).forEach((spy) => spy.mockRestore());
  });

  it('creates the accounts and sends no account update when no switch is given', async () => {
    await handler.batchCreateRoleAccounts(base);

    expect(service.batchCreateAccounts).toHaveBeenCalledWith('8961047', accounts);
    expect(service.updateAccountInfo).not.toHaveBeenCalled();
    expect(printed()).toEqual(CREATED);
  });

  it('sets the switch on every guest the batch created, with one account update per guest after the create', async () => {
    await handler.batchCreateRoleAccounts({ ...base, chatWhenBannedEnabled: 'N' });

    expect(service.batchCreateAccounts.mock.invocationCallOrder[0]).toBeLessThan(
      service.updateAccountInfo.mock.invocationCallOrder[0]
    );
    expect(service.updateAccountInfo.mock.calls).toEqual([
      [{ channelId: '8961047', account: '0028961047', purviewList: SWITCH }],
      [{ channelId: '8961047', account: '0048961047', purviewList: SWITCH }]
    ]);
    // Each guest shows the value the update returned; the assistant is printed as created
    expect(
      printed().map((item: { account: string; chatWhenBannedEnabled: string }) => [item.account, item.chatWhenBannedEnabled])
    ).toEqual([
      ['0028961047', 'N'],
      ['0038961047', 'Y'],
      ['0048961047', 'N']
    ]);
  });

  it('names the created accounts when a follow-up update fails, and prints nothing', async () => {
    service.updateAccountInfo.mockRejectedValueOnce(new Error('Unexpected error: connection reset'));

    await expect(handler.batchCreateRoleAccounts({ ...base, chatWhenBannedEnabled: 'N' })).rejects.toThrow(
      'Role accounts 0028961047, 0038961047, 0048961047 were created, but chatWhenBannedEnabled=N was not set on guest ' +
        '0028961047 (Unexpected error: connection reset). Set it with channel role account-update.'
    );

    expect(service.updateAccountInfo).toHaveBeenCalledTimes(1);
    expect(consoleSpy.log).not.toHaveBeenCalled();
  });

  it('asks before creating when --force is not given, and sends nothing', async () => {
    await expect(handler.batchCreateRoleAccounts({ ...base, force: undefined, chatWhenBannedEnabled: 'N' })).rejects.toThrow(
      'Use --force'
    );

    expect(service.batchCreateAccounts).not.toHaveBeenCalled();
    expect(service.updateAccountInfo).not.toHaveBeenCalled();
  });
});
