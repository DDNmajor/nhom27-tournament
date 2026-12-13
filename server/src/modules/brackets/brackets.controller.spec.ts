import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ManageTournamentGuard } from '../tournaments/tournament-access';
import type { BracketResponse } from './bracket.types';
import { BracketsController } from './brackets.controller';
import type { BracketsService } from './brackets.service';

const emptyBracket: BracketResponse = {
  tournamentId: 7,
  format: 'single_elimination' as BracketResponse['format'],
  tournamentStatus: 'ongoing' as BracketResponse['tournamentStatus'],
  rounds: 0,
  matches: [],
};

function setup() {
  const service = {
    getBracket: jest.fn().mockResolvedValue(emptyBracket),
    generate: jest.fn().mockResolvedValue(emptyBracket),
  };
  const controller = new BracketsController(service as unknown as BracketsService);
  return { service, controller };
}

describe('BracketsController', () => {
  it('GET /tournaments/:id/bracket trả nhánh của giải', async () => {
    const { service, controller } = setup();
    await expect(controller.get(7, undefined)).resolves.toBe(emptyBracket);
    expect(service.getBracket).toHaveBeenCalledWith(7, undefined);
  });

  it('POST /tournaments/:id/bracket gọi sinh nhánh cho đúng giải', async () => {
    const { service, controller } = setup();
    await expect(controller.generate(7)).resolves.toBe(emptyBracket);
    expect(service.generate).toHaveBeenCalledWith(7);
  });

  it('POST /tournaments/:id/bracket chỉ ban tổ chức của giải gọi được', () => {
    const guards: unknown[] = Reflect.getMetadata(
      GUARDS_METADATA,
      BracketsController.prototype.generate,
    );
    expect(guards).toContain(ManageTournamentGuard);
  });
});
