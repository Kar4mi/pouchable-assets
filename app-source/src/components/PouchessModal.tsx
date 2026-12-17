import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Bot,
  CheckCircle2,
  Crown,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Timer,
  Undo2,
  Users,
  X,
} from 'lucide-react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { usePouchStore } from '../store/usePouchStore';
import { Palette, Radii, Space } from '../theme/tokens';
import {
  applyMove,
  ChessMove,
  ChessState,
  chooseBotMove,
  findKing,
  getGameStatus,
  getLegalMoves,
  INITIAL_FEN,
  loadFen,
  PIECE_GLYPHS,
  POUCHESS_PUZZLES,
} from '../utils/chessEngine';
import { hapticImpact, hapticNotify, hapticSelection } from '../utils/haptics';

interface Props {
  visible: boolean;
  onClose: () => void;
}

type Mode = 'puzzle' | 'bot' | 'local';

export const PouchessModal: React.FC<Props> = ({ visible, onClose }) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const theme = useAppTheme();
  const { sheetAnimatedStyle, dragHandlers, handleScrollEndDrag } = useSwipeDownSheet(visible, onClose);

  const pouchessStats = usePouchStore((st) => st.pouchessStats);
  const recordPouchessPuzzleSolved = usePouchStore((st) => st.recordPouchessPuzzleSolved);
  const recordPouchessBotWin = usePouchStore((st) => st.recordPouchessBotWin);

  const [mode, setMode] = useState<Mode>('puzzle');
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const [botDiff, setBotDiff] = useState<'easy' | 'medium'>('easy');
  const [showHint, setShowHint] = useState(false);

  const [gameState, setGameState] = useState<ChessState>(() => loadFen(POUCHESS_PUZZLES[0].fen));
  const [stateStack, setStateStack] = useState<ChessState[]>([]);
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [puzzleResult, setPuzzleResult] = useState<'idle' | 'solved' | 'wrong'>('idle');
  const [botThinking, setBotThinking] = useState(false);
  const [cravingSecsLeft, setCravingSecsLeft] = useState(180);

  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const puzzle = POUCHESS_PUZZLES[puzzleIndex] ?? POUCHESS_PUZZLES[0];

  // 3-minute craving wave timer while modal is open
  useEffect(() => {
    if (!visible) return;
    setCravingSecsLeft(180);
    const id = setInterval(() => {
      setCravingSecsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [visible]);

  useEffect(() => {
    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, []);

  const resetBoard = (nextMode: Mode, nextPuzzleIdx = puzzleIndex) => {
    if (botTimerRef.current) clearTimeout(botTimerRef.current);
    setBotThinking(false);
    setSelectedSq(null);
    setStateStack([]);
    setPuzzleResult('idle');
    setShowHint(false);
    if (nextMode === 'puzzle') {
      const p = POUCHESS_PUZZLES[nextPuzzleIdx] ?? POUCHESS_PUZZLES[0];
      setGameState(loadFen(p.fen));
    } else {
      setGameState(loadFen(INITIAL_FEN));
    }
  };

  const switchMode = (nextMode: Mode) => {
    hapticSelection();
    setMode(nextMode);
    resetBoard(nextMode);
  };

  const boardSize = Math.min(width - Space.lg * 2, 344);
  const sqSize = Math.floor(boardSize / 8);
  const exactBoardSize = sqSize * 8;

  const status = useMemo(() => getGameStatus(gameState), [gameState]);
  const checkedKingSq = useMemo(
    () => (status === 'check' || status === 'checkmate' ? findKing(gameState.board, gameState.turn) : -1),
    [status, gameState]
  );
  const legalFromSelected = useMemo(
    () => (selectedSq !== null ? getLegalMoves(gameState, selectedSq) : []),
    [gameState, selectedSq]
  );
  const targetSquares = useMemo(
    () => new Set(legalFromSelected.map((m) => m.to)),
    [legalFromSelected]
  );
  const lastMove = gameState.history[gameState.history.length - 1] ?? null;

  const triggerBotTurn = (afterPlayerState: ChessState) => {
    setBotThinking(true);
    botTimerRef.current = setTimeout(() => {
      const botMove = chooseBotMove(afterPlayerState, botDiff);
      if (botMove) {
        const next = applyMove(afterPlayerState, botMove);
        setStateStack((prev) => [...prev, afterPlayerState]);
        setGameState(next);
        hapticImpact(Haptics.ImpactFeedbackStyle.Light);
        const st = getGameStatus(next);
        if (st === 'checkmate') {
          hapticNotify(Haptics.NotificationFeedbackType.Warning);
        }
      }
      setBotThinking(false);
    }, 280);
  };

  const handleSquarePress = (sq: number) => {
    if (botThinking) return;
    if (mode === 'puzzle' && puzzleResult === 'solved') return;
    if (status === 'checkmate' || status === 'stalemate') return;
    if (mode === 'bot' && gameState.turn === 'b') return;

    const clickedPiece = gameState.board[sq];

    if (selectedSq !== null && targetSquares.has(sq)) {
      const chosenMove: ChessMove | undefined = legalFromSelected.find((m) => m.to === sq);
      if (!chosenMove) return;
      const next = applyMove(gameState, chosenMove);
      setSelectedSq(null);

      if (mode === 'puzzle') {
        const nextStatus = getGameStatus(next);
        if (nextStatus === 'checkmate') {
          setStateStack((prev) => [...prev, gameState]);
          setGameState(next);
          setPuzzleResult('solved');
          recordPouchessPuzzleSolved(puzzle.id);
          hapticNotify(Haptics.NotificationFeedbackType.Success);
        } else {
          setPuzzleResult('wrong');
          hapticNotify(Haptics.NotificationFeedbackType.Warning);
        }
        return;
      }

      setStateStack((prev) => [...prev, gameState]);
      setGameState(next);
      hapticImpact(Haptics.ImpactFeedbackStyle.Light);

      const nextStatus = getGameStatus(next);
      if (nextStatus === 'checkmate') {
        hapticNotify(Haptics.NotificationFeedbackType.Success);
        if (mode === 'bot') recordPouchessBotWin();
        return;
      }
      if (mode === 'bot' && nextStatus !== 'stalemate') {
        triggerBotTurn(next);
      }
      return;
    }

    if (clickedPiece && clickedPiece.color === gameState.turn) {
      hapticSelection();
      setSelectedSq(sq === selectedSq ? null : sq);
      if (puzzleResult === 'wrong') setPuzzleResult('idle');
    } else {
      setSelectedSq(null);
    }
  };

  const handleUndo = () => {
    if (stateStack.length === 0 || botThinking) return;
    hapticSelection();
    if (mode === 'bot' && stateStack.length >= 2 && gameState.turn === 'w') {
      const prev = stateStack[stateStack.length - 2];
      setStateStack((s) => s.slice(0, -2));
      setGameState(prev);
    } else {
      const prev = stateStack[stateStack.length - 1];
      setStateStack((s) => s.slice(0, -1));
      setGameState(prev);
    }
    setSelectedSq(null);
    setPuzzleResult('idle');
  };

  const nextPuzzle = () => {
    hapticSelection();
    const nextIdx = (puzzleIndex + 1) % POUCHESS_PUZZLES.length;
    setPuzzleIndex(nextIdx);
    resetBoard('puzzle', nextIdx);
  };

  const mins = Math.floor(cravingSecsLeft / 60);
  const secs = cravingSecsLeft % 60;
  const waveClock = `${mins}:${String(secs).padStart(2, '0')}`;

  const lightSq = theme.isLight ? '#EDEFF4' : '#2A3140';
  const darkSq = theme.isLight ? '#C9D2E0' : '#181C26';

  const statusText = useMemo(() => {
    if (mode === 'puzzle') {
      if (puzzleResult === 'solved') return '¡Mate! +1 antojo superado registrado';
      if (puzzleResult === 'wrong') return 'Esa jugada no es mate en 1. Prueba otra';
      return `${puzzle.title} · Juegan blancas`;
    }
    if (status === 'checkmate') {
      const winner = gameState.turn === 'w' ? 'Negras' : 'Blancas';
      return `Jaque mate · Ganan ${winner}`;
    }
    if (status === 'stalemate') return 'Tablas por ahogado';
    if (botThinking) return 'Bot pensando...';
    if (status === 'check') return `Jaque · Turno ${gameState.turn === 'w' ? 'Blancas' : 'Negras'}`;
    return `Turno: ${gameState.turn === 'w' ? 'Blancas' : 'Negras'}`;
  }, [mode, puzzleResult, puzzle.title, status, gameState.turn, botThinking]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View
          style={[
            s.sheet,
            {
              backgroundColor: theme.surfaceTint,
              borderColor: theme.hairlineStrong,
              paddingBottom: Math.max(insets.bottom, Space.lg),
            },
            sheetAnimatedStyle,
          ]}
        >
          <View {...dragHandlers}>
            <View style={[s.grabber, { backgroundColor: theme.hairlineStrong }]} />
            <View style={s.head}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Crown size={15} color={theme.accent} />
                  <Text style={[s.eyebrow, { color: theme.accent }]}>POUCHESS · VENCE EL ANTOJO</Text>
                </View>
                <Text style={[s.title, { color: theme.textPrimary }]}>Ajedrez anti-antojo</Text>
              </View>
              <View style={[s.wavePill, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                <Timer size={12} color={theme.accent} />
                <Text style={[s.waveTxt, { color: theme.accent }]}>{waveClock}</Text>
              </View>
              <Pressable onPress={onClose} style={[s.closeBtn, { backgroundColor: theme.surface2 }]} hitSlop={8}>
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          <View style={[s.modeBar, { backgroundColor: theme.surface2 }]}>
            {([
              { id: 'puzzle' as const, label: 'Reto antojo', Icon: Sparkles },
              { id: 'bot' as const, label: 'Vs. Bot', Icon: Bot },
              { id: 'local' as const, label: '2 Jugadores', Icon: Users },
            ]).map((item) => {
              const active = mode === item.id;
              const Icon = item.Icon;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => switchMode(item.id)}
                  style={[s.modeBtn, active && { backgroundColor: theme.accent }]}
                >
                  <Icon size={13} color={active ? theme.textOnAccent : theme.textSecondary} />
                  <Text style={[s.modeTxt, { color: active ? theme.textOnAccent : theme.textSecondary }, active && { fontWeight: '700' }]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ alignItems: 'center', paddingBottom: 14 }}
            onScrollEndDrag={handleScrollEndDrag}
          >
            <View style={[s.statusBar, { width: exactBoardSize, backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
              <Text
                style={[
                  s.statusTxt,
                  {
                    color:
                      puzzleResult === 'solved' || status === 'checkmate'
                        ? theme.accent
                        : puzzleResult === 'wrong' || status === 'check'
                          ? Palette.amber
                          : theme.textPrimary,
                  },
                ]}
                numberOfLines={1}
              >
                {statusText}
              </Text>
              {mode === 'puzzle' && (
                <Text style={[s.puzzleNum, { color: theme.textMuted }]}>
                  {puzzleIndex + 1}/{POUCHESS_PUZZLES.length}
                </Text>
              )}
            </View>

            {/* 8x8 Chess Board */}
            <View
              style={[
                s.boardFrame,
                {
                  width: exactBoardSize + 4,
                  height: exactBoardSize + 4,
                  borderColor: theme.hairlineStrong,
                  backgroundColor: theme.surface2,
                },
              ]}
            >
              {Array.from({ length: 8 }, (_, r) => (
                <View key={r} style={{ flexDirection: 'row' }}>
                  {Array.from({ length: 8 }, (_, c) => {
                    const sq = r * 8 + c;
                    const isLight = (r + c) % 2 === 0;
                    const piece = gameState.board[sq];
                    const isSelected = selectedSq === sq;
                    const isTarget = targetSquares.has(sq);
                    const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
                    const isCheckSq = checkedKingSq === sq;

                    let bg = isLight ? lightSq : darkSq;
                    if (isLast) bg = isLight ? '#48655E' : '#26423B';
                    if (isSelected) bg = theme.accent;
                    if (isCheckSq) bg = Palette.crimson;

                    const pieceColor = piece
                      ? piece.color === 'w'
                        ? '#FFFFFF'
                        : '#0D1017'
                      : '#FFFFFF';

                    return (
                      <Pressable
                        key={sq}
                        onPress={() => handleSquarePress(sq)}
                        style={[
                          s.square,
                          { width: sqSize, height: sqSize, backgroundColor: bg },
                        ]}
                      >
                        {piece ? (
                          <Text
                            style={[
                              s.pieceTxt,
                              {
                                fontSize: Math.round(sqSize * 0.68),
                                color: isSelected ? theme.textOnAccent : pieceColor,
                                textShadowColor:
                                  piece.color === 'w' ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.28)',
                                textShadowOffset: { width: 0, height: 1 },
                                textShadowRadius: 2,
                              },
                            ]}
                          >
                            {PIECE_GLYPHS[piece.color][piece.type]}
                          </Text>
                        ) : null}

                        {isTarget && !piece && (
                          <View style={[s.moveDot, { backgroundColor: theme.accent }]} />
                        )}
                        {isTarget && piece && (
                          <View style={[s.captureRing, { borderColor: theme.accent }]} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* Controls below board */}
            <View style={[s.controlsRow, { width: exactBoardSize }]}>
              {mode === 'puzzle' ? (
                <>
                  <Pressable
                    onPress={() => { hapticSelection(); setShowHint((v) => !v); }}
                    style={[s.ctrlBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
                  >
                    <Lightbulb size={15} color={Palette.amber} />
                    <Text style={[s.ctrlTxt, { color: theme.textPrimary }]}>Pista</Text>
                  </Pressable>
                  <Pressable
                    onPress={nextPuzzle}
                    style={[
                      s.ctrlBtn,
                      {
                        flex: 1,
                        backgroundColor: puzzleResult === 'solved' ? theme.accent : theme.surface2,
                        borderColor: puzzleResult === 'solved' ? theme.accent : theme.hairline,
                      },
                    ]}
                  >
                    {puzzleResult === 'solved' && <CheckCircle2 size={15} color={theme.textOnAccent} />}
                    <Text style={[s.ctrlTxt, { color: puzzleResult === 'solved' ? theme.textOnAccent : theme.textPrimary }]}>
                      {puzzleResult === 'solved' ? 'Siguiente reto' : 'Cambiar reto'}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  {mode === 'bot' && (
                    <Pressable
                      onPress={() => {
                        hapticSelection();
                        const next = botDiff === 'easy' ? 'medium' : 'easy';
                        setBotDiff(next);
                      }}
                      style={[s.ctrlBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
                    >
                      <Bot size={15} color={theme.accent} />
                      <Text style={[s.ctrlTxt, { color: theme.textPrimary }]}>
                        {botDiff === 'easy' ? 'Nivel: Fácil' : 'Nivel: Medio'}
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={handleUndo}
                    disabled={stateStack.length === 0}
                    style={[s.ctrlBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline, opacity: stateStack.length === 0 ? 0.45 : 1 }]}
                  >
                    <Undo2 size={15} color={theme.textPrimary} />
                    <Text style={[s.ctrlTxt, { color: theme.textPrimary }]}>Deshacer</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => { hapticSelection(); resetBoard(mode); }}
                    style={[s.ctrlBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
                  >
                    <RotateCcw size={15} color={theme.textPrimary} />
                    <Text style={[s.ctrlTxt, { color: theme.textPrimary }]}>Reiniciar</Text>
                  </Pressable>
                </>
              )}
            </View>

            {mode === 'puzzle' && showHint && (
              <View style={[s.hintBox, { width: exactBoardSize, backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                <Text style={[s.hintTxt, { color: theme.textPrimary }]}>{puzzle.hint}</Text>
              </View>
            )}

            <Text style={[s.statsFoot, { color: theme.textMuted }]}>
              {pouchessStats.puzzlesSolved} retos superados · {pouchessStats.botWins} victorias vs. Bot · Un pico de antojo dura ~3 min
            </Text>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5, 6, 9, 0.82)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    height: '92%',
  },
  grabber: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: Space.sm },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 21, fontWeight: '800', letterSpacing: -0.4, marginTop: 1 },
  wavePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: Radii.pill, borderWidth: 1 },
  waveTxt: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  modeBar: { flexDirection: 'row', borderRadius: 14, padding: 4, marginBottom: Space.sm },
  modeBtn: { flex: 1, height: 36, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  modeTxt: { fontSize: 12, fontWeight: '600' },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: Space.sm,
  },
  statusTxt: { fontSize: 13, fontWeight: '700', flex: 1 },
  puzzleNum: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'], marginLeft: 8 },
  boardFrame: { borderWidth: 2, borderRadius: 10, overflow: 'hidden' },
  square: { alignItems: 'center', justifyContent: 'center' },
  pieceTxt: { fontWeight: '600', includeFontPadding: false },
  moveDot: { position: 'absolute', width: 11, height: 11, borderRadius: 6, opacity: 0.85 },
  captureRing: { position: 'absolute', width: '82%', height: '82%', borderRadius: 99, borderWidth: 2.5, opacity: 0.85 },
  controlsRow: { flexDirection: 'row', gap: 8, marginTop: Space.sm },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  ctrlTxt: { fontSize: 13, fontWeight: '700' },
  hintBox: { marginTop: Space.sm, padding: 11, borderRadius: 12, borderWidth: 1 },
  hintTxt: { fontSize: 12.5, lineHeight: 18 },
  statsFoot: { fontSize: 11.5, textAlign: 'center', marginTop: Space.md },
});
