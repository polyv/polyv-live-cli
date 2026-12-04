/**
 * @fileoverview Unit tests for the pre-read of channel role delete
 */

import { ChannelHandler } from './channel.handler';
import { ChannelServiceSdk } from '../services/channel.service.sdk';
import { ChannelServiceConfig } from '../types/channel';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError } from '../utils/errors';

jest.mock('../services/channel.service.sdk');
const MockedChannelService = ChannelServiceSdk as jest.MockedClass<typeof ChannelServiceSdk>;

const consoleSpy = {
  log: jest.spyOn(console, 'log').mockImplementation(() => {}),
  error: jest.spyOn(console, 'error').mockImplementation(() => {})
};

describe('ChannelHandler.deleteRoleAccount', () => {
  const options = { channelId: '8961047', account: '0028961047', force: true, output: 'json' };
  let handler: ChannelHandler;
  let service: { getAccount: jest.Mock; deleteAccount: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    service = {
      getAccount: jest.fn().mockResolvedValue({ account: '0028961047', nickname: '助教一' }),
      deleteAccount: jest.fn().mockResolvedValue(true)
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

  it('reads the account, then deletes it and reports the result of the API', async () => {
    await handler.deleteRoleAccount(options);

    expect(service.getAccount.mock.invocationCallOrder[0]).toBeLessThan(
      service.deleteAccount.mock.invocationCallOrder[0]
    );
    expect(service.getAccount).toHaveBeenCalledWith('8961047', '0028961047');
    expect(service.deleteAccount).toHaveBeenCalledTimes(1);
    expect(service.deleteAccount).toHaveBeenCalledWith('8961047', '0028961047');
    expect(consoleSpy.log).toHaveBeenCalledWith(JSON.stringify({ success: true, result: true }, null, 2));
  });

  it('refuses an account the server says does not exist, before any delete', async () => {
    service.getAccount.mockRejectedValue(new Error('Failed to getAccount: account does not exist'));

    await expect(handler.deleteRoleAccount(options)).rejects.toThrow(
      new PolyVValidationError(
        '角色账号不存在: 0028961047 (Failed to getAccount: account does not exist)',
        'accountId',
        '0028961047',
        'not_found'
      )
    );
    expect(service.deleteAccount).not.toHaveBeenCalled();
    expect(consoleSpy.log).not.toHaveBeenCalled();
  });

  it('passes another read error through and sends no delete', async () => {
    service.getAccount.mockRejectedValue(new Error('Failed to getAccount: channel does not exist'));

    await expect(handler.deleteRoleAccount(options)).rejects.toThrow(
      'Failed to getAccount: channel does not exist'
    );
    expect(service.deleteAccount).not.toHaveBeenCalled();
  });

  it.each([null, undefined, 'not-an-account'])(
    'refuses when the read returns %p instead of an account',
    async (read) => {
      service.getAccount.mockResolvedValue(read);

      await expect(handler.deleteRoleAccount(options)).rejects.toThrow('角色账号不存在: 0028961047');
      expect(service.deleteAccount).not.toHaveBeenCalled();
    }
  );

  it('does not report success when the API answers result false', async () => {
    service.deleteAccount.mockResolvedValue(false);

    await expect(handler.deleteRoleAccount(options)).rejects.toThrow(
      'Role account 0028961047 was not deleted: the API returned false'
    );
    expect(consoleSpy.log).not.toHaveBeenCalledWith(expect.stringContaining('success'));
  });

  it('prints the success line only after the API confirmed the delete', async () => {
    await handler.deleteRoleAccount({ ...options, output: 'table' });

    expect(consoleSpy.log.mock.calls[0][0]).toContain('Role account deleted successfully');
  });
});
