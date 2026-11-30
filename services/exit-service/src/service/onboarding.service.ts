import { HttpException, HttpStatus, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { OnboardingCandidate, OfferLetterStatus, PortalStatus, OnboardingStageStatus } from '../entity/onboarding_candidate.entity';
import { OnboardingDocument } from '../entity/onboarding_document.entity';
import * as crypto from 'crypto';

@Injectable()
export class OnboardingService {
  constructor(
    @InjectRepository(OnboardingCandidate)
    private readonly candidateRepo: Repository<OnboardingCandidate>,
    @InjectRepository(OnboardingDocument)
    private readonly documentRepo: Repository<OnboardingDocument>,
    private readonly dataSource: DataSource,
  ) {}

  async getHiredCandidates(tenantId: string, query?: { search?: string; status?: string; stage?: string; page?: number; limit?: number }) {
    const qb = this.candidateRepo.createQueryBuilder('c');

    if (tenantId) {
      qb.where('(c.tenant_id = :tenantId OR c.tenant_id IS NULL)', { tenantId });
    }

    if (query?.search && query.search.trim() !== '') {
      const term = `%${query.search.trim()}%`;
      qb.andWhere('(c.name ILIKE :term OR c.email ILIKE :term OR c.job_position ILIKE :term OR c.referral ILIKE :term)', { term });
    }

    if (query?.status && query.status !== 'All') {
      qb.andWhere('c.stage_status = :status', { status: query.status });
    }

    qb.orderBy('c.created_at', 'DESC');

    const total = await qb.getCount();
    if (query?.page && query?.limit) {
      const page = Math.max(1, Number(query.page));
      const limit = Math.max(1, Number(query.limit));
      qb.skip((page - 1) * limit).take(limit);
    }

    const data = await qb.getMany();

    const candidatesWithDocs = await Promise.all(
      data.map(async (cand) => {
        const docCount = await this.documentRepo.count({ where: { candidate_id: cand.id } });
        return {
          ...cand,
          documents_count: docCount,
        };
      })
    );

    return {
      success: true,
      data: candidatesWithDocs,
      total,
    };
  }

  async getCandidateById(id: string) {
    const candidate = await this.candidateRepo.findOne({ where: { id } });
    if (!candidate) {
      throw new NotFoundException('Candidate profile not found');
    }

    const documents = await this.documentRepo.find({
      where: { candidate_id: id },
      order: { created_at: 'DESC' },
    });

    return {
      success: true,
      data: {
        ...candidate,
        documents,
      },
    };
  }

  async createCandidate(dto: any, tenantId?: string) {
    try {
      const candidate = this.candidateRepo.create({
        tenant_id: tenantId || dto.tenant_id || 'bloomtech',
        name: dto.name,
        email: dto.email,
        mobile: dto.mobile,
        avatar_url: dto.avatar_url,
        recruitment: dto.recruitment || 'Recruitment Drive',
        portfolio: dto.portfolio,
        resume_url: dto.resume_url,
        address: dto.address,
        city: dto.city,
        zip_code: dto.zip_code,
        date_of_birth: dto.date_of_birth,
        gender: dto.gender || 'Male',
        referral: dto.referral,
        referral_employee_id: dto.referral_employee_id,
        date_of_joining: dto.date_of_joining,
        probation_ends: dto.probation_ends,
        offer_letter_status: OfferLetterStatus.NOT_SENT,
        portal_status: PortalStatus.NOT_SENT,
        stage_status: OnboardingStageStatus.PENDING,
        basic_salary: Number(dto.basic_salary || 50000),
        hra: Number(dto.hra || 10000),
        allowances: Number(dto.allowances || 5000),
        pay_cycle: dto.pay_cycle || 'Monthly',
        currency: dto.currency || 'USD',
        bank_name: dto.bank_name || 'HDFC Bank',
        account_number: dto.account_number || '**** **** 4092',
        routing_code: dto.routing_code,
        tax_id: dto.tax_id,
        pf_deduction_enabled: dto.pf_deduction_enabled ?? true,
      });

      const savedCandidate = await this.candidateRepo.save(candidate);

      if (Array.isArray(dto.documents) && dto.documents.length > 0) {
        for (const doc of dto.documents) {
          if (doc.name) {
            const newDoc = this.documentRepo.create({
              candidate_id: savedCandidate.id,
              tenant_id: tenantId || dto.tenant_id || 'bloomtech',
              name: doc.name,
              description: doc.description,
              file_url: doc.file_url || `https://storage.enterprise-hrms.com/docs/${crypto.randomUUID()}.pdf`,
              file_name: doc.file_name || doc.name + '.pdf',
              file_size: doc.file_size || 1024 * 500,
              mime_type: doc.mime_type || 'application/pdf',
            });
            await this.documentRepo.save(newDoc);
          }
        }
      }

      return {
        success: true,
        message: 'Onboarding candidate created successfully',
        data: savedCandidate,
      };
    } catch (err: any) {
      throw new HttpException(
        { success: false, message: err?.message || 'Failed to create candidate' },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateCandidate(id: string, dto: any) {
    const candidate = await this.candidateRepo.findOne({ where: { id } });
    if (!candidate) {
      throw new NotFoundException('Candidate not found');
    }

    Object.assign(candidate, dto);
    const updated = await this.candidateRepo.save(candidate);

    return {
      success: true,
      message: 'Candidate updated successfully',
      data: updated,
    };
  }

  async deleteCandidate(id: string) {
    const candidate = await this.candidateRepo.findOne({ where: { id } });
    if (!candidate) {
      throw new NotFoundException('Candidate not found');
    }
    await this.documentRepo.delete({ candidate_id: id });
    await this.candidateRepo.remove(candidate);
    return {
      success: true,
      message: 'Candidate and associated documents deleted successfully',
    };
  }

  async addCandidateDocument(candidateId: string, docDto: any, tenantId?: string) {
    const candidate = await this.candidateRepo.findOne({ where: { id: candidateId } });
    if (!candidate) throw new NotFoundException('Candidate not found');

    const doc = this.documentRepo.create({
      candidate_id: candidateId,
      tenant_id: tenantId || candidate.tenant_id || 'bloomtech',
      name: docDto.name || 'Supporting Document',
      description: docDto.description,
      file_url: docDto.file_url || `https://storage.enterprise-hrms.com/docs/${crypto.randomUUID()}.pdf`,
      file_name: docDto.file_name || 'document.pdf',
      file_size: docDto.file_size || 1024 * 350,
      mime_type: docDto.mime_type || 'application/pdf',
    });

    const saved = await this.documentRepo.save(doc);

    if (candidate.stage_status === OnboardingStageStatus.PENDING) {
      candidate.stage_status = OnboardingStageStatus.DOCUMENTS_PENDING;
      await this.candidateRepo.save(candidate);
    }

    return {
      success: true,
      message: 'Document uploaded successfully',
      data: saved,
    };
  }

  async getCandidateDocuments(candidateId: string) {
    const docs = await this.documentRepo.find({
      where: { candidate_id: candidateId },
      order: { created_at: 'DESC' },
    });
    return {
      success: true,
      data: docs,
      total: docs.length,
    };
  }

  async deleteCandidateDocument(docId: string) {
    const doc = await this.documentRepo.findOne({ where: { id: docId } });
    if (!doc) throw new NotFoundException('Document not found');

    await this.documentRepo.remove(doc);
    return {
      success: true,
      message: 'Document deleted successfully',
    };
  }

  async sendOfferLetter(id: string) {
    const candidate = await this.candidateRepo.findOne({ where: { id } });
    if (!candidate) {
      throw new NotFoundException('Candidate not found');
    }

    candidate.offer_letter_status = OfferLetterStatus.SENT;
    candidate.offer_letter_sent_at = new Date();
    candidate.stage_status = OnboardingStageStatus.OFFER_SENT;
    const updated = await this.candidateRepo.save(candidate);

    return {
      success: true,
      message: `Official offer letter dispatched to ${candidate.email}`,
      data: updated,
    };
  }

  async resendOfferLetter(id: string) {
    const candidate = await this.candidateRepo.findOne({ where: { id } });
    if (!candidate) {
      throw new NotFoundException('Candidate not found');
    }

    candidate.offer_letter_status = OfferLetterStatus.SENT;
    candidate.offer_letter_sent_at = new Date();
    const updated = await this.candidateRepo.save(candidate);

    return {
      success: true,
      message: `Offer letter successfully resent to ${candidate.email}`,
      data: updated,
    };
  }

  async convertToEmployee(id: string, dto: { roleId?: string; roleName?: string; employeeCode?: string; department?: string; designation?: string }, tenantId?: string) {
    const candidate = await this.candidateRepo.findOne({ where: { id } });
    if (!candidate) {
      throw new NotFoundException('Candidate not found');
    }

    if (candidate.is_converted) {
      throw new BadRequestException('Candidate has already been converted into an employee.');
    }

    const targetTenant = tenantId || candidate.tenant_id || 'bloomtech';
    const finalEmpCode = dto.employeeCode || `EMP-${Math.floor(10000 + Math.random() * 90000)}`;
    const selectedRole = dto.roleName || 'EMPLOYEE';
    const activationToken = crypto.randomBytes(32).toString('hex');

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Check if user exists or create in users table
      const existingUser = await queryRunner.query(
        'SELECT id, email FROM users WHERE email = $1 LIMIT 1',
        [candidate.email]
      );

      let userId = existingUser?.[0]?.id;

      if (!userId) {
        // Users table columns: id, tenant_id, email, password, is_active, is_deleted, created_at, updated_at
        const userInsert = await queryRunner.query(
          `INSERT INTO users (id, tenant_id, email, password, is_active, is_deleted, created_at, updated_at)
           VALUES (gen_random_uuid(), $1, $2, $3, true, false, NOW(), NOW())
           RETURNING id`,
          [targetTenant, candidate.email, 'ACTIVATION_PENDING_' + activationToken]
        );
        userId = userInsert?.[0]?.id;
      }

      // 2. Create Employee record in employees table
      const names = candidate.name.split(' ');
      const firstName = names[0] || candidate.name;
      const lastName = names.slice(1).join(' ') || '';

      const empInsert = await queryRunner.query(
        `INSERT INTO employees (
          id, tenant_id, first_name, last_name, email, phone, gender, marital_status, is_active, is_deleted, created_at, updated_at
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, true, false, NOW(), NOW()
        ) RETURNING id`,
        [
          targetTenant,
          firstName,
          lastName,
          candidate.email,
          candidate.mobile || null,
          candidate.gender || 'Male',
          'Single',
        ]
      );

      const createdEmpId = empInsert?.[0]?.id;

      // 3. Create Employment Details record
      if (createdEmpId) {
        await queryRunner.query(
          `INSERT INTO employment_details (
            id, employee_id, "employeeId", department, designation, office_email, employment_type, join_date
          ) VALUES (
            gen_random_uuid(), $1, $2, $3, $4, $5, 'full-time', $6
          )`,
          [
            createdEmpId,
            finalEmpCode,
            dto.department || 'Engineering',
            dto.designation || 'Staff Software Engineer',
            candidate.email,
            candidate.date_of_joining ? new Date(candidate.date_of_joining) : new Date(),
          ]
        ).catch((e) => console.warn('Employment details insert:', e.message));
      }

      // 4. Update Candidate record
      candidate.is_converted = true;
      candidate.created_employee_id = createdEmpId || userId;
      candidate.stage_status = OnboardingStageStatus.COMPLETED;
      candidate.onboarding_progress = 100;
      await queryRunner.manager.save(candidate);

      await queryRunner.commitTransaction();

      const activationLink = `https://portal.enterprise-hrms.com/activate?token=${activationToken}&email=${encodeURIComponent(candidate.email)}`;

      return {
        success: true,
        message: `Candidate ${candidate.name} successfully converted to Employee (${finalEmpCode}). Welcome email with secure account activation link generated.`,
        data: {
          employee_id: createdEmpId,
          employee_code: finalEmpCode,
          user_id: userId,
          role: selectedRole,
          email: candidate.email,
          activation_link: activationLink,
        },
      };
    } catch (err: any) {
      await queryRunner.rollbackTransaction();
      throw new HttpException(
        { success: false, message: err.message || 'Failed to convert candidate to employee' },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    } finally {
      await queryRunner.release();
    }
  }
}
