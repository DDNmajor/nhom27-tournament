import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

export enum TournamentFormat {
  SingleElimination = 'single_elimination',
  DoubleElimination = 'double_elimination',
  RoundRobin = 'round_robin',
}

export enum TournamentStatus {
  Draft = 'draft',
  Registration = 'registration',
  CheckIn = 'check_in',
  Ongoing = 'ongoing',
  Finished = 'finished',
}

@Entity('tournaments')
export class Tournament {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 120 })
  name: string;

  @Column({ length: 64 })
  game: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'text', nullable: true })
  rules: string | null;

  @Column({ type: 'enum', enum: TournamentFormat, default: TournamentFormat.SingleElimination })
  format: TournamentFormat;

  @Column({ type: 'enum', enum: TournamentStatus, default: TournamentStatus.Draft })
  status: TournamentStatus;

  @Column({ default: 16 })
  maxParticipants: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  coverUrl: string | null;

  @Column({ type: 'datetime', nullable: true })
  registrationEndsAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  checkInStartsAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  startsAt: Date | null;

  /** TODO(Huy/Dũng): bắt buộc khi đã có đăng nhập; tạm cho null để test API. */
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  organizer: User | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
