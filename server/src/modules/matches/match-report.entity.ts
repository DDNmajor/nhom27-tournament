import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../users/user.entity';
import { Match } from './match.entity';

/** Tỉ số do một người chơi báo. Hai báo cáo khớp nhau thì trận được ghi kết quả. */
@Entity('match_reports')
export class MatchReport {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Match, { onDelete: 'CASCADE', nullable: false })
  match: Match;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  reporter: User;

  @Column()
  score1: number;

  @Column()
  score2: number;

  @CreateDateColumn()
  createdAt: Date;
}
