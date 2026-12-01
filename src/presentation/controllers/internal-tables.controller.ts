import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { TablesUseCase } from '../../application/use-cases/tables.use-case';
import { Callers } from '../decorators/access.decorator';
import { TableOwnerDto } from '../dto/internal/table-owner.dto';
import { ServiceAuthGuard } from '../guards/service-auth.guard';
import { ApiTableResponse } from '../decorators/api-table-response.decorator';
import {
  TableResponseDto,
  OccupyResponseDto,
  ReleaseResponseDto,
} from '../dto/responses/table-response.dto';
@ApiTags('internal tables')
@ApiSecurity({ serviceName: [], serviceToken: [] })
@UseGuards(ServiceAuthGuard)
@Callers('order', 'billing')
@Controller('internal/tables')
export class InternalTablesController {
  constructor(private readonly tables: TablesUseCase) {}
  @Get(':id') @ApiTableResponse(TableResponseDto) async get(
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return { data: await this.tables.get(id) };
  }
  @Post(':id/occupy')
  @HttpCode(200)
  @Callers('order')
  @ApiTableResponse(OccupyResponseDto)
  async occupy(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: TableOwnerDto,
  ) {
    return { data: await this.tables.occupy(id, input.orderId) };
  }
  @Post(':id/release')
  @HttpCode(200)
  @ApiTableResponse(ReleaseResponseDto)
  async release(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: TableOwnerDto,
  ) {
    return { data: await this.tables.release(id, input.orderId) };
  }
}
