/**
 * @fileoverview Unit tests for ProductServiceSdk
 * @author Development Team
 * @since 8.2.0
 */

import { ProductServiceSdk } from './product.service.sdk';
import { AuthConfig } from '../types/auth';
import { PolyVValidationError, PolyVError } from '../utils/errors';

// Mock the SDK module
jest.mock('../sdk', () => ({
  createSdkClient: jest.fn()
}));

import { createSdkClient } from '../sdk';
const mockCreateSdkClient = createSdkClient as jest.MockedFunction<typeof createSdkClient>;

// Mock console methods
const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation();
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();

describe('ProductServiceSdk', () => {
  let service: ProductServiceSdk;
  let mockAuthConfig: AuthConfig;
  let mockServiceConfig: { baseUrl: string; timeout: number; debug: boolean };
  let mockClient: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockAuthConfig = {
      appId: 'test-app-id',
      appSecret: 'test-app-secret',
      userId: 'test-user-id'
    };

    mockServiceConfig = {
      baseUrl: 'https://api.polyv.net',
      timeout: 30000,
      debug: false
    };

    // Create mock client
    mockClient = {
      channel: {
        addChannelProduct: jest.fn(),
        updateChannelProduct: jest.fn(),
        updateChannelProductEnabled: jest.fn(),
        deleteChannelProduct: jest.fn(),
        listChannelProducts: jest.fn()
      },
      v4User: {
        listProducts: jest.fn()
      }
    };

    mockCreateSdkClient.mockReturnValue(mockClient);

    service = new ProductServiceSdk(mockAuthConfig, mockServiceConfig);
  });

  afterAll(() => {
    mockConsoleLog.mockRestore();
    mockConsoleError.mockRestore();
  });

  describe('listProducts', () => {
    describe('platform products (V4 User API)', () => {
      it('should list platform products with default parameters', async () => {
        const mockResponse = {
          contents: [
            { productId: 1, name: 'Product 1', productType: 'normal', status: 1, createdTime: 1000, updatedTime: 2000 }
          ],
          totalItems: 1
        };

        mockClient.v4User.listProducts.mockResolvedValue(mockResponse);

        const result = await service.listProducts({ platform: true });

        expect(mockClient.v4User.listProducts).toHaveBeenCalledWith({
          pageNumber: 1,
          pageSize: 20
        });
        expect(result.products).toHaveLength(1);
        expect(result.products[0].productId).toBe('1');
        expect(result.products[0].channelId).toBe(''); // Platform products don't have channelId
        expect(result.total).toBe(1);
        expect(result.page).toBe(1);
        expect(result.size).toBe(20);
      });

      it('should list platform products with custom pagination', async () => {
        const mockResponse = {
          contents: [],
          totalItems: 0
        };

        mockClient.v4User.listProducts.mockResolvedValue(mockResponse);

        const result = await service.listProducts({ platform: true, page: 2, size: 50 });

        expect(mockClient.v4User.listProducts).toHaveBeenCalledWith({
          pageNumber: 2,
          pageSize: 50
        });
        expect(result).toEqual({ products: [], total: 0, page: 2, size: 50 });
      });
    });

    describe('channel products (V3 Channel API)', () => {
      it('should list channel products by channelId', async () => {
        const mockResponse = {
          contents: [
            { productId: 1, channelId: '123', name: 'Product 1', productType: 'normal', status: 1, createdTime: 1000, lastModified: 2000 }
          ],
          totalItems: 1,
          pageNumber: 1,
          pageSize: 20
        };

        mockClient.channel.listChannelProducts.mockResolvedValue(mockResponse);

        const result = await service.listProducts({ channelId: '123' });

        expect(result.products).toHaveLength(1);
        expect(result.products[0].channelId).toBe('123');
        expect(result.total).toBe(1);
        expect(mockClient.channel.listChannelProducts).toHaveBeenCalledWith({
          channelId: '123',
          pageNumber: 1,
          pageSize: 20
        });
      });

      it('should list channel products with custom pagination', async () => {
        const mockResponse = {
          contents: [
            { productId: 1, channelId: '123', name: 'Product 1', productType: 'normal', status: 1, createdTime: 1000, lastModified: 2000 }
          ],
          totalItems: 51
        };

        mockClient.channel.listChannelProducts.mockResolvedValue(mockResponse);

        const result = await service.listProducts({ channelId: '123', page: 2, size: 50 });

        expect(mockClient.channel.listChannelProducts).toHaveBeenCalledWith({
          channelId: '123',
          pageNumber: 2,
          pageSize: 50
        });
        expect(result).toMatchObject({ total: 51, page: 2, size: 50 });
      });

      it('should send the shelf status filter to the list API', async () => {
        mockClient.channel.listChannelProducts.mockResolvedValue({ contents: [], totalItems: 0 });

        await service.listProducts({ channelId: '123', status: 2 });

        expect(mockClient.channel.listChannelProducts).toHaveBeenCalledWith({
          channelId: '123',
          pageNumber: 1,
          pageSize: 20,
          status: 2
        });
      });

      it('should keep every field the list API returns', async () => {
        const stored = {
          productId: 1164017,
          channelId: '123',
          name: '金融上架',
          productType: 'finance',
          status: 1,
          cover: 'https://example.com/cover.png',
          link: 'https://example.com/finance-on',
          linkType: 10,
          btnShow: '立即了解',
          features: '["低风险"]',
          productDesc: '理财产品',
          yield: '5.5%',
          price: null,
          realPrice: 0,
          tags: [{ id: 4937, name: '热销' }],
          originId: null,
          params: '{"treatment":"7-8k"}',
          ext: '{"jumpWay":"NEW_WINDOW"}',
          rank: 3,
          createdTime: 1700000000000,
          lastModified: 1700000000001
        };
        mockClient.channel.listChannelProducts.mockResolvedValue({ contents: [stored], totalItems: 1 });

        const result = await service.listProducts({ channelId: '123' });

        expect(result.products).toEqual([{
          ...stored,
          productId: '1164017',
          productType: 'finance',
          createdAt: new Date(1700000000000),
          updatedAt: new Date(1700000000001)
        }]);
      });

      it('should keep a price of 0 and report the total when the API names it total', async () => {
        mockClient.channel.listChannelProducts.mockResolvedValue({
          contents: [{ productId: 7, channelId: '123', name: '免费课', productType: 'normal', status: 1, price: 0, realPrice: 0 }],
          total: 12
        });

        const result = await service.listProducts({ channelId: '123' });

        expect(result.products[0]).toMatchObject({ price: 0, realPrice: 0 });
        expect(result.total).toBe(12);
      });

      it('should report an empty page with its total', async () => {
        mockClient.channel.listChannelProducts.mockResolvedValue({ contents: [], totalItems: 4, pageNumber: 3, pageSize: 2 });

        const result = await service.listProducts({ channelId: '123', page: 3, size: 2 });

        expect(result).toEqual({ products: [], total: 4, page: 3, size: 2 });
      });
    });

    it('should return an empty page when neither platform nor channelId is specified', async () => {
      const result = await service.listProducts({});

      expect(result).toEqual({ products: [], page: 1, size: 20 });
      expect(mockClient.v4User.listProducts).not.toHaveBeenCalled();
      expect(mockClient.channel.listChannelProducts).not.toHaveBeenCalled();
    });

    it('should return an empty page when no products (platform)', async () => {
      mockClient.v4User.listProducts.mockResolvedValue({ contents: [] });

      const result = await service.listProducts({ platform: true });

      expect(result).toEqual({ products: [], total: undefined, page: 1, size: 20 });
    });

    it('should validate page parameter', async () => {
      await expect(service.listProducts({ page: 0 })).rejects.toThrow(PolyVValidationError);
    });

    it('should validate size parameter', async () => {
      await expect(service.listProducts({ size: 0 })).rejects.toThrow(PolyVValidationError);
      await expect(service.listProducts({ size: 101 })).rejects.toThrow(PolyVValidationError);
    });

    it('should validate channelId parameter', async () => {
      await expect(service.listProducts({ channelId: '' })).rejects.toThrow(PolyVValidationError);
    });

    it('should refuse a shelf status other than 1 or 2 before any request', async () => {
      await expect(service.listProducts({ channelId: '123', status: 3 as number })).rejects.toThrow(
        'status must be 1 (on-shelf) or 2 (off-shelf)'
      );
      expect(mockClient.channel.listChannelProducts).not.toHaveBeenCalled();
    });

    it('should refuse a shelf status on the platform list before any request', async () => {
      await expect(service.listProducts({ platform: true, status: 1 })).rejects.toThrow(
        'status cannot be combined with platform'
      );
      expect(mockClient.v4User.listProducts).not.toHaveBeenCalled();
    });
  });

  describe('addProduct', () => {
    const validOptions = {
      channelId: 'test-channel-id',
      name: 'Test Product',
      status: 1 as const,
      linkType: 10 as const,
      link: 'https://example.com/product',
      output: 'table' as const
    };

    it('should add a normal product successfully', async () => {
      const mockResponse = {
        productId: 123456,
        name: 'Test Product',
        channelId: 'test-channel-id',
        createdTime: Date.now()
      };

      mockClient.channel.addChannelProduct.mockResolvedValue(mockResponse);

      const result = await service.addProduct(validOptions);

      expect(result.productId).toBe(123456);
      expect(mockClient.channel.addChannelProduct).toHaveBeenCalled();
    });

    it('should store the jump way in the ext object, and send no ext without one', async () => {
      mockClient.channel.addChannelProduct.mockResolvedValue({ productId: 123456, name: 'Test Product', channelId: 'c', createdTime: 0 });

      await service.addProduct({ ...validOptions, jumpWay: 'POP_UP' });
      expect(mockClient.channel.addChannelProduct).toHaveBeenLastCalledWith(expect.objectContaining({ ext: '{"jumpWay":"POP_UP"}' }));

      await service.addProduct(validOptions);
      expect(mockClient.channel.addChannelProduct).toHaveBeenLastCalledWith(expect.not.objectContaining({ ext: expect.anything() }));
    });

    it('should add a finance product with yield field', async () => {
      const options = {
        ...validOptions,
        productType: 'finance' as const,
        yield: '5.5%'
      };

      const mockResponse = {
        productId: 123456,
        name: 'Test Product',
        channelId: 'test-channel-id',
        createdTime: Date.now()
      };

      mockClient.channel.addChannelProduct.mockResolvedValue(mockResponse);

      const result = await service.addProduct(options);

      expect(result.productId).toBe(123456);
      expect(mockClient.channel.addChannelProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          productType: 'finance',
          yield: '5.5%'
        })
      );
    });

    it('should add a position product with required fields', async () => {
      const options = {
        ...validOptions,
        productType: 'position' as const,
        productDesc: 'Job description',
        btnShow: 'Apply Now'
      };

      const mockResponse = {
        productId: 123456,
        name: 'Test Product',
        channelId: 'test-channel-id',
        createdTime: Date.now()
      };

      mockClient.channel.addChannelProduct.mockResolvedValue(mockResponse);

      const result = await service.addProduct(options);

      expect(result.productId).toBe(123456);
      expect(mockClient.channel.addChannelProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          productType: 'position',
          productDesc: 'Job description',
          btnShow: 'Apply Now'
        })
      );
    });

    it('should validate required channelId', async () => {
      const invalidOptions = { ...validOptions, channelId: '' };

      await expect(service.addProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });

    it('should validate required name', async () => {
      const invalidOptions = { ...validOptions, name: '' };

      await expect(service.addProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });

    it('should validate status value', async () => {
      const invalidOptions = { ...validOptions, status: 3 as any };

      await expect(service.addProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });

    it('should validate linkType value', async () => {
      const invalidOptions = { ...validOptions, linkType: 12 as any };

      await expect(service.addProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });

    it('should require link when linkType is 10', async () => {
      const invalidOptions = { ...validOptions, link: undefined };

      await expect(service.addProduct(invalidOptions as any)).rejects.toThrow(PolyVValidationError);
    });
  });

  describe('updateProduct', () => {
    const validOptions = {
      channelId: 'test-channel-id',
      productId: 123456,
      name: 'Updated Product',
      status: 1 as const,
      linkType: 10 as const,
      output: 'table' as const
    };

    it('should update product successfully', async () => {
      mockClient.channel.updateChannelProduct.mockResolvedValue(true);

      const result = await service.updateProduct(validOptions);

      expect(result).toBe(true);
      expect(mockClient.channel.updateChannelProduct).toHaveBeenCalled();
    });

    it('should store the jump way in the ext object, next to the keys an ext already has', async () => {
      mockClient.channel.updateChannelProduct.mockResolvedValue(true);
      const video = '{"videoList":[{"videoId":"v1","videoSource":"MATERIAL_LIBRARY"}]}';

      await service.updateProduct({ ...validOptions, jumpWay: 'CURRENT_WINDOW' });
      expect(mockClient.channel.updateChannelProduct).toHaveBeenLastCalledWith(expect.objectContaining({ ext: '{"jumpWay":"CURRENT_WINDOW"}' }));

      await service.updateProduct({ ...validOptions, jumpWay: 'NEW_WINDOW', ext: video });
      expect(mockClient.channel.updateChannelProduct).toHaveBeenLastCalledWith(expect.objectContaining({
        ext: '{"videoList":[{"videoId":"v1","videoSource":"MATERIAL_LIBRARY"}],"jumpWay":"NEW_WINDOW"}',
      }));

      await service.updateProduct({ ...validOptions, jumpWay: 'NEW_WINDOW', ext: 'not json' });
      expect(mockClient.channel.updateChannelProduct).toHaveBeenLastCalledWith(expect.objectContaining({ ext: '{"jumpWay":"NEW_WINDOW"}' }));

      // Without a jump way no ext is sent, so the API rebuilds ext from the cover
      await service.updateProduct(validOptions);
      expect(mockClient.channel.updateChannelProduct).toHaveBeenLastCalledWith(expect.not.objectContaining({ ext: expect.anything() }));
    });

    it('should validate required channelId', async () => {
      const invalidOptions = { ...validOptions, channelId: '' };

      await expect(service.updateProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });

    it('should validate required productId', async () => {
      const invalidOptions = { ...validOptions, productId: undefined as any };

      await expect(service.updateProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });

    it('should allow update without name (selective update)', async () => {
      // AC#2: name is now optional for selective field updates
      const optionsWithoutName = { ...validOptions };
      delete (optionsWithoutName as any).name;

      // Should not throw - name is optional for update
      mockClient.channel.updateChannelProduct.mockResolvedValue(true);
      await expect(service.updateProduct(optionsWithoutName as any)).resolves.toBe(true);
    });

    it('should validate status value', async () => {
      const invalidOptions = { ...validOptions, status: 3 as any };

      await expect(service.updateProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });

    it('should validate linkType value', async () => {
      const invalidOptions = { ...validOptions, linkType: 12 as any };

      await expect(service.updateProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });
  });

  describe('deleteProduct', () => {
    const validOptions = {
      channelId: 'test-channel-id',
      productId: 123456,
      output: 'table' as const
    };

    it('should delete product successfully', async () => {
      mockClient.channel.deleteChannelProduct.mockResolvedValue(true);

      const result = await service.deleteProduct(validOptions);

      expect(result).toBe(true);
      expect(mockClient.channel.deleteChannelProduct).toHaveBeenCalledWith({
        channelId: 'test-channel-id',
        productId: 123456
      });
    });

    it('should validate required channelId', async () => {
      const invalidOptions = { ...validOptions, channelId: '' };

      await expect(service.deleteProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });

    it('should validate required productId', async () => {
      const invalidOptions = { ...validOptions, productId: undefined as any };

      await expect(service.deleteProduct(invalidOptions)).rejects.toThrow(PolyVValidationError);
    });
  });

  describe('updateChannelProductEnabled', () => {
    it('should update channel product library enabled status', async () => {
      mockClient.channel.updateChannelProductEnabled.mockResolvedValue(true);

      const result = await service.updateChannelProductEnabled({
        channelId: 'test-channel-id',
        enabled: 'Y',
      });

      expect(result).toBe(true);
      expect(mockClient.channel.updateChannelProductEnabled).toHaveBeenCalledWith({
        channelId: 'test-channel-id',
        enabled: 'Y',
      });
    });
  });

  describe('error handling', () => {
    it('should handle API errors', async () => {
      mockClient.v4User.listProducts.mockRejectedValue(new Error('API Error'));

      await expect(service.listProducts({ platform: true })).rejects.toThrow();
    });

    it('should handle PolyVError instances', async () => {
      const polyvError = new PolyVError('Custom error', 'CUSTOM_ERROR', 500);
      mockClient.v4User.listProducts.mockRejectedValue(polyvError);

      await expect(service.listProducts({ platform: true })).rejects.toThrow(polyvError);
    });
  });
});
