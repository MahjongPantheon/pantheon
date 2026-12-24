/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import type { Repository } from '../services/Repository.js';

type ModelClass<T extends Model> = Function & {
  prototype: T;
};

export abstract class Model {
  protected constructor(protected repo: Repository) {}

  // each model instance is associated with a context-aware repository, so we need
  // a weak map here to avoid messing repositories between different models
  private static readonly _modelRepo: WeakMap<Repository, Map<string, Model>> = new WeakMap();

  public getModel<T extends Model>(model: ModelClass<T>): T {
    if (!Model._modelRepo.get(this.repo)!.has(model.prototype.constructor.name)) {
      Model._modelRepo
        .get(this.repo)!
        // @ts-expect-error Typescript doesn't recognize generic constructable class
        .set(model.prototype.constructor.name, new model(this.repo));
    }
    return Model._modelRepo.get(this.repo)!.get(model.prototype.constructor.name) as T;
  }

  public static getModel<T extends Model>(repo: Repository, model: ModelClass<T>): T {
    if (!this._modelRepo.has(repo)) {
      this._modelRepo.set(repo, new Map());
    }
    if (!this._modelRepo.get(repo)!.has(model.prototype.constructor.name)) {
      this._modelRepo
        .get(repo)!
        // @ts-expect-error Typescript doesn't recognize generic constructable class
        .set(model.prototype.constructor.name, new model(repo));
    }
    return this._modelRepo.get(repo)!.get(model.prototype.constructor.name) as T;
  }
}
