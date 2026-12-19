import type { BracketsService } from './brackets.service';
import type { StandingsResponse } from './standings';
import { StandingsController } from './standings.controller';

const emptyStandings: StandingsResponse = {
  tournamentId: 7,
  tournamentStatus: 'finished' as StandingsResponse['tournamentStatus'],
  items: [],
};

function setup() {
  const service = {
    getStandings: jest.fn().mockResolvedValue(emptyStandings),
  };
  const controller = new StandingsController(service as unknown as BracketsService);
  return { service, controller };
}

describe('StandingsController', () => {
  it('GET /tournaments/:id/standings trả thứ hạng của giải', async () => {
    const { service, controller } = setup();
    await expect(controller.get(7, undefined)).resolves.toBe(emptyStandings);
    expect(service.getStandings).toHaveBeenCalledWith(7, undefined);
  });
});
