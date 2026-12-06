import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Tournament } from '../tournaments/tournament.entity';
import { User } from '../users/user.entity';

export enum EntryStatus {
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected',
}

/** Một lượt đăng ký của người chơi vào một giải. */
@Entity('entries')
@Unique(['tournament', 'user'])
export class Entry {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  tournamentId: number;

  @ManyToOne(() => Tournament, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'tournamentId' })
  tournament: Tournament;

  @Column({ type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'enum', enum: EntryStatus, default: EntryStatus.Pending })
  status: EntryStatus;

  /** null = chưa check-in. Ai chưa check-in khi giải bắt đầu sẽ bị loại khỏi nhánh. */
  @Column({ type: 'datetime', nullable: true })
  checkedInAt: Date | null;

  /** Hạt giống: 1 là mạnh nhất. null = xếp ngẫu nhiên. */
  @Column({ type: 'int', nullable: true })
  seed: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
