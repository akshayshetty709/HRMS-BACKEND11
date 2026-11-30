import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "../users/user.entity";

@Entity('refresh_tokens')

export class RefreshToken {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @ManyToOne(() => User, (user) => user.id, { onDelete: 'CASCADE' })
    user!: User;

    @Column()
    tokenHash!: string;

    @Column()
    scope!: 'PLATFORM' | 'TENANT'

    @Column({ type: 'timestamptz' })
    expiresAt!: Date;

    @Column({ default: false })
    revoked!: boolean
}