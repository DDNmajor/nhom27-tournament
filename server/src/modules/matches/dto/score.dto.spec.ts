import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ScoreDto } from './score.dto';

async function validateScore(raw: Record<string, unknown>) {
  return validate(plainToInstance(ScoreDto, raw));
}

describe('ScoreDto', () => {
  it('chấp nhận hai số nguyên không âm', async () => {
    expect(await validateScore({ score1: 2, score2: 1 })).toHaveLength(0);
    expect(await validateScore({ score1: 0, score2: 0 })).toHaveLength(0);
  });

  it('từ chối số âm, số thập phân, chuỗi không phải số và thiếu trường', async () => {
    expect(await validateScore({ score1: -1, score2: 2 })).not.toHaveLength(0);
    expect(await validateScore({ score1: 1.5, score2: 2 })).not.toHaveLength(0);
    expect(await validateScore({ score1: 'abc', score2: 0 })).not.toHaveLength(0);
    expect(await validateScore({ score1: 2 })).not.toHaveLength(0);
  });
});
