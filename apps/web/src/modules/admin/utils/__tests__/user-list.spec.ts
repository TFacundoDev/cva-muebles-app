import type { UserAdminDto } from '@cva/shared';
import { describe, expect, it } from 'vitest';
import { calendarLeaf, colorSlot, countUsers, selectUsers, signUpText } from '../user-list';

function user(id: string, overrides: Partial<UserAdminDto>): UserAdminDto {
  return {
    id,
    email: `${id}@example.com`,
    displayName: id,
    avatarUrl: null,
    role: 'customer',
    createdAt: '2026-01-15T12:00:00.000Z',
    galleryPosts: 0,
    ...overrides,
  };
}

const users = [
  user('old', { displayName: 'José Pérez', createdAt: '2025-01-15T12:00:00.000Z', galleryPosts: 2 }),
  user('new', { displayName: 'Ana', createdAt: '2026-03-15T12:00:00.000Z' }),
  user('boss', { role: 'owner', displayName: '', createdAt: '2025-06-15T12:00:00.000Z' }),
];

const ids = (list: UserAdminDto[]) => list.map((item) => item.id);

describe('user list', () => {
  it('sorts newest first without mutating the input', () => {
    expect(ids(selectUsers(users, '', 'todos'))).toEqual(['new', 'boss', 'old']);
    expect(ids(users)).toEqual(['old', 'new', 'boss']);
  });

  it('searches names and emails ignoring case and accents', () => {
    expect(ids(selectUsers(users, 'JOSE perez', 'todos'))).toEqual(['old']);
    expect(ids(selectUsers(users, 'boss@', 'todos'))).toEqual(['boss']);
  });

  it('filters by photos and ownership, with counts that respect the search', () => {
    expect(ids(selectUsers(users, '', 'con-fotos'))).toEqual(['old']);
    expect(ids(selectUsers(users, '', 'duenos'))).toEqual(['boss']);
    expect(countUsers(users, '')).toEqual({ todos: 3, 'con-fotos': 1, duenos: 1 });
    expect(countUsers(users, 'ana')).toEqual({ todos: 1, 'con-fotos': 0, duenos: 0 });
  });

  it('writes the exact sign-up date', () => {
    expect(signUpText({ createdAt: '2026-03-15T12:00:00.000Z' })).toBe('Registrado el 15 de marzo de 2026');
  });

  it('splits the date for the calendar leaf', () => {
    expect(calendarLeaf('2026-03-15T12:00:00.000Z')).toEqual({ day: '15', month: 'mar', year: '2026' });
  });

  it('gives each user a stable color within range', () => {
    const slots = ['a', 'b', 'c', 'user-lucia'].map((id) => colorSlot(id, 4));

    expect(slots).toEqual(['a', 'b', 'c', 'user-lucia'].map((id) => colorSlot(id, 4)));
    expect(slots.every((slot) => slot >= 0 && slot < 4)).toBe(true);
    expect(new Set(slots).size).toBeGreaterThan(1);
  });
});
