import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Entry } from '../entries/entry.entity';
import { Match, MatchStatus } from '../matches/match.entity';
import { Tournament } from '../tournaments/tournament.entity';
import type { BracketMatch, BracketPlayer, BracketResponse } from './bracket.types';

function toPlayer(entry: Entry | null): BracketPlayer | null {
  if (!entry) return null;
  return {
    entryId: entry.id,
    userId: entry.userId,
    displayName: entry.user.displayName,
    seed: entry.seed,
  };
}

/** Chuyển một Match (đã nạp player1.user, player2.user) sang dạng trả về client. */
export function toBracketMatch(match: Match): BracketMatch {
  const onlyOnePlayer = (match.player1Id === null) !== (match.player2Id === null);
  return {
    id: match.id,
    round: match.round,
    position: match.position,
    groupNo: match.groupNo,
    bestOf: match.bestOf,
    status: match.status,
    player1: toPlayer(match.player1),
    player2: toPlayer(match.player2),
    score1: match.score1,
    score2: match.score2,
    winnerEntryId: match.winnerId,
    nextMatchId: match.nextMatchId,
    nextMatchSlot: match.nextMatchSlot,
    isBye: match.round === 1 && onlyOnePlayer && match.status === MatchStatus.Completed,
  };
}

// Owner: Dũng (sinh nhánh) + Hòa (đọc nhánh để vẽ).
// Phần đọc nhánh đã xong để Hòa và Khánh dùng ngay với dữ liệu mẫu (npm run db:seed).
// TODO(Dũng): generate(tournamentId): lấy người vào nhánh bằng
// EntriesService.findEligibleForBracket (import EntriesModule; đã duyệt + đã check-in, sắp theo
// hạt giống), gọi generateSingleElimination (bracket.generator.ts), lưu thành Match, gán bestOf
// từng trận, rồi phát RealtimeEvent.BracketUpdated (docs/realtime.md).
@Injectable()
export class BracketsService {
  constructor(
    @InjectRepository(Match) private readonly matches: Repository<Match>,
    @InjectRepository(Tournament) private readonly tournaments: Repository<Tournament>,
  ) {}

  async getBracket(tournamentId: number): Promise<BracketResponse> {
    const tournament = await this.tournaments.findOneBy({ id: tournamentId });
    if (!tournament) throw new NotFoundException(`Không tìm thấy giải #${tournamentId}`);

    const matches = await this.matches.find({
      where: { tournamentId },
      relations: { player1: { user: true }, player2: { user: true } },
      order: { round: 'ASC', position: 'ASC' },
    });

    return {
      tournamentId,
      format: tournament.format,
      tournamentStatus: tournament.status,
      rounds: matches.reduce((max, m) => Math.max(max, m.round), 0),
      matches: matches.map(toBracketMatch),
    };
  }
}
