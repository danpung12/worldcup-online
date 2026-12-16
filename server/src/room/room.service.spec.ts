import { Test, TestingModule } from '@nestjs/testing';
import { RoomService } from './room.service';

describe('RoomService', () => {
  let service: RoomService;
  let mockPrisma;
  let mockRedisService;

  beforeEach(async () => {
    mockPrisma = {
      worldcupMatch: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      worldcupVote: {
        count: jest.fn(),
      },
    };
    mockRedisService = {};

    service = new RoomService(mockPrisma, mockRedisService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
  it('A후보의 득표수가 많으면 A가 승자가 된다.', async () => {
    //GIven
    mockPrisma.worldcupVote.count.mockResolvedValueOnce(3);
    mockPrisma.worldcupVote.count.mockResolvedValueOnce(2);
    mockPrisma.worldcupMatch.findUnique.mockResolvedValue({
      id: 1,
      item_a_id: 10,
      item_b_id: 20,
    });
    mockPrisma.worldcupMatch.updateMany.mockResolvedValue({ count: 1 });

    //When
    const result = await service.decideMatchWinner(1);

    //then
    expect(result).toEqual({ status: 'winner', winnerId: 10 });
  });
});
