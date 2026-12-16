import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

export enum NotificationType {
  /** Lượt đăng ký được ban tổ chức duyệt. */
  EntryApproved = 'entry_approved',
  /** Giải mở check-in, người đã được duyệt cần vào bấm check-in. */
  CheckInOpened = 'check_in_opened',
  /** Trận đã đủ hai người, đến lượt đấu. */
  MatchReady = 'match_ready',
  /** Đối thủ đã báo tỉ số, mình cần xác nhận. */
  ScoreReported = 'score_reported',
  /** Hai bên báo lệch tỉ số, chờ ban tổ chức phân xử. */
  MatchDisputed = 'match_disputed',
}

/** Một thông báo gửi cho một người, hiện ở chuông trên thanh điều hướng. */
@Entity('notifications')
@Index(['userId', 'id'])
export class Notification {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'enum', enum: NotificationType })
  type: NotificationType;

  /** Câu tiếng Việt hiện cho người dùng, soạn sẵn lúc gửi. */
  @Column({ type: 'varchar', length: 255 })
  message: string;

  /** Đường dẫn trang cần mở khi bấm vào, ví dụ /matches/7. */
  @Column({ type: 'varchar', length: 255 })
  link: string;

  /** null = chưa đọc. */
  @Column({ type: 'datetime', nullable: true })
  readAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;
}
