import { PIECE_TYPES } from "./constants";
import type { BagSnapshot, PieceType } from "./types";

export interface RandomSource {
  next(): number;
  snapshot(): number;
}

export class Mulberry32 implements RandomSource {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let value = this.state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  snapshot(): number {
    return this.state >>> 0;
  }

  static fromState(state: number): Mulberry32 {
    return new Mulberry32(state);
  }
}

export class SevenBag {
  private queue: PieceType[];
  private rng: Mulberry32;

  constructor(seed: number, queue: PieceType[] = [], rngState?: number) {
    this.queue = queue.slice();
    this.rng = rngState === undefined ? new Mulberry32(seed) : Mulberry32.fromState(rngState);
  }

  ensureQueue(count: number): void {
    while (this.queue.length < count) {
      this.queue.push(...this.createBag());
    }
  }

  next(): PieceType {
    this.ensureQueue(1);
    const piece = this.queue.shift();

    if (!piece) {
      throw new Error("SevenBag failed to produce a piece.");
    }

    return piece;
  }

  preview(count: number): PieceType[] {
    const previewBag = new SevenBag(0, this.queue, this.rng.snapshot());
    previewBag.ensureQueue(count);
    return previewBag.queue.slice(0, count);
  }

  snapshot(): BagSnapshot {
    return {
      queue: this.queue.slice(),
      rngState: this.rng.snapshot()
    };
  }

  static fromSnapshot(seed: number, snapshot: BagSnapshot): SevenBag {
    return new SevenBag(seed, snapshot.queue, snapshot.rngState);
  }

  private createBag(): PieceType[] {
    const bag = PIECE_TYPES.slice();

    for (let index = bag.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(this.rng.next() * (index + 1));
      [bag[index], bag[swapIndex]] = [bag[swapIndex], bag[index]];
    }

    return bag;
  }
}
