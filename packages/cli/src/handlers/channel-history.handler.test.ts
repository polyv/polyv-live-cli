import { ChannelHandler } from './channel.handler';
import { StreamHandler } from './stream.handler';
import { ProductHandler } from './product.handler';
import { ChatHandler } from './chat.handler';
import { TransmitHandler } from './transmit.handler';

const authConfig = { appId: 'app', appSecret: 'secret', userId: 'user' };
const serviceConfig = { baseUrl: 'https://api.polyv.net', timeout: 30000, debug: false };

describe('channel historical operate/state/marquee handlers', () => {
  let consoleLog: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleLog = jest.spyOn(console, 'log').mockImplementation();
  });

  afterEach(() => {
    consoleLog.mockRestore();
  });

  it('forwards channel historical writes after force confirmation', async () => {
    const service = {
      updateCallbackSetting: jest.fn().mockResolvedValue(true),
      setDiyUrlMarquee: jest.fn().mockResolvedValue(true),
      batchAddSubmeeting: jest.fn().mockResolvedValue(['2']),
      setMaxViewer: jest.fn().mockResolvedValue(true),
    };
    const handler = new ChannelHandler(authConfig, serviceConfig as any);
    (handler as any).channelService = service;

    await handler.updateCallbackSetting({
      channelId: '1',
      streamCallbackUrl: 'https://callback.test',
      force: true,
      output: 'json',
    });
    await handler.setDiyUrlMarquee({
      channelId: '1',
      marqueeRestrict: 'Y',
      url: 'https://example.test',
      force: true,
      output: 'json',
    });
    await handler.batchAddSubmeeting({
      channelId: '1',
      subChannels: [{ channelId: '2' }],
      force: true,
      output: 'json',
    });
    await handler.setMaxViewer({
      channelId: '1',
      userId: 'user',
      maxViewer: 100,
      force: true,
      output: 'json',
    });

    expect(service.updateCallbackSetting).toHaveBeenCalledWith('1', { streamCallbackUrl: 'https://callback.test' });
    expect(service.setDiyUrlMarquee).toHaveBeenCalledWith({ channelId: '1', marqueeRestrict: 'Y', url: 'https://example.test' });
    expect(service.batchAddSubmeeting).toHaveBeenCalledWith({ channelId: '1', subChannels: [{ channelId: '2' }] });
    expect(service.setMaxViewer).toHaveBeenCalledWith('1', 'user', 100);
  });

  it('refuses an empty follow entry text or popup text before calling updateChannelsFollow', async () => {
    const service = { updateChannelsFollow: jest.fn().mockResolvedValue('SUCCESS') };
    const handler = new ChannelHandler(authConfig, serviceConfig as any);
    (handler as any).channelService = service;
    const base = {
      channelIds: ['1'],
      qrCodeUrl: 'https://example.test/qr.png',
      force: true,
      output: 'json' as const,
    };
    const cases = [
      ['entranceText', '--entrance-text', '入口文案'],
      ['tips', '--tips', '移动端-弹窗文案'],
      ['pcFollowTips', '--pc-follow-tips', 'PC-弹窗文案'],
    ] as const;

    for (const [field, flag, label] of cases) {
      for (const value of ['', '   ']) {
        await expect(handler.updateChannelsFollow({ ...base, [field]: value })).rejects.toThrow(
          `${flag} cannot be empty; leave ${flag} out to keep the current one (${label}不能为空，不改${label}时不要带 ${flag})`
        );
      }
    }

    expect(service.updateChannelsFollow).not.toHaveBeenCalled();
  });

  it('sends the follow texts that are given and leaves an omitted one out of the request', async () => {
    const service = { updateChannelsFollow: jest.fn().mockResolvedValue('SUCCESS') };
    const handler = new ChannelHandler(authConfig, serviceConfig as any);
    (handler as any).channelService = service;

    await handler.updateChannelsFollow({
      channelIds: ['1', '2'],
      qrCodeUrl: 'https://example.test/qr.png',
      entranceText: '关注有礼',
      tips: '点一下关注公众号',
      pcFollowTips: '扫码点关注',
      force: true,
      output: 'json',
    });

    expect(service.updateChannelsFollow).toHaveBeenCalledTimes(1);
    expect(service.updateChannelsFollow).toHaveBeenCalledWith({
      channelIds: ['1', '2'],
      qrCodeUrl: 'https://example.test/qr.png',
      entranceText: '关注有礼',
      tips: '点一下关注公众号',
      pcFollowTips: '扫码点关注',
    });
  });

  it('refuses a viewer limit outside 0 to 100,000 before calling setMaxViewer', async () => {
    const service = { setMaxViewer: jest.fn().mockResolvedValue(true) };
    const handler = new ChannelHandler(authConfig, serviceConfig as any);
    (handler as any).channelService = service;
    const base = { channelId: '1', userId: 'user', force: true, output: 'json' as const };

    for (const maxViewer of [200000, 100001, -5, 1.5, Number.NaN]) {
      await expect(handler.setMaxViewer({ ...base, maxViewer })).rejects.toThrow(
        'maxViewer must be a whole number between 0 (no limit) and 100,000'
      );
    }

    expect(service.setMaxViewer).not.toHaveBeenCalled();
  });

  it('refuses a password outside the 6-16 alphanumeric rule before calling updateChannelPassword', async () => {
    const service = { updateChannelPassword: jest.fn().mockResolvedValue(true) };
    const handler = new ChannelHandler(authConfig, serviceConfig as any);
    (handler as any).channelService = service;
    const base = { userId: 'user', channelId: '1', force: true, output: 'json' as const };

    // The endpoint answers true for each of these and stores them; nothing but this check refuses them
    for (const passwd of ['a1', 'Ab1', 'Ab123', 'Abcdefgh123456789']) {
      await expect(handler.updateChannelPassword({ ...base, passwd })).rejects.toThrow('Password must be 6-16 characters long');
    }
    for (const passwd of ['abc@123!', 'abc&123', 'ab<12>', 'ab 12c']) {
      await expect(handler.updateChannelPassword({ ...base, passwd })).rejects.toThrow('Password must contain only alphanumeric characters');
    }
    await expect(handler.updateChannelPassword({ ...base, passwd: '' })).rejects.toThrow('Missing required option(s): passwd');

    expect(service.updateChannelPassword).not.toHaveBeenCalled();
  });

  it('does not put a refused password into the error', async () => {
    const service = { updateChannelPassword: jest.fn().mockResolvedValue(true) };
    const handler = new ChannelHandler(authConfig, serviceConfig as any);
    (handler as any).channelService = service;
    const base = { userId: 'user', channelId: '1', force: true, output: 'json' as const };

    let thrown: any;
    try {
      await handler.updateChannelPassword({ ...base, passwd: 'ab 12c' });
    } catch (error) {
      thrown = error;
    }

    expect(thrown.value).toBe(6);
    expect(JSON.stringify(thrown)).not.toContain('ab 12c');
  });

  it('sends the passwords at both ends of the rule, for one channel and for all channels', async () => {
    const service = { updateChannelPassword: jest.fn().mockResolvedValue(true) };
    const handler = new ChannelHandler(authConfig, serviceConfig as any);
    (handler as any).channelService = service;
    const base = { userId: 'user', channelId: '1', force: true, output: 'json' as const };

    await handler.updateChannelPassword({ ...base, passwd: 'Ab1234' });
    await handler.updateChannelPassword({ ...base, passwd: 'Abcdefgh12345678' });
    await handler.updateChannelPassword({ userId: 'user', passwd: 'Ab1234', force: true, output: 'json' });

    expect(service.updateChannelPassword).toHaveBeenNthCalledWith(1, 'user', 'Ab1234', '1');
    expect(service.updateChannelPassword).toHaveBeenNthCalledWith(2, 'user', 'Abcdefgh12345678', '1');
    expect(service.updateChannelPassword).toHaveBeenNthCalledWith(3, 'user', 'Ab1234', undefined);
  });

  it('asks before it writes when force is not set, for one channel and for all channels', async () => {
    const service = { updateChannelPassword: jest.fn().mockResolvedValue(true) };
    const handler = new ChannelHandler(authConfig, serviceConfig as any);
    (handler as any).channelService = service;

    await expect(handler.updateChannelPassword({ userId: 'user', channelId: '1', passwd: 'Ab1234', output: 'json' })).rejects.toThrow('Use --force');
    await expect(handler.updateChannelPassword({ userId: 'user', passwd: 'Ab1234', output: 'json' })).rejects.toThrow('Use --force');

    expect(service.updateChannelPassword).not.toHaveBeenCalled();
  });

  it('sends the viewer limits at both ends of the range', async () => {
    const service = { setMaxViewer: jest.fn().mockResolvedValue(true) };
    const handler = new ChannelHandler(authConfig, serviceConfig as any);
    (handler as any).channelService = service;
    const base = { channelId: '1', userId: 'user', force: true, output: 'json' as const };

    await handler.setMaxViewer({ ...base, maxViewer: 0 });
    await handler.setMaxViewer({ ...base, maxViewer: 100000 });

    expect(service.setMaxViewer).toHaveBeenNthCalledWith(1, '1', 'user', 0);
    expect(service.setMaxViewer).toHaveBeenNthCalledWith(2, '1', 'user', 100000);
  });

  it('forwards stream state writes after force confirmation', async () => {
    const service = {
      addDiskVideos: jest.fn().mockResolvedValue(true),
      deleteDiskVideos: jest.fn().mockResolvedValue(true),
      endDiskPush: jest.fn().mockResolvedValue(true),
      banPush: jest.fn().mockResolvedValue(true),
      resume: jest.fn().mockResolvedValue(true),
      updateStreamType: jest.fn().mockResolvedValue(true),
    };
    const handler = new StreamHandler(authConfig, serviceConfig as any);
    (handler as any).streamService = service;

    await handler.addDiskVideos({ channelId: '1', vids: ['vid1'], origin: 'vod', force: true, output: 'json' });
    await handler.addDiskVideos({
      channelId: '1',
      vids: ['vid1', 'vid2'],
      origin: 'material',
      startTimes: [1900000000000, 1900003600000],
      playTypes: ['normal', 'loop'],
      endTimes: ['', 1900005400000],
      force: true,
      output: 'json',
    });
    await handler.deleteDiskVideos({ channelId: '1', vids: ['vid1'], force: true, output: 'json' });
    await handler.endDiskPush({ channelId: '1', diskVideoId: 'd1', force: true, output: 'json' });
    await handler.banPush({ channelId: '1', userId: 'user', forbidTime: 60, force: true, output: 'json' });
    await handler.resumePush({ channelId: '1', userId: 'user', force: true, output: 'json' });
    await handler.updateStreamType({ channelId: '1', streamType: 'pull', force: true, output: 'json' });

    expect(service.addDiskVideos).toHaveBeenNthCalledWith(1, { channelId: '1', vids: ['vid1'], origin: 'vod' });
    expect(service.addDiskVideos).toHaveBeenNthCalledWith(2, {
      channelId: '1',
      vids: ['vid1', 'vid2'],
      origin: 'material',
      startTimes: [1900000000000, 1900003600000],
      playTypes: ['normal', 'loop'],
      endTimes: ['', 1900005400000],
    });
    expect(service.deleteDiskVideos).toHaveBeenCalledWith({ channelId: '1', vids: ['vid1'] });
    expect(service.endDiskPush).toHaveBeenCalledWith({ channelId: '1', diskVideoId: 'd1' });
    expect(service.banPush).toHaveBeenCalledWith({ channelId: '1', userId: 'user', forbidTime: 60 });
    expect(service.resume).toHaveBeenCalledWith({ channelId: '1', userId: 'user' });
    expect(service.updateStreamType).toHaveBeenCalledWith({ channelId: '1', streamType: 'pull' });
  });

  it('forwards product, chat, and transmit historical writes after force confirmation', async () => {
    const productService = {
      updateChannelProductEnabled: jest.fn().mockResolvedValue(true),
      batchAddChannelProducts: jest.fn().mockResolvedValue(true),
      batchDeleteChannelProducts: jest.fn().mockResolvedValue(true),
      pushChannelProduct: jest.fn().mockResolvedValue(true),
      referenceProduct: jest.fn().mockResolvedValue(true),
    };
    const productHandler = new ProductHandler(authConfig, serviceConfig as any);
    (productHandler as any).productService = productService;

    await productHandler.updateChannelProductEnabled({ channelId: '1', enabled: 'Y', force: true, output: 'json' });
    await productHandler.batchAddChannelProducts({ channelId: '1', products: [{ productId: 1 }], force: true, output: 'json' });
    await productHandler.batchDeleteChannelProducts({ channelId: '1', productIds: [1], force: true, output: 'json' });
    await productHandler.pushChannelProduct({ channelId: '1', productId: 1, force: true, output: 'json' });
    await productHandler.referenceProduct({ channelId: '1', originId: 'p1', status: 1, force: true, output: 'json' });

    expect(productService.updateChannelProductEnabled).toHaveBeenCalledWith({ channelId: '1', enabled: 'Y' });
    expect(productService.batchAddChannelProducts).toHaveBeenCalledWith({ channelId: '1', products: [{ productId: 1 }] });
    expect(productService.batchDeleteChannelProducts).toHaveBeenCalledWith({ channelId: '1', productIds: [1] });
    expect(productService.pushChannelProduct).toHaveBeenCalledWith({ channelId: '1', productId: 1, force: true, output: 'json' });
    expect(productService.referenceProduct).toHaveBeenCalledWith({ channelId: '1', originId: 'p1', status: 1, force: true, output: 'json' });

    const chatService = {
      removeChatContents: jest.fn().mockResolvedValue(true),
    };
    const chatHandler = new ChatHandler(authConfig, serviceConfig as any);
    (chatHandler as any).chatService = chatService;

    await chatHandler.removeChatContents({ channelId: '1', ids: ['m1'], force: true, output: 'json' });
    expect(chatService.removeChatContents).toHaveBeenCalledWith({ channelId: '1', ids: ['m1'] });

    const transmitService = {
      associationReceiveChannels: jest.fn().mockResolvedValue(['2']),
    };
    const transmitHandler = new TransmitHandler(authConfig, serviceConfig as any);
    (transmitHandler as any).transmitService = transmitService;

    await transmitHandler.associationReceiveChannels({
      channelId: '1',
      receiveChannelIds: ['2'],
      type: 'add',
      force: true,
      output: 'json',
    });
    expect(transmitService.associationReceiveChannels).toHaveBeenCalledWith({
      channelId: '1',
      receiveChannelIds: ['2'],
      type: 'add',
    });
  });
});
