import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Entry } from '../entries/entry.entity';
import type { BestOf } from '../tournaments/best-of';
import { Tournament } from '../tournaments/tournament.entity';

export enum MatchStatus {
  /** Chưa đủ 2 người (đang chờ trận trước). */
  Pending = 'pending',
  /** Đủ 2 người, đang chờ báo tỉ số. */
  Ready = 'ready',
  /** Một bên đã báo, chờ bên kia xác nhận. */
  AwaitingConfirmation = 'awaiting_confirmation',
  /** Hai bên báo khác nhau, chờ ban tổ chức phân xử. */
  Disputed = 'disputed',
  Completed = 'completed',
}

@Entity('matches')
export class Match {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  tournamentId: number;

  @ManyToOne(() => Tournament, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'tournamentId' })
  tournament: Tournament;

  /** Vòng: 1 = vòng đầu. Với double elimination, vòng nhánh thua có thể dùng số âm. */
  @Column()
  round: number;

  /** Vị trí trong vòng, tính từ 0 (từ trên xuống khi vẽ nhánh). */
  @Column()
  position: number;

  /** Số bảng khi đấu vòng bảng; null với nhánh loại trực tiếp. */
  @Column({ type: 'int', nullable: true })
  groupNo: number | null;

  /** Người chơi ô 1 (trỏ tới lượt đăng ký, không phải users). null = chưa có / bye. */
  @Column({ type: 'int', nullable: true })
  player1Id: number | null;

  @ManyToOne(() => Entry, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'player1Id' })
  player1: Entry | null;

  @Column({ type: 'int', nullable: true })
  player2Id: number | null;

  @ManyToOne(() => Entry, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'player2Id' })
  player2: Entry | null;

  /** Số ván của trận này. Ghi lúc sinh nhánh từ `tournaments.bestOf` / `bestOfOverrides`. */
  @Column({ type: 'tinyint', default: 1 })
  bestOf: BestOf;

  @Column({ type: 'int', nullable: true })
  score1: number | null;

  @Column({ type: 'int', nullable: true })
  score2: number | null;

  @Column({ type: 'int', nullable: true })
  winnerId: number | null;

  @ManyToOne(() => Entry, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'winnerId' })
  winner: Entry | null;

  @Column({ type: 'enum', enum: MatchStatus, default: MatchStatus.Pending })
  status: MatchStatus;

  /** Trận mà người thắng sẽ đi tiếp, và vào ô 1 hay ô 2 của trận đó (nextMatchSlot). */
  @Column({ type: 'int', nullable: true })
  nextMatchId: number | null;

  @ManyToOne(() => Match, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'nextMatchId' })
  nextMatch: Match | null;

  @Column({ type: 'tinyint', nullable: true })
  nextMatchSlot: 1 | 2 | null;

  @UpdateDateColumn()
  updatedAt: Date;
}
