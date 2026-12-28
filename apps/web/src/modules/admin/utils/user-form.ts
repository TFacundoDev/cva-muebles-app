import { type UserCreate, userCreateSchema } from '@cva/shared';

export type UserFormErrors = Partial<Record<keyof UserCreate, string>>;

/**
 * Validates a user's name and email with the API schema, one message per field.
 *
 * @returns Parsed values, or the errors to show.
 */
export function validateUser(
  values: UserCreate,
): { data: UserCreate; errors: null } | { data: null; errors: UserFormErrors } {
  const parsed = userCreateSchema.safeParse(values);
  if (parsed.success) return { data: parsed.data, errors: null };
  const errors: UserFormErrors = {};
  for (const issue of parsed.error.issues) errors[issue.path[0] as keyof UserCreate] ??= issue.message;
  return { data: null, errors };
}
