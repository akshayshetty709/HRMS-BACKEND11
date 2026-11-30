import { MigrationInterface, QueryRunner } from 'typeorm';

export class ShiftServiceInit1700000000000 implements MigrationInterface {
    name = 'ShiftServiceInit1700000000000'

    public async up(queryRunner: QueryRunner): Promise<void> {

        await queryRunner.query(`
            CREATE EXTENSION IF NOT EXISTS btree_gist;
            CREATE EXTENSION IF NOT EXISTS pgcrypto;
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS shifts (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                name VARCHAR(100) NOT NULL UNIQUE,
                start_time TIME NOT NULL,
                end_time TIME NOT NULL,
                grace_minutes INT DEFAULT 0,
                is_night_shift BOOLEAN DEFAULT false,
                timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
                is_active BOOLEAN DEFAULT true,
                is_deleted BOOLEAN DEFAULT false,
                created_at TIMESTAMPTZ DEFAULT now(),
                updated_at TIMESTAMPTZ DEFAULT now()
            );
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS employee_shifts (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                employee_id UUID NOT NULL,
                shift_id UUID NOT NULL,
                shift_range TSTZRANGE NOT NULL,
                is_active BOOLEAN DEFAULT true,
                created_at TIMESTAMPTZ DEFAULT now(),
                updated_at TIMESTAMPTZ DEFAULT now(),
                CONSTRAINT fk_shift FOREIGN KEY (shift_id) REFERENCES shifts(id) ON DELETE CASCADE
            );
        `);

        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_employee_shifts_employee ON employee_shifts(employee_id);
            CREATE INDEX IF NOT EXISTS idx_employee_shifts_active ON employee_shifts(employee_id) WHERE is_active = true;
            CREATE INDEX IF NOT EXISTS idx_employee_shifts_range ON employee_shifts USING GIST (shift_range);
        `);

        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS shift_weekly_offs (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                shift_id UUID NOT NULL,
                day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
                is_full_day BOOLEAN DEFAULT true,
                CONSTRAINT fk_weeklyoff_shift FOREIGN KEY (shift_id) REFERENCES shifts (id) ON DELETE CASCADE
            );
        `);

        await queryRunner.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS uq_shift_weekly_off ON shift_weekly_offs (shift_id, day_of_week);
        `);

        // 4. shift_requests table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS shift_requests (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                employee_id VARCHAR(255) NOT NULL,
                requested_shift_id UUID NOT NULL,
                previous_shift_id UUID,
                date DATE NOT NULL,
                till DATE NOT NULL,
                description TEXT,
                permanent BOOLEAN DEFAULT false,
                status VARCHAR(50) DEFAULT 'Requested',
                created_at TIMESTAMPTZ DEFAULT now(),
                updated_at TIMESTAMPTZ DEFAULT now(),
                CONSTRAINT fk_shift_request_requested_shift FOREIGN KEY (requested_shift_id) REFERENCES shifts(id) ON DELETE CASCADE,
                CONSTRAINT fk_shift_request_previous_shift FOREIGN KEY (previous_shift_id) REFERENCES shifts(id) ON DELETE SET NULL
            );
        `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_shift_requests_employee ON shift_requests(employee_id);`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_shift_requests_status ON shift_requests(status);`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_shift_requests_date ON shift_requests(date);`);

        // 5. work_type_requests table
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS work_type_requests (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                employee_id VARCHAR(255) NOT NULL,
                requested_work_type VARCHAR(100) NOT NULL,
                previous_work_type VARCHAR(100) DEFAULT 'None',
                date DATE NOT NULL,
                till DATE NOT NULL,
                description TEXT,
                permanent BOOLEAN DEFAULT false,
                status VARCHAR(50) DEFAULT 'Requested',
                created_at TIMESTAMPTZ DEFAULT now(),
                updated_at TIMESTAMPTZ DEFAULT now()
            );
        `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_work_type_requests_employee ON work_type_requests(employee_id);`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_work_type_requests_status ON work_type_requests(status);`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS work_type_requests`);
        await queryRunner.query(`DROP TABLE IF EXISTS shift_requests`);
        await queryRunner.query(`DROP TABLE IF EXISTS shift_weekly_offs`);
        await queryRunner.query(`DROP TABLE IF EXISTS employee_shifts`);
        await queryRunner.query(`DROP TABLE IF EXISTS shifts`);
    }
}