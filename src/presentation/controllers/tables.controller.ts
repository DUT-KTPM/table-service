import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiBody } from '@nestjs/swagger';
import { ApiTableResponse } from '../decorators/api-table-response.decorator';
import { TableResponseDto } from '../dto/responses/table-response.dto';
import { TablesUseCase } from '../../application/use-cases/tables.use-case';
import { TableStatus } from '../../domain/enums/table-status';
import { Roles } from '../decorators/access.decorator';
import { CreateTableDto } from '../dto/requests/create-table.dto';
import { UpdateTableDto } from '../dto/requests/update-table.dto';
import { UserAuthGuard } from '../guards/user-auth.guard';
import { NonemptyBodyPipe } from '../pipes/nonempty-body.pipe';
@ApiTags('tables')
@ApiBearerAuth()
@Roles('MANAGER', 'STAFF')
@UseGuards(UserAuthGuard)
@Controller('api/tables')
export class TablesController {
  constructor(private readonly tables: TablesUseCase) {}
  @Get() @ApiTableResponse(TableResponseDto, 200, true) async list() {
    return { data: await this.tables.list() };
  }
  @Get(':id') @ApiTableResponse(TableResponseDto) async get(
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return { data: await this.tables.get(id) };
  }
  @Post()
  @Roles('MANAGER')
  @ApiTableResponse(TableResponseDto, 201)
  async create(@Body() input: CreateTableDto) {
    return { data: await this.tables.create(input) };
  }
  @Patch(':id')
  @ApiTableResponse(TableResponseDto)
  @ApiBody({
    schema: {
      type: 'object',
      minProperties: 1,
      additionalProperties: false,
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 50 },
        capacity: { type: 'integer', minimum: 1, maximum: 2147483647 },
      },
    },
  })
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new NonemptyBodyPipe()) input: UpdateTableDto,
  ) {
    return { data: await this.tables.update(id, input) };
  }
  @Post(':id/activate')
  @HttpCode(200)
  @ApiTableResponse(TableResponseDto)
  async activate(@Param('id', new ParseUUIDPipe()) id: string) {
    return { data: await this.tables.transition(id, TableStatus.AVAILABLE) };
  }
  @Post(':id/deactivate')
  @HttpCode(200)
  @ApiTableResponse(TableResponseDto)
  async deactivate(@Param('id', new ParseUUIDPipe()) id: string) {
    return { data: await this.tables.transition(id, TableStatus.INACTIVE) };
  }
}
