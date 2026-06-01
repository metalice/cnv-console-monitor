import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('feedback_reads')
@Unique('uq_feedback_read', ['feedback_id', 'user_email'])
export class FeedbackReadEntity {
  @Column({ type: 'int' })
  @Index('idx_feedback_reads_feedback_id')
  feedback_id!: number;

  @PrimaryGeneratedColumn()
  id!: number;

  @CreateDateColumn()
  read_at!: Date;

  @Column({ type: 'varchar' })
  @Index('idx_feedback_reads_user_email')
  user_email!: string;
}
