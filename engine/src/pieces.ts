import { PIECE_BOX_WIDTH, PIECE_CELLS } from "./constants";
import type { ActivePiece, PieceType, Point, RotationDirection, RotationState } from "./types";

export function clonePiece(piece: ActivePiece): ActivePiece {
  return { ...piece };
}

export function createSpawnPiece(type: PieceType, cols: number): ActivePiece {
  return {
    type,
    rotation: 0,
    x: Math.floor((cols - PIECE_BOX_WIDTH[type]) / 2),
    y: -1
  };
}

export function getPieceCells(piece: ActivePiece): Point[] {
  return PIECE_CELLS[piece.type][piece.rotation].map((cell) => ({
    x: piece.x + cell.x,
    y: piece.y + cell.y
  }));
}

export function movePiece(piece: ActivePiece, dx: number, dy: number): ActivePiece {
  return {
    ...piece,
    x: piece.x + dx,
    y: piece.y + dy
  };
}

export function nextRotation(rotation: RotationState, direction: RotationDirection): RotationState {
  const delta = direction === "cw" ? 1 : -1;
  return ((rotation + delta + 4) % 4) as RotationState;
}

export function rotatePiece(piece: ActivePiece, direction: RotationDirection): ActivePiece {
  return {
    ...piece,
    rotation: nextRotation(piece.rotation, direction)
  };
}
