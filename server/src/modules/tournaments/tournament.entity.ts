import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import type { BestOf, BestOfOverrides } from './best-of';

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

  /** Bật: lượt đăng ký chờ ban tổ chức duyệt. Tắt: đăng ký là được duyệt luôn. */
  @Column({ default: false })
  requireApproval: boolean;

  /** Số ván mỗi trận cho cả giải: 1, 3, 5 hoặc 7. */
  @Column({ type: 'tinyint', default: 3 })
  bestOf: BestOf;

  /** Số ván riêng cho bán kết / các trận chung kết; null = không chỉnh riêng. Xem best-of.ts. */
  @Column({ type: 'json', nullable: true })
  bestOfOverrides: BestOfOverrides | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  coverUrl: string | null;

  @Column({ type: 'datetime', nullable: true })
  registrationEndsAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  checkInStartsAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  startsAt: Date | null;

  /**
   * Người tạo giải = ban tổ chức của giải. API tạo giải luôn gán; null chỉ còn ở giải tạo
   * trước khi có đăng nhập (khi đó chỉ quản trị sửa được). Kiểm tra quyền: tournament-access.ts.
   */
  @Column({ type: 'int', nullable: true })
  organizerId: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'organizerId' })
  organizer: User | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
