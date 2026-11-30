import { Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { PlatformRole } from "./role.entity";
import { User } from "../users/user.entity"

@Entity('user_roles')
export class PlatformUserRole {
    @PrimaryGeneratedColumn('uuid')
    id!: string

    @ManyToOne(() => User, {nullable: true})
    @JoinColumn({ name: "user_id" })
    user?: User;

    @ManyToOne(() => PlatformRole)
    @JoinColumn({ name: "role_id" })
    role!: PlatformRole
}