import { HttpException, HttpStatus, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { VendorHiringDTO } from 'src/dto/vendor_hiring.Dto';
import { VendorHiring } from 'src/entity/vendor_hiring.entity';
import { Repository } from 'typeorm';

export class Vendorservice {
  constructor(
    @InjectRepository(VendorHiring)
    private vendorrepository: Repository<VendorHiring>,
  ) {}

  async createvendor(dto: VendorHiringDTO) {
    try {
      const create =  this.vendorrepository.create({
        tenant_id: dto.tenant_id,
        vendor_name: dto.vendor_name,
        contact_person: dto.contact_person,
        contact_email: dto.contact_email,
        contract_start_date: dto.contract_start_date,
        contract_end_date: dto.contract_end_date,
        status: dto.status,
      });
      await this.vendorrepository.save(create);
      return {
        success: true,
        message: 'The Vendor Hiring is Created Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Vendor Is Not Created',
          error: error?.message || 'Internal server error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getallvendor() {
    try {
      const getall = await this.vendorrepository.find({});
      return {
        success: true,
        message: 'The Vendor Is Featched Successfully',
        data: getall,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Vendor Is Not Featched',
          error: error?.message || 'Internal server error',
        },

        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getbyidvendor(id: string) {
    try {
      const findid = await this.vendorrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('Id Not Found');
      }
      return {
        success: true,
        message: 'The Vendor is Featched Successfully',
        data: findid,
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Vendor Is Not Featched',
          error: error?.message || 'Internal server error',
        },

        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updatevendor(id: string, dto: VendorHiringDTO) {
    try {
      const findid = await this.vendorrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('Id Is NOT Found');
      }
      Object.keys(dto).forEach((key) => {
        if (dto[key] !== undefined) {
          findid[key] = dto[key];
        }
      });
      return {
        success: true,
        message: 'The Vendor Is Updated Successfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Vendor Is Not Updated',
          error: error?.message || 'Internal server error',
        },

        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deletevendor(id: string) {
    try {
      const findid = await this.vendorrepository.findOne({
        where: { id },
      });
      if (!findid) {
        throw new NotFoundException('The Id Is Not Found');
      }
      await this.vendorrepository.remove(findid);
      return {
        success: true,
        message: 'The Vendor is Deleted Succesfully',
      };
    } catch (error) {
      throw new HttpException(
        {
          success: false,
          message: 'The Vendor Is Not Deleted',
          error: error?.message || 'Internal server error',
        },

        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
