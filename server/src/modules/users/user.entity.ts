import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Không có vai trò "ban tổ chức" riêng: ai tạo giải thì là ban tổ chức của giải đó
 * (`tournaments.organizer`). Admin có mọi quyền trên mọi giải.
 */
export enum UserRole {
  Player = 'player',
  Admin = 'admin',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 191 })
  email: string;

  /** Không bao giờ trả về client: select: false. */
  @Column({ select: false })
  passwordHash: string;

  @Column({ length: 64 })
  displayName: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.Player })
  role: UserRole;

  /** Nhân vật / main của người chơi, hiển thị trên hồ sơ. */
  @Column({ type: 'varchar', length: 64, nullable: true })
  mainCharacter: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
