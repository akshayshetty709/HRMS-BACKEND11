import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { InterviewSchedule } from "./interview _schedule.entity";

@Entity('interview_feedback')
export class IntterviewFeedback {

    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    tenant_id: string;

    @Column()
    rating: number;

    @Column({ type: 'text' })
    comments: string;

    @Column({ type: 'varchar' })
    recommendation: string;

    @Column({ type: 'timestamp' })
    submitted_at: Date;

    @ManyToOne(() => InterviewSchedule, (interview) => interview.feedbacks)
    @JoinColumn({ name: 'interview_id' })
    interview: InterviewSchedule;
}