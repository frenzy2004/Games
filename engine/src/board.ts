import { getPieceCells } from "./pieces";
import type { ActivePiece, Board, BoardCell } from "./types";

export function createBoard(rows: number, cols: number): Board {
  return Array.from({ length: rows }, () => Array<BoardCell>(cols).fill(null));
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => row.slice());
}

export function canPlace(board: Board, piece: ActivePiece): boolean {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;

  for (const cell of getPieceCells(piece)) {
    if (cell.x < 0 || cell.x >= cols || cell.y >= rows) {
      return false;
    }

    if (cell.y >= 0 && board[cell.y]?.[cell.x] !== null) {
      return false;
    }
  }

  return true;
}

export function isGrounded(board: Board, piece: ActivePiece): boolean {
  return !canPlace(board, { ...piece, y: piece.y + 1 });
}

export function lockPiece(board: Board, piece: ActivePiece): { board: Board; toppedOut: boolean } {
  const next = cloneBoard(board);
  let toppedOut = false;

  for (const cell of getPieceCells(piece)) {
    if (cell.y < 0) {
      toppedOut = true;
      continue;
    }

    if (cell.y >= next.length || cell.x < 0 || cell.x >= (next[0]?.length ?? 0)) {
      toppedOut = true;
      continue;
    }

    next[cell.y][cell.x] = piece.type;
  }

  return { board: next, toppedOut };
}

export function clearFullLines(board: Board): { board: Board; rows: number[] } {
  const cols = board[0]?.length ?? 0;
  const rows: number[] = [];
  const remaining: Board = [];

  board.forEach((row, y) => {
    if (row.every((cell) => cell !== null)) {
      rows.push(y);
    } else {
      remaining.push(row.slice());
    }
  });

  while (remaining.length < board.length) {
    remaining.unshift(Array<BoardCell>(cols).fill(null));
  }

  return { board: remaining, rows };
}
