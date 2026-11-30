import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TicketService } from '../services/ticket.service';
import { JwtAuthGuard } from '../guards/jwt_auth.guard';
import { TenantGuard } from '../guards/tenant.guard';
import { PermissionGuard } from '../guards/permission.guard';
import { SubscriptionGuard } from '../guards/subscription.guard';
import { Permissions } from '../decorators/permission.decorator';
import { RequireFeature } from '../decorators/feature.decorator';

@Controller('')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionGuard, SubscriptionGuard)
@RequireFeature('helpdesk')
export class TicketController {
  constructor(private readonly ticketService: TicketService) {}

  private resolveContext(req: any, headerTenant?: string) {
    const tenantDb =
      req.dbName ||
      req.tenant?.database_name ||
      req.user?.tenantId ||
      headerTenant ||
      req.headers?.['x-tenant'];
    const userContext = req.user || {};
    return { tenantDb, userContext };
  }

  // 1. Dashboard Metrics
  @Get(['dashboard', 'api/ticket/dashboard', 'api/helpdesk/dashboard'])
  @Permissions('ticket.read', 'ticket.view', 'helpdesk.read')
  async getDashboard(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb, userContext } = this.resolveContext(req, headerTenant);
    return this.ticketService.getDashboardMetrics(tenantDb, userContext);
  }

  // 2. Tickets Listing & CRUD
  @Get(['list', 'api/ticket/list', 'api/helpdesk/list'])
  @Permissions('ticket.read', 'ticket.view', 'helpdesk.read')
  async getTickets(
    @Req() req: any,
    @Headers('x-tenant') headerTenant: string,
    @Query() query: any,
  ) {
    const { tenantDb, userContext } = this.resolveContext(req, headerTenant);
    return this.ticketService.getTickets(tenantDb, query, userContext);
  }

  @Get(['detail/:id', 'api/ticket/detail/:id', 'api/helpdesk/detail/:id', ':id'])
  @Permissions('ticket.read', 'ticket.view', 'helpdesk.read')
  async getTicketDetail(
    @Req() req: any,
    @Param('id') id: string,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.getTicketById(id, tenantDb);
  }

  @Post(['create', 'api/ticket/create', 'api/helpdesk/create'])
  @Permissions('ticket.create', 'helpdesk.create', 'ticket.manage')
  async createTicket(
    @Req() req: any,
    @Body() dto: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb, userContext } = this.resolveContext(req, headerTenant);
    return this.ticketService.createTicket(dto, tenantDb, userContext);
  }

  @Patch(['update/:id', 'api/ticket/update/:id', 'api/helpdesk/update/:id'])
  @Permissions('ticket.update', 'helpdesk.update', 'ticket.manage')
  async updateTicket(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb, userContext } = this.resolveContext(req, headerTenant);
    return this.ticketService.updateTicket(id, dto, tenantDb, userContext);
  }

  @Delete(['delete/:id', 'api/ticket/delete/:id', 'api/helpdesk/delete/:id'])
  @Permissions('ticket.delete', 'helpdesk.delete', 'ticket.manage')
  async deleteTicket(
    @Req() req: any,
    @Param('id') id: string,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.deleteTicket(id, tenantDb);
  }

  @Post(['bulk-action', 'api/ticket/bulk-action', 'api/helpdesk/bulk-action'])
  @Permissions('ticket.update', 'ticket.manage', 'helpdesk.update')
  async bulkAction(
    @Req() req: any,
    @Body() dto: { ids: string[]; action: string; value?: string },
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.bulkAction(dto, tenantDb);
  }

  // 3. Comments / Chat & Internal Notes
  @Get(['comments/:ticketId', 'api/ticket/comments/:ticketId', 'api/helpdesk/comments/:ticketId'])
  @Permissions('ticket.read', 'ticket.view', 'helpdesk.read')
  async getComments(
    @Req() req: any,
    @Param('ticketId') ticketId: string,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb, userContext } = this.resolveContext(req, headerTenant);
    return this.ticketService.getComments(ticketId, tenantDb, userContext);
  }

  @Post(['comments/:ticketId', 'api/ticket/comments/:ticketId', 'api/helpdesk/comments/:ticketId'])
  @Permissions('ticket.create', 'ticket.update', 'helpdesk.create', 'ticket.comment')
  async addComment(
    @Req() req: any,
    @Param('ticketId') ticketId: string,
    @Body() dto: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb, userContext } = this.resolveContext(req, headerTenant);
    return this.ticketService.addComment(ticketId, dto, tenantDb, userContext);
  }

  // 4. FAQs
  @Get(['faqs', 'api/ticket/faqs', 'api/helpdesk/faqs'])
  @Permissions('ticket.read', 'ticket.view', 'helpdesk.read')
  async getFaqs(
    @Req() req: any,
    @Query() query: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.getFaqs(query, tenantDb);
  }

  @Post(['faqs', 'api/ticket/faqs', 'api/helpdesk/faqs'])
  @Permissions('ticket.create', 'helpdesk.manage', 'ticket.manage')
  async createFaq(
    @Req() req: any,
    @Body() dto: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.createFaq(dto, tenantDb);
  }

  @Patch(['faqs/:id', 'api/ticket/faqs/:id', 'api/helpdesk/faqs/:id'])
  @Permissions('ticket.update', 'helpdesk.manage', 'ticket.manage')
  async updateFaq(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.updateFaq(id, dto, tenantDb);
  }

  @Delete(['faqs/:id', 'api/ticket/faqs/:id', 'api/helpdesk/faqs/:id'])
  @Permissions('ticket.delete', 'helpdesk.manage', 'ticket.manage')
  async deleteFaq(
    @Req() req: any,
    @Param('id') id: string,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.deleteFaq(id, tenantDb);
  }

  // 5. Configuration
  @Get(['config', 'api/ticket/config', 'api/helpdesk/config'])
  @Permissions('ticket.read', 'ticket.view', 'helpdesk.read')
  async getConfigurations(
    @Req() req: any,
    @Query('type') type: string,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.getConfigurations(type, tenantDb);
  }

  @Post(['config', 'api/ticket/config', 'api/helpdesk/config'])
  @Permissions('ticket.create', 'helpdesk.manage', 'ticket.manage')
  async createConfiguration(
    @Req() req: any,
    @Body() dto: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.createConfiguration(dto, tenantDb);
  }

  @Patch(['config/:id', 'api/ticket/config/:id', 'api/helpdesk/config/:id'])
  @Permissions('ticket.update', 'helpdesk.manage', 'ticket.manage')
  async updateConfiguration(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: any,
    @Headers('x-tenant') headerTenant: string,
  ) {
    const { tenantDb } = this.resolveContext(req, headerTenant);
    return this.ticketService.updateConfiguration(id, dto, tenantDb);
  }
}