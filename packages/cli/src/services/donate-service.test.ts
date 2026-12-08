/**
 * @fileoverview Unit tests for DonateServiceSdk
 * @author Development Team
 * @since 11.6.0
 */

import { DonateServiceSdk } from './donate-service';
import { PolyVClient } from 'polyv-live-api-sdk';
import { AuthConfig } from '../types/auth';
import { DonateServiceConfig } from '../types/donate';
import { PolyVError } from '../utils/errors';

// Mock PolyVClient
jest.mock('polyv-live-api-sdk');
const MockedPolyVClient = PolyVClient as jest.MockedClass<typeof PolyVClient>;

const IMG = 'https://liveimages.videocc.net/uploaded/images/2026/12/flower.png';

describe('DonateServiceSdk', () => {
  let donateService: DonateServiceSdk;
  let mockAuthConfig: AuthConfig;
  let mockServiceConfig: DonateServiceConfig;
  let mockPolyVClient: jest.Mocked<PolyVClient>;
  let mockV4ChannelService: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockAuthConfig = {
      appId: 'test-app-id',
      appSecret: 'test-app-secret',
      userId: 'test-user-id',
    };

    mockServiceConfig = {
      baseUrl: 'https://api.polyv.net',
      timeout: 30000,
      debug: false,
    };

    // Create mock services
    mockV4ChannelService = {
      getDonate: jest.fn(),
      updateDonateGift: jest.fn(),
      listRewardGifts: jest.fn(),
      listRewardLikes: jest.fn(),
    };

    // Create mock PolyVClient
    mockPolyVClient = {
      v4Channel: mockV4ChannelService,
    } as any;

    MockedPolyVClient.mockImplementation(() => mockPolyVClient);

    donateService = new DonateServiceSdk(mockAuthConfig, mockServiceConfig);
  });

  describe('constructor', () => {
    it('11.6-SVC-001: should create DonateServiceSdk with correct configuration', () => {
      expect(donateService).toBeDefined();
    });
  });

  describe('listRewardLikes', () => {
    it('should list like reward records with optional time range and pagination', async () => {
      const mockResponse = {
        code: 200,
        status: 'success',
        data: {
          pageNumber: 2,
          pageSize: 20,
          totalItems: 1,
          contents: [{ viewerId: 'viewer-1', likeCount: 10 }],
        },
      };
      mockV4ChannelService.listRewardLikes.mockResolvedValue(mockResponse);

      const result = await donateService.listRewardLikes({
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        pageNumber: 2,
        pageSize: 20,
      });

      expect(result).toBe(mockResponse);
      expect(mockV4ChannelService.listRewardLikes).toHaveBeenCalledWith({
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        pageNumber: 2,
        pageSize: 20,
      });
    });
  });

  // ============================================================
  // AC #1: getDonateConfig (V4 API)
  // ============================================================
  describe('getDonateConfig (AC #1)', () => {
    it('11.6-SVC-002: should get donate config', async () => {
      mockV4ChannelService.getDonate.mockResolvedValue({
        globalSettingEnabled: 'Y',
        donateCashEnabled: 'Y',
        donateGoodEnabled: 'Y',
        donateTips: 'Thanks for donating',
        cashMin: 0.01,
        cashes: [0.88, 6.66, 8.88, 18.88, 66.6, 88.8],
        donatePointEnabled: 'N',
        pointUnit: null,
        goods: [
          {
            goodName: 'Flower',
            goodImg: '//s1.videocc.net/default-img/donate/flower.png',
            goodPrice: 0.0,
            goodEnabled: 'Y',
          },
        ],
      });

      const result = await donateService.getDonateConfig({
        channelId: '3151318',
      });

      expect(mockV4ChannelService.getDonate).toHaveBeenCalledWith({
        channelId: '3151318',
      });
      expect(result.donateCashEnabled).toBe('Y');
      expect(result.donateGoodEnabled).toBe('Y');
      expect(result.cashes).toHaveLength(6);
    });

    it('11.6-SVC-003: should handle API errors', async () => {
      mockV4ChannelService.getDonate.mockRejectedValue(
        new Error('API Error: Authentication failed')
      );

      await expect(
        donateService.getDonateConfig({
          channelId: '3151318',
        })
      ).rejects.toThrow();
    });
  });

  // ============================================================
  // AC #2: updateDonateConfig (V4 API)
  // ============================================================
  describe('updateDonateConfig (AC #2)', () => {
    it('11.6-SVC-004: should update donate config with donateEnabled', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donateEnabled: 'Y',
      });

      expect(mockV4ChannelService.updateDonateGift).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          donateGiftEnabled: 'Y',
        })
      );
    });

    it('11.6-SVC-005: should update donate config with gift enabled', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'N',
      });

      expect(mockV4ChannelService.updateDonateGift).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          donateGiftEnabled: 'N',
        })
      );
    });

    it('11.6-SVC-006: should update donate config with donateAmounts', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donateAmounts: [0.88, 6.66, 8.88, 18.88, 66.6, 88.8],
      });

      expect(mockV4ChannelService.updateDonateGift).toHaveBeenCalledWith(
        expect.objectContaining({
          giftDonate: expect.objectContaining({
            payWay: 'CASH',
            cashPays: expect.arrayContaining([
              expect.objectContaining({ price: 0.88 }),
              expect.objectContaining({ price: 88.8 }),
            ]),
          }),
        })
      );
    });

    it('11.6-SVC-007: should update donate config with all parameters', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donateEnabled: 'Y',
        donateAmounts: [1, 5, 10],
      });

      expect(mockV4ChannelService.updateDonateGift).toHaveBeenCalledWith(
        expect.objectContaining({
          channelId: '3151318',
          donateGiftEnabled: 'Y',
          giftDonate: expect.objectContaining({
            payWay: 'CASH',
            cashPays: expect.arrayContaining([
              expect.objectContaining({ price: 1 }),
              expect.objectContaining({ price: 10 }),
            ]),
          }),
        })
      );
    });

    it('11.6-SVC-008: should handle API errors', async () => {
      mockV4ChannelService.updateDonateGift.mockRejectedValue(
        new Error('API Error: Permission denied')
      );

      await expect(
        donateService.updateDonateConfig({
          channelId: '3151318',
          donateGiftEnabled: 'Y',
          donateEnabled: 'Y',
        })
      ).rejects.toThrow();
    });

    it('sends the gift settings a call gives as a whole and reads nothing first', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donatePayWay: 'POINT',
        donatePointUnit: '积分',
        donatePointAmounts: [100, 500],
      });

      expect(mockV4ChannelService.getDonate).not.toHaveBeenCalled();
      expect(mockV4ChannelService.updateDonateGift).toHaveBeenCalledWith({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        giftDonate: {
          payWay: 'POINT',
          pointUnit: '积分',
          cashPays: [],
          pointPays: [
            { name: '100', enabled: 'Y', imgType: 'STATIC', img: '//s1.videocc.net/default-img/donate/666.png', price: 100 },
            { name: '500', enabled: 'Y', imgType: 'STATIC', img: '//s1.videocc.net/default-img/donate/666.png', price: 500 },
          ],
        },
      });
    });

    it('empties the point gifts and the point unit a call does not give', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donatePayWay: 'CASH',
        donateAmounts: [1.66, 8.88],
        donateEnabled: 'N',
      });

      expect(mockV4ChannelService.getDonate).not.toHaveBeenCalled();
      const call = mockV4ChannelService.updateDonateGift.mock.calls[0][0];
      expect(call.giftDonate).toEqual({
        payWay: 'CASH',
        cashPays: [
          { name: '1.66', enabled: 'N', imgType: 'STATIC', img: '//s1.videocc.net/default-img/donate/666.png', price: 1.66 },
          { name: '8.88', enabled: 'N', imgType: 'STATIC', img: '//s1.videocc.net/default-img/donate/666.png', price: 8.88 },
        ],
        pointPays: [],
      });
      expect('pointUnit' in call.giftDonate).toBe(false);
    });

    it('refuses a pay way without a gift of that kind before the request', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await expect(
        donateService.updateDonateConfig({ channelId: '3151318', donateGiftEnabled: 'Y', donatePayWay: 'POINT' })
      ).rejects.toThrow('--pay-way POINT needs at least one point gift');
      // Point gifts alone leave the pay way at CASH, which then has no cash gift.
      await expect(
        donateService.updateDonateConfig({ channelId: '3151318', donateGiftEnabled: 'Y', donatePointAmounts: [100] })
      ).rejects.toThrow('--pay-way CASH needs at least one cash gift');

      expect(mockV4ChannelService.updateDonateGift).not.toHaveBeenCalled();
    });

    it('moves the switch without sending or reading gift settings when no gift option is given', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await donateService.updateDonateConfig({ channelId: '3151318', donateGiftEnabled: 'N' });

      expect(mockV4ChannelService.getDonate).not.toHaveBeenCalled();
      expect(mockV4ChannelService.updateDonateGift).toHaveBeenCalledWith({
        channelId: '3151318',
        donateGiftEnabled: 'N',
      });
    });

    it('refuses a call without the switch before the request', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await expect(
        donateService.updateDonateConfig({ channelId: '3151318', donateAmounts: [1] })
      ).rejects.toThrow('donateGiftEnabled is required: Y turns gift donate on, N keeps it off');

      expect(mockV4ChannelService.updateDonateGift).not.toHaveBeenCalled();
    });

    it('sends the gift lists as the console form does, with the defaults of that form, and reads nothing first', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donateGifts: [
          { name: ' 鲜花 ', price: 1.99, img: IMG },
          { name: '火箭', price: '66', img: IMG, enabled: 'n' },
        ],
        donatePointUnit: '积分',
        donatePointGifts: [{ name: '咖啡', price: 5, img: IMG, enabled: 'Y' }],
      });

      expect(mockV4ChannelService.getDonate).not.toHaveBeenCalled();
      expect(mockV4ChannelService.updateDonateGift).toHaveBeenCalledWith({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        giftDonate: {
          payWay: 'CASH',
          pointUnit: '积分',
          cashPays: [
            { name: '鲜花', img: IMG, price: 1.99, enabled: 'Y', dynamicFile: '', dynamicImg: '', imgType: 'STATIC' },
            { name: '火箭', img: IMG, price: 66, enabled: 'N', dynamicFile: '', dynamicImg: '', imgType: 'STATIC' },
          ],
          pointPays: [
            { name: '咖啡', img: IMG, price: 5, enabled: 'Y', dynamicFile: '', dynamicImg: '', imgType: 'STATIC' },
          ],
        },
      });
    });

    it('sends a dynamic gift with its thumbnail and file and without a static image', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);
      const dynamicFile = 'https://liveassets.videocc.net/uploaded/gift/car.svga';

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donateGifts: [{ name: '跑车', price: 29.99, imgType: 'dynamic', dynamicImg: IMG, dynamicFile }],
      });

      expect(mockV4ChannelService.updateDonateGift).toHaveBeenCalledWith({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        giftDonate: {
          payWay: 'CASH',
          cashPays: [
            { name: '跑车', img: '', price: 29.99, enabled: 'Y', dynamicFile, dynamicImg: IMG, imgType: 'DYNAMIC' },
          ],
          pointPays: [],
        },
      });
    });

    it('counts a gift list for the pay way rule, and an empty list clears the gifts of the other kind', async () => {
      mockV4ChannelService.updateDonateGift.mockResolvedValue(undefined);
      const gift = { name: '鲜花', price: 1.99, img: IMG };

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donatePayWay: 'POINT',
        donatePointGifts: [{ name: '咖啡', price: 5, img: IMG }],
      });
      expect(mockV4ChannelService.updateDonateGift).toHaveBeenLastCalledWith({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        giftDonate: { payWay: 'POINT', cashPays: [], pointPays: [{ name: '咖啡', img: IMG, price: 5, enabled: 'Y', dynamicFile: '', dynamicImg: '', imgType: 'STATIC' }] },
      });

      await donateService.updateDonateConfig({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        donateGifts: [gift],
        donatePointGifts: [],
      });
      expect(mockV4ChannelService.updateDonateGift).toHaveBeenLastCalledWith({
        channelId: '3151318',
        donateGiftEnabled: 'Y',
        giftDonate: { payWay: 'CASH', cashPays: [{ name: '鲜花', img: IMG, price: 1.99, enabled: 'Y', dynamicFile: '', dynamicImg: '', imgType: 'STATIC' }], pointPays: [] },
      });

      await expect(
        donateService.updateDonateConfig({ channelId: '3151318', donateGiftEnabled: 'Y', donateGifts: [] })
      ).rejects.toThrow('--pay-way CASH needs at least one cash gift: a call that gives a gift option replaces the whole gift settings, so pass --amounts or --gifts with the cash gifts to keep');
      await expect(
        donateService.updateDonateConfig({ channelId: '3151318', donateGiftEnabled: 'Y', donatePayWay: 'POINT', donatePointGifts: [] })
      ).rejects.toThrow('--pay-way POINT needs at least one point gift: a call that gives a gift option replaces the whole gift settings, so pass --point-amounts or --point-gifts with the point gifts to keep');

      expect(mockV4ChannelService.getDonate).not.toHaveBeenCalled();
      expect(mockV4ChannelService.updateDonateGift).toHaveBeenCalledTimes(2);
    });
  });

  // ============================================================
  // AC #3: listRewardGift (V4 API - needs new implementation)
  // ============================================================
  describe('listRewardGift (AC #3)', () => {
    it('11.6-SVC-009: should list reward gift records with required parameters', async () => {
      // This test will fail until listRewardGift is implemented
      const mockResponse = {
        code: 200,
        status: 'success',
        data: {
          pageNumber: 1,
          pageSize: 10,
          totalPages: 1,
          totalItems: 2,
          contents: [
            {
              userId: 'user123',
              nickName: 'Test User',
              timestamp: 1615772426000,
              name: 'Flower',
              type: '1',
              amount: 6.66,
              sessionId: 'session001',
            },
            {
              userId: 'user456',
              nickName: 'Another User',
              timestamp: 1615772526000,
              name: 'Cash',
              type: '2',
              amount: 8.88,
              sessionId: 'session001',
            },
          ],
        },
      };

      mockV4ChannelService.listRewardGifts.mockResolvedValue(mockResponse);

      const result = await donateService.listRewardGift({
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
      });

      expect(result.data.contents).toHaveLength(2);
      expect(result.data.totalItems).toBe(2);
      expect(mockV4ChannelService.listRewardGifts).toHaveBeenCalledWith({
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        pageNumber: 1,
        pageSize: 10,
      });
    });

    it('11.6-SVC-010: should list reward gift records with pagination', async () => {
      const mockResponse = {
        code: 200,
        status: 'success',
        data: {
          pageNumber: 2,
          pageSize: 20,
          totalPages: 5,
          totalItems: 100,
          contents: [],
        },
      };

      mockV4ChannelService.listRewardGifts.mockResolvedValue(mockResponse);

      const result = await donateService.listRewardGift({
        channelId: '3151318',
        start: 1615772426000,
        end: 1615858826000,
        pageNumber: 2,
        pageSize: 20,
      });

      expect(result.data.pageNumber).toBe(2);
      expect(result.data.pageSize).toBe(20);
    });

    it('11.6-SVC-011: should handle API errors', async () => {
      mockV4ChannelService.listRewardGifts.mockRejectedValue(new Error('API Error: Invalid time range'));

      await expect(
        donateService.listRewardGift({
          channelId: '3151318',
          start: 1615772426000,
          end: 1615858826000,
        })
      ).rejects.toThrow();
    });
  });

  // ============================================================
  // Error Handling
  // ============================================================
  describe('Error Handling', () => {
    it('11.6-SVC-012: should wrap SDK errors with PolyVError', async () => {
      mockV4ChannelService.getDonate.mockRejectedValue(
        new Error('Network error')
      );

      await expect(
        donateService.getDonateConfig({
          channelId: '3151318',
        })
      ).rejects.toThrow(PolyVError);
    });
  });
});
