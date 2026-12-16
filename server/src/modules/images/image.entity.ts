import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import type { ImageMime } from './image-type';

/**
 * Ảnh người dùng tải lên. Lưu ngay trong CSDL thay vì thư mục uploads/: gói miễn phí của Render xóa
 * sạch file trên ổ đĩa mỗi lần khởi động lại, còn CSDL thì giữ nguyên.
 */
@Entity('images')
export class Image {
  /** uuid ngẫu nhiên để không đoán được link ảnh khác. */
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int' })
  ownerId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'ownerId' })
  owner: User;

  @Column({ type: 'varchar', length: 32 })
  mime: ImageMime;

  @Column({ type: 'mediumblob' })
  data: Buffer;

  @CreateDateColumn()
  createdAt: Date;
}
