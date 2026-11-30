import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Vendorservice } from 'src/service/vendoor/vendorservice/recruitment_service';
import { VendorHiringDTO } from 'src/dto/vendor_hiring.Dto';

@Controller('vendor')
export class VendorController {
  constructor(private readonly vendorservice: Vendorservice) {}

  @Post('create')
  async createvendor(@Body() dto: VendorHiringDTO) {
    return await this.vendorservice.createvendor(dto);
  }

  @Get('getall')
  async getallvendor() {
    return await this.vendorservice.getallvendor();
  }

  @Get('getbyid/:id')
  async getbyidvendor(@Param('id') id: string) {
    return await this.vendorservice.getbyidvendor(id);
  }

  @Patch('update/:id')
  async updatevendor(@Param('id') id: string, @Body() dto: VendorHiringDTO) {
    return await this.vendorservice.updatevendor(id, dto);
  }

  @Delete('delete/:id')
  async deletevendor(@Param('id') id: string) {
    return await this.vendorservice.deletevendor(id);
  }
}
