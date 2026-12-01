import { applyDecorators, Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
export function ApiTableResponse(
  model: Type<unknown>,
  status = 200,
  list = false,
) {
  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status,
      description: 'Success',
      schema: {
        type: 'object',
        required: ['data'],
        additionalProperties: false,
        properties: {
          data: list
            ? { type: 'array', items: { $ref: getSchemaPath(model) } }
            : { $ref: getSchemaPath(model) },
        },
      },
    }),
    ...[400, 401, 403, 404, 409, 500, 503].map((code) =>
      ApiResponse({
        status: code,
        description: 'Error; see error.code',
        schema: {
          type: 'object',
          required: ['error'],
          additionalProperties: false,
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message', 'details'],
              additionalProperties: false,
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                details: {
                  type: 'object',
                  nullable: true,
                  additionalProperties: true,
                },
              },
            },
          },
        },
      }),
    ),
  );
}
