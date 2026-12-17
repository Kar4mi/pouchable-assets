export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface ChessPiece {
  color: PieceColor;
  type: PieceType;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: number; // 0..63 (row 0 = rank 8, row 7 = rank 1)
  to: number;
  promotion?: PieceType;
  isCastle?: 'K' | 'Q';
  isEnPassant?: boolean;
}

export interface ChessState {
  board: (ChessPiece | null)[];
  turn: PieceColor;
  castling: CastlingRights;
  epSquare: number | null;
  history: ChessMove[];
}

export type GameStatus = 'playing' | 'check' | 'checkmate' | 'stalemate';

export interface PouchessPuzzle {
  id: string;
  title: string;
  hint: string;
  fen: string;
}

export const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const PIECE_GLYPHS: Record<PieceColor, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const CENTER_BONUS = [
  0, 0, 0, 0, 0, 0, 0, 0,
  0, 5, 8, 8, 8, 8, 5, 0,
  0, 8, 16, 20, 20, 16, 8, 0,
  0, 8, 20, 28, 28, 20, 8, 0,
  0, 8, 20, 28, 28, 20, 8, 0,
  0, 8, 16, 20, 20, 16, 8, 0,
  0, 5, 8, 8, 8, 8, 5, 0,
  0, 0, 0, 0, 0, 0, 0, 0,
];

export function parseSquare(sq: string): number | null {
  if (!/^[a-h][1-8]$/.test(sq)) return null;
  const col = sq.charCodeAt(0) - 97;
  const row = 8 - parseInt(sq[1], 10);
  return row * 8 + col;
}

export function squareName(idx: number): string {
  const r = Math.floor(idx / 8);
  const c = idx % 8;
  return `${String.fromCharCode(97 + c)}${8 - r}`;
}

export function loadFen(fen: string): ChessState {
  const parts = fen.trim().split(/\s+/);
  const placement = parts[0] ?? INITIAL_FEN.split(' ')[0];
  const turn: PieceColor = parts[1] === 'b' ? 'b' : 'w';
  const castlingStr = parts[2] ?? 'KQkq';
  const epStr = parts[3] ?? '-';

  const board: (ChessPiece | null)[] = new Array(64).fill(null);
  const ranks = placement.split('/');
  for (let r = 0; r < 8 && r < ranks.length; r++) {
    let c = 0;
    for (const ch of ranks[r]) {
      if (ch >= '1' && ch <= '8') {
        c += parseInt(ch, 10);
      } else if (c < 8) {
        const lower = ch.toLowerCase() as PieceType;
        if ('pnbrqk'.includes(lower)) {
          board[r * 8 + c] = { color: ch === ch.toUpperCase() ? 'w' : 'b', type: lower };
        }
        c += 1;
      }
    }
  }

  return {
    board,
    turn,
    castling: {
      wK: castlingStr.includes('K'),
      wQ: castlingStr.includes('Q'),
      bK: castlingStr.includes('k'),
      bQ: castlingStr.includes('q'),
    },
    epSquare: epStr !== '-' ? parseSquare(epStr) : null,
    history: [],
  };
}

const opp = (c: PieceColor): PieceColor => (c === 'w' ? 'b' : 'w');

function isSquareAttacked(board: (ChessPiece | null)[], sq: number, byColor: PieceColor): boolean {
  const r = Math.floor(sq / 8);
  const c = sq % 8;

  // Pawns
  const pRow = byColor === 'w' ? r + 1 : r - 1;
  if (pRow >= 0 && pRow < 8) {
    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (nc >= 0 && nc < 8) {
        const p = board[pRow * 8 + nc];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
    }
  }

  // Knights
  const knightSteps = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightSteps) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // Kings
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr * 8 + nc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (rook / queen)
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal rays (bishop / queen)
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function findKing(board: (ChessPiece | null)[], color: PieceColor): number {
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === color && p.type === 'k') return i;
  }
  return -1;
}

export function isInCheck(board: (ChessPiece | null)[], color: PieceColor): boolean {
  const kSq = findKing(board, color);
  if (kSq < 0) return false;
  return isSquareAttacked(board, kSq, opp(color));
}

function generatePseudoMoves(state: ChessState): ChessMove[] {
  const moves: ChessMove[] = [];
  const { board, turn, castling, epSquare } = state;
  const enemy = opp(turn);

  for (let from = 0; from < 64; from++) {
    const piece = board[from];
    if (!piece || piece.color !== turn) continue;
    const r = Math.floor(from / 8);
    const c = from % 8;

    if (piece.type === 'p') {
      const dir = turn === 'w' ? -1 : 1;
      const startRow = turn === 'w' ? 6 : 1;
      const promoRow = turn === 'w' ? 0 : 7;
      const nr = r + dir;
      if (nr >= 0 && nr < 8) {
        const one = nr * 8 + c;
        if (!board[one]) {
          moves.push({ from, to: one, ...(nr === promoRow ? { promotion: 'q' } : {}) });
          if (r === startRow) {
            const two = (r + dir * 2) * 8 + c;
            if (!board[two]) {
              moves.push({ from, to: two });
            }
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (nc < 0 || nc >= 8) continue;
          const cap = nr * 8 + nc;
          const target = board[cap];
          if (target && target.color === enemy) {
            moves.push({ from, to: cap, ...(nr === promoRow ? { promotion: 'q' } : {}) });
          } else if (epSquare === cap) {
            moves.push({ from, to: cap, isEnPassant: true });
          }
        }
      }
      continue;
    }

    if (piece.type === 'n') {
      for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        const to = nr * 8 + nc;
        if (board[to]?.color !== turn) moves.push({ from, to });
      }
      continue;
    }

    if (piece.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const to = nr * 8 + nc;
          if (board[to]?.color !== turn) moves.push({ from, to });
        }
      }
      if (turn === 'w' && from === 60 && !isInCheck(board, 'w')) {
        if (castling.wK && !board[61] && !board[62] && board[63]?.type === 'r' && board[63]?.color === 'w' &&
            !isSquareAttacked(board, 61, 'b') && !isSquareAttacked(board, 62, 'b')) {
          moves.push({ from: 60, to: 62, isCastle: 'K' });
        }
        if (castling.wQ && !board[59] && !board[58] && !board[57] && board[56]?.type === 'r' && board[56]?.color === 'w' &&
            !isSquareAttacked(board, 59, 'b') && !isSquareAttacked(board, 58, 'b')) {
          moves.push({ from: 60, to: 58, isCastle: 'Q' });
        }
      }
      if (turn === 'b' && from === 4 && !isInCheck(board, 'b')) {
        if (castling.bK && !board[5] && !board[6] && board[7]?.type === 'r' && board[7]?.color === 'b' &&
            !isSquareAttacked(board, 5, 'w') && !isSquareAttacked(board, 6, 'w')) {
          moves.push({ from: 4, to: 6, isCastle: 'K' });
        }
        if (castling.bQ && !board[3] && !board[2] && !board[1] && board[0]?.type === 'r' && board[0]?.color === 'b' &&
            !isSquareAttacked(board, 3, 'w') && !isSquareAttacked(board, 2, 'w')) {
          moves.push({ from: 4, to: 2, isCastle: 'Q' });
        }
      }
      continue;
    }

    const dirs: number[][] = [];
    if (piece.type === 'b' || piece.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
    if (piece.type === 'r' || piece.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);

    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const to = nr * 8 + nc;
        const target = board[to];
        if (!target) {
          moves.push({ from, to });
        } else {
          if (target.color === enemy) moves.push({ from, to });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  return moves;
}

export function applyMove(state: ChessState, move: ChessMove): ChessState {
  const board = state.board.slice();
  const moving = board[move.from];
  if (!moving) return state;

  const captured = board[move.to];
  board[move.to] = move.promotion
    ? { color: moving.color, type: move.promotion }
    : moving;
  board[move.from] = null;

  if (move.isEnPassant) {
    const capRow = Math.floor(move.from / 8);
    const capCol = move.to % 8;
    board[capRow * 8 + capCol] = null;
  }

  if (move.isCastle === 'K') {
    const rowBase = moving.color === 'w' ? 56 : 0;
    board[rowBase + 5] = board[rowBase + 7];
    board[rowBase + 7] = null;
  } else if (move.isCastle === 'Q') {
    const rowBase = moving.color === 'w' ? 56 : 0;
    board[rowBase + 3] = board[rowBase];
    board[rowBase] = null;
  }

  const castling = { ...state.castling };
  if (moving.type === 'k') {
    if (moving.color === 'w') { castling.wK = false; castling.wQ = false; }
    else { castling.bK = false; castling.bQ = false; }
  }
  if (move.from === 63 || move.to === 63) castling.wK = false;
  if (move.from === 56 || move.to === 56) castling.wQ = false;
  if (move.from === 7 || move.to === 7) castling.bK = false;
  if (move.from === 0 || move.to === 0) castling.bQ = false;

  let epSquare: number | null = null;
  if (moving.type === 'p' && Math.abs(move.to - move.from) === 16) {
    epSquare = (move.from + move.to) / 2;
  }

  void captured;
  return {
    board,
    turn: opp(state.turn),
    castling,
    epSquare,
    history: [...state.history, move],
  };
}

export function getLegalMoves(state: ChessState, fromSquare?: number): ChessMove[] {
  const pseudo = generatePseudoMoves(state);
  const filtered = typeof fromSquare === 'number'
    ? pseudo.filter((m) => m.from === fromSquare)
    : pseudo;
  return filtered.filter((m) => {
    const next = applyMove(state, m);
    return !isInCheck(next.board, state.turn);
  });
}

export function getGameStatus(state: ChessState): GameStatus {
  const legal = getLegalMoves(state);
  const checked = isInCheck(state.board, state.turn);
  if (legal.length === 0) {
    return checked ? 'checkmate' : 'stalemate';
  }
  return checked ? 'check' : 'playing';
}

function evaluateBoard(board: (ChessPiece | null)[], perspective: PieceColor): number {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p) continue;
    const base = PIECE_VALUES[p.type] + (p.type === 'k' ? 0 : CENTER_BONUS[i]);
    score += p.color === perspective ? base : -base;
  }
  return score;
}

export function stateToFen(state: ChessState): string {
  const ranks: string[] = [];
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    let row = '';
    for (let c = 0; c < 8; c++) {
      const p = state.board[r * 8 + c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) { row += String(empty); empty = 0; }
        row += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty > 0) row += String(empty);
    ranks.push(row);
  }
  const cStr =
    (state.castling.wK ? 'K' : '') +
    (state.castling.wQ ? 'Q' : '') +
    (state.castling.bK ? 'k' : '') +
    (state.castling.bQ ? 'q' : '');
  const ep = state.epSquare !== null ? squareName(state.epSquare) : '-';
  const fullmove = Math.floor(state.history.length / 2) + 1;
  return `${ranks.join('/')} ${state.turn} ${cStr || '-'} ${ep} 0 ${fullmove}`;
}

export function parseUciMove(state: ChessState, uci: string): ChessMove | null {
  const clean = uci.trim().toLowerCase();
  if (clean.length < 4) return null;
  const from = parseSquare(clean.slice(0, 2));
  const to = parseSquare(clean.slice(2, 4));
  if (from === null || to === null) return null;
  const promo = clean.length >= 5 && 'qrbn'.includes(clean[4]) ? (clean[4] as PieceType) : undefined;
  const legal = getLegalMoves(state, from);
  return (
    legal.find((m) => m.to === to && (!promo || !m.promotion || m.promotion === promo)) ??
    legal.find((m) => m.to === to) ??
    null
  );
}

export function getMaterialAdvantage(board: (ChessPiece | null)[]): { w: number; b: number } {
  const pts: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let w = 0;
  let b = 0;
  for (const p of board) {
    if (!p) continue;
    if (p.color === 'w') w += pts[p.type];
    else b += pts[p.type];
  }
  return { w: Math.max(0, w - b), b: Math.max(0, b - w) };
}

function orderMoves(board: (ChessPiece | null)[], moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => {
    const capA = board[a.to] ? PIECE_VALUES[board[a.to]!.type] : 0;
    const capB = board[b.to] ? PIECE_VALUES[board[b.to]!.type] : 0;
    const pA = a.promotion ? 800 : 0;
    const pB = b.promotion ? 800 : 0;
    return capB + pB + CENTER_BONUS[b.to] - (capA + pA + CENTER_BONUS[a.to]);
  });
}

function alphaBeta(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  botColor: PieceColor
): number {
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    if (isInCheck(state.board, state.turn)) {
      return state.turn === botColor ? -90000 - depth * 100 : 90000 + depth * 100;
    }
    return 0;
  }
  if (depth <= 0) {
    return evaluateBoard(state.board, botColor);
  }
  const ordered = orderMoves(state.board, legal);
  if (maximizing) {
    let best = -Infinity;
    for (const m of ordered) {
      const val = alphaBeta(applyMove(state, m), depth - 1, alpha, beta, false, botColor);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of ordered) {
    const val = alphaBeta(applyMove(state, m), depth - 1, alpha, beta, true, botColor);
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseBotMove(state: ChessState, difficulty: 'easy' | 'medium' | 'hard'): ChessMove | null {
  const legal = getLegalMoves(state);
  if (legal.length === 0) return null;

  const botColor = state.turn;

  // Immediate checkmate check first
  for (const m of legal) {
    const next = applyMove(state, m);
    if (getGameStatus(next) === 'checkmate') return m;
  }

  if (difficulty === 'easy') {
    const scored = legal.map((m) => {
      const cap = state.board[m.to];
      const noise = Math.random() * 60;
      const val = (cap ? PIECE_VALUES[cap.type] : 0) + CENTER_BONUS[m.to] * 0.5 + noise;
      return { m, val };
    });
    scored.sort((a, b) => b.val - a.val);
    const pool = scored.slice(0, Math.min(3, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].m;
  }

  if (difficulty === 'hard') {
    const ordered = orderMoves(state.board, legal);
    let bestScore = -Infinity;
    let bestMove = ordered[0];
    for (const m of ordered) {
      const sc = alphaBeta(applyMove(state, m), 2, -Infinity, Infinity, false, botColor);
      if (sc > bestScore) {
        bestScore = sc;
        bestMove = m;
      }
    }
    return bestMove;
  }

  // Medium: 2-ply minimax with move ordering
  let bestScore = -Infinity;
  let bestMoves: ChessMove[] = [];

  for (const m of legal) {
    const s1 = applyMove(state, m);
    const replies = getLegalMoves(s1);
    let score: number;
    if (replies.length === 0) {
      score = isInCheck(s1.board, s1.turn) ? 99999 : 0;
    } else {
      let minReply = Infinity;
      for (const r of replies) {
        const s2 = applyMove(s1, r);
        const ev = evaluateBoard(s2.board, botColor);
        if (ev < minReply) minReply = ev;
      }
      score = minReply;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? legal[0];
}

/**
 * Fetches a grandmaster-strength move from Stockfish Online (depth 14) for Impossible mode,
 * gracefully falling back to our local 3-ply alpha-beta engine when offline.
 */
export async function fetchStockfishMove(
  state: ChessState,
  depth = 14
): Promise<{ move: ChessMove; evalText?: string; source: 'stockfish' | 'local' } | null> {
  const legal = getLegalMoves(state);
  if (legal.length === 0) return null;

  for (const m of legal) {
    if (getGameStatus(applyMove(state, m)) === 'checkmate') {
      return { move: m, evalText: 'Mate en 1', source: 'stockfish' };
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const fen = stateToFen(state);
    const url = `https://stockfish.online/api/s/v2.php?fen=${encodeURIComponent(fen)}&depth=${depth}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error('HTTP');
    const data = (await res.json()) as {
      success?: boolean;
      bestmove?: string;
      evaluation?: number | null;
      mate?: number | null;
    };
    const rawBest = typeof data.bestmove === 'string' ? data.bestmove : '';
    const uciToken = rawBest.replace(/^bestmove\s+/i, '').split(/\s+/)[0] ?? '';
    const parsed = parseUciMove(state, uciToken);
    if (data.success && parsed) {
      const evalText =
        typeof data.mate === 'number'
          ? `Mate en ${Math.abs(data.mate)}`
          : typeof data.evaluation === 'number'
            ? `${data.evaluation >= 0 ? '+' : ''}${data.evaluation.toFixed(1)}`
            : undefined;
      return { move: parsed, evalText, source: 'stockfish' };
    }
  } catch {
    // Offline fallback below
  } finally {
    clearTimeout(timer);
  }

  const fallback = chooseBotMove(state, 'hard');
  return fallback ? { move: fallback, evalText: 'Local', source: 'local' } : null;
}

export function encodeChessChallenge(fen: string, fromName: string): string {
  const safeName = fromName.replace(/[|\n\r]/g, ' ').trim().slice(0, 20) || 'Amigo';
  return `PCHG|${safeName}|${fen}`;
}

export function decodeChessChallenge(raw: string): { fen: string; fromName: string } | null {
  const match = raw.match(/PCHG\|([^|\n\r]{1,24})\|([^\n\r]+)/);
  if (!match) return null;
  const fromName = match[1].trim() || 'Rival';
  const fen = match[2].trim();
  const parts = fen.split(/\s+/);
  if (parts.length < 2 || parts[0].split('/').length !== 8) return null;
  return { fromName, fen };
}

export const POUCHESS_PUZZLES: PouchessPuzzle[] = [
  {
    id: 'pz_backrank_1',
    title: 'Mate en el pasillo',
    hint: 'Sube la torre hasta la última fila.',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
  },
  {
    id: 'pz_queen_kiss',
    title: 'El beso de la dama',
    hint: 'Protegida por tu rey, acércate justo delante del rey negro.',
    fen: '7k/3Q4/6K1/8/8/8/8/8 w - - 0 1',
  },
  {
    id: 'pz_smothered_1',
    title: 'Mate de la coz',
    hint: 'El rey rival está encerrado; salta con el caballo a f7.',
    fen: '6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1',
  },
  {
    id: 'pz_bishop_queen',
    title: 'Batería diagonal',
    hint: 'Remata con la dama en g7 apoyada por tu alfil.',
    fen: '5rk1/5ppp/8/8/3Q4/8/1B6/6K1 w - - 0 1',
  },
  {
    id: 'pz_double_rook',
    title: 'Escalera real',
    hint: 'La torre corta la séptima; la otra da el golpe en la octava.',
    fen: '3k4/R7/8/8/8/8/1R6/6K1 w - - 0 1',
  },
  {
    id: 'pz_knight_queen',
    title: 'Salto coordinado',
    hint: 'La dama captura en h7 protegida por el caballo de g5.',
    fen: '5rk1/5ppp/8/6N1/7Q/8/5PPP/6K1 w - - 0 1',
  },
  {
    id: 'pz_arabian',
    title: 'Mate árabe',
    hint: 'Torre y caballo acorralan al rey en la esquina.',
    fen: '7k/3R4/5N2/8/8/8/8/6K1 w - - 0 1',
  },
  {
    id: 'pz_corner_queen',
    title: 'Golpe al punto débil',
    hint: 'Ataca g7 con la dama apoyada por tu alfil en b2.',
    fen: '6k1/5ppp/8/8/8/6Q1/1B6/6K1 w - - 0 1',
  },
  {
    id: 'pz_epaulette',
    title: 'Pinza real',
    hint: 'El rey rival está bloqueado a ambos lados por sus torres; remata en e6.',
    fen: '3rkr2/8/8/8/2Q5/8/8/4K3 w - - 0 1',
  },
  {
    id: 'pz_opera_like',
    title: 'Mate de la ópera',
    hint: 'Tu torre captura en d8 apoyada por el alfil.',
    fen: '3rk3/5ppp/8/6B1/8/8/5PPP/3R2K1 w - - 0 1',
  },
  {
    id: 'pz_rook_bishop',
    title: 'Pasillo sellado',
    hint: 'Sube la torre hasta e8 para rematar al rey encerrado.',
    fen: '6k1/5ppp/8/2B5/8/8/5PPP/4R1K1 w - - 0 1',
  },
  {
    id: 'pz_queen_corner',
    title: 'Cierre en g7',
    hint: 'Tu rey vigila el escape; entra con la dama justo frente al rey.',
    fen: '6k1/8/6K1/8/8/7Q/8/8 w - - 0 1',
  },
];
