import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

/**
 * Validation pipe that parses incoming request payloads or query parameters
 * against a Zod schema before reaching route handlers.
 *
 * @remarks
 * Usage: `` `@Body(new ZodPipe(productInputSchema))` ``.
 */
export class ZodPipe<S extends z.ZodType> implements PipeTransform<unknown, z.output<S>> {
  constructor(private readonly schema: S) {}

  /**
   * Validates and transforms the raw input value using the configured Zod schema.
   *
   * @param value - Unvalidated request payload or query object.
   * @returns The parsed and typed schema output.
   * @throws `BadRequestException` when schema validation fails.
   */
  transform(value: unknown): z.output<S> {
    const result = this.schema.safeParse(value ?? {});
    if (!result.success) {
      throw new BadRequestException({
        message: 'Revisá los datos enviados',
        details: result.error.issues.map((issue) => {
          const field = issue.path.join('.');
          return field ? `${field}: ${issue.message}` : issue.message;
        }),
      });
    }
    return result.data;
  }
}
