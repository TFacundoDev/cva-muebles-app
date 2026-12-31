import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module.js';
import { FavoritesController } from './favorites.controller.js';
import { FavoritesRepository } from './favorites.repository.js';
import { FavoritesService } from './favorites.service.js';

/** Customer favorites module for saving and listing bookmarked products. */
@Module({
  imports: [ProductsModule],
  controllers: [FavoritesController],
  providers: [FavoritesRepository, FavoritesService],
  exports: [FavoritesService],
})
export class FavoritesModule {}
