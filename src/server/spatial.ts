import { SPATIAL_CELL_SIZE } from "../shared/config.js";
import type { Team, Vec2 } from "../shared/types.js";

export interface SpatialEntity {
  id: string;
  team: Team;
  position: Vec2;
}

function cellKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export class SpatialGrid {
  private readonly cellSize: number;
  private cells = new Map<string, Set<string>>();
  private entities = new Map<string, SpatialEntity>();

  constructor(cellSize = SPATIAL_CELL_SIZE) {
    this.cellSize = cellSize;
  }

  clear(): void {
    this.cells.clear();
    this.entities.clear();
  }

  set(entity: SpatialEntity): void {
    const prev = this.entities.get(entity.id);
    if (prev) {
      this.removeFromCell(prev);
    }
    this.entities.set(entity.id, entity);
    this.addToCell(entity);
  }

  remove(id: string): void {
    const prev = this.entities.get(id);
    if (prev) {
      this.removeFromCell(prev);
      this.entities.delete(id);
    }
  }

  private toCell(v: number): number {
    return Math.floor(v / this.cellSize);
  }

  private addToCell(e: SpatialEntity): void {
    const cx = this.toCell(e.position.x);
    const cz = this.toCell(e.position.z);
    const key = cellKey(cx, cz);
    let set = this.cells.get(key);
    if (!set) {
      set = new Set();
      this.cells.set(key, set);
    }
    set.add(e.id);
  }

  private removeFromCell(e: SpatialEntity): void {
    const cx = this.toCell(e.position.x);
    const cz = this.toCell(e.position.z);
    const key = cellKey(cx, cz);
    const set = this.cells.get(key);
    set?.delete(e.id);
    if (set?.size === 0) {
      this.cells.delete(key);
    }
  }

  /** Enemies within radius (excluding same team). */
  queryEnemies(origin: Vec2, team: Team, radius: number): SpatialEntity[] {
    const rCells = Math.ceil(radius / this.cellSize);
    const cx0 = this.toCell(origin.x);
    const cz0 = this.toCell(origin.z);
    const out: SpatialEntity[] = [];
    const r2 = radius * radius;

    for (let dx = -rCells; dx <= rCells; dx++) {
      for (let dz = -rCells; dz <= rCells; dz++) {
        const set = this.cells.get(cellKey(cx0 + dx, cz0 + dz));
        if (!set) continue;
        for (const id of set) {
          const e = this.entities.get(id);
          if (!e || e.team === team) continue;
          const ddx = e.position.x - origin.x;
          const ddz = e.position.z - origin.z;
          if (ddx * ddx + ddz * ddz <= r2) {
            out.push(e);
          }
        }
      }
    }
    return out;
  }

  nearestEnemy(origin: Vec2, team: Team, maxRange: number): SpatialEntity | null {
    const candidates = this.queryEnemies(origin, team, maxRange);
    let best: SpatialEntity | null = null;
    let bestD2 = maxRange * maxRange;
    for (const c of candidates) {
      const ddx = c.position.x - origin.x;
      const ddz = c.position.z - origin.z;
      const d2 = ddx * ddx + ddz * ddz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = c;
      }
    }
    return best;
  }
}