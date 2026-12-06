import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { Match } from './match.entity';

/** Tỉ số do một người chơi báo. Hai báo cáo khớp nhau thì trận được ghi kết quả. */
@Entity('match_reports')
export class MatchReport {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  matchId: number;

  @ManyToOne(() => Match, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'matchId' })
  match: Match;

  @Column({ type: 'int' })
  reporterId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'reporterId' })
  reporter: User;

  @Column()
  score1: number;

  @Column()
  score2: number;

  @CreateDateColumn()
  createdAt: Date;
}
