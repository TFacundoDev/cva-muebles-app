import { ForbiddenException, Injectable } from '@nestjs/common';
import type { UserAdminDto, UserCreate, UserDetailDto, UserUpdate } from '@cva/shared';
import { AccountService } from '../account/account.service.js';
import { FavoritesService } from '../favorites/favorites.service.js';
import { GalleryService } from '../gallery/gallery.service.js';
import { UsersService } from '../users/users.service.js';

/** Service combining profiles, photos, and favorites so the owner can manage users. */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly users: UsersService,
    private readonly gallery: GalleryService,
    private readonly favorites: FavoritesService,
    private readonly account: AccountService,
  ) {}

  /**
   * Lists users along with how many gallery photos each uploaded.
   *
   * @returns User admin summaries, newest first.
   */
  async list(): Promise<UserAdminDto[]> {
    const [users, counts] = await Promise.all([this.users.list(), this.gallery.countByUser()]);
    return users.map((user) => ({ ...user, galleryPosts: counts.get(user.id) ?? 0 }));
  }

  /**
   * Loads one user with their photos and favorites.
   *
   * @param id - User ID.
   * @returns User detail.
   * @throws `NotFoundException` when the user does not exist.
   */
  async detail(id: string): Promise<UserDetailDto> {
    const user = await this.users.get(id);
    const [counts, photos, favorites] = await Promise.all([
      this.gallery.countByUser(),
      this.gallery.listMine(user),
      this.favorites.list(id),
    ]);
    return { ...user, galleryPosts: counts.get(id) ?? 0, photos, favorites: favorites.items };
  }

  /**
   * Adds a user by email, before their first sign-in.
   *
   * @param input - Validated name and email.
   * @returns Created user detail.
   */
  async create(input: UserCreate): Promise<UserDetailDto> {
    return this.detail((await this.users.create(input)).id);
  }

  /**
   * Edits a user's name, or also their email while they have not signed in.
   *
   * @param id - User ID.
   * @param input - Validated fields to change.
   * @returns Updated user detail.
   */
  async update(id: string, input: UserUpdate): Promise<UserDetailDto> {
    return this.detail((await this.users.update(id, input)).id);
  }

  /**
   * Deletes a customer with their photos and favorites.
   *
   * @remarks
   * Owners are set in the API configuration, so deleting their profile would only make it come
   * back empty. This also keeps the owner from deleting their own account by mistake.
   *
   * @param id - User ID.
   * @throws `NotFoundException` when the user does not exist.
   * @throws `ForbiddenException` when the user is an owner.
   */
  async delete(id: string): Promise<void> {
    const user = await this.users.get(id);
    if (user.role === 'owner') throw new ForbiddenException('La cuenta del dueño no se puede borrar');
    await this.account.deleteAccount(user);
  }
}
