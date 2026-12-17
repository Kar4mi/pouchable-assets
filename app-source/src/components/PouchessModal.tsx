import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeftRight,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  ExternalLink,
  Globe,
  Hash,
  Lightbulb,
  Lock,
  Palette as PaletteIcon,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Timer,
  Undo2,
  Users,
  X,
} from 'lucide-react-native';
import { ProFeatureKey } from '../config/entitlements';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { useT } from '../i18n/translations';
import { usePouchStore } from '../store/usePouchStore';
import { Palette, Radii, Space } from '../theme/tokens';
import {
  applyMove,
  ChessMove,
  ChessState,
  chooseBotMove,
  decodeChessChallenge,
  encodeChessChallenge,
  fetchStockfishMove,
  findKing,
  getGameStatus,
  getLegalMoves,
  getMaterialAdvantage,
  INITIAL_FEN,
  loadFen,
  PieceColor,
  POUCHESS_PUZZLES,
  stateToFen,
} from '../utils/chessEngine';
import { hapticImpact, hapticNotify, hapticSelection } from '../utils/haptics';
import { ChessPieceSvg } from './ChessPiecesSvg';

interface Props {
  visible: boolean;
  isPro?: boolean;
  onRequirePro?: (feature: ProFeatureKey) => void;
  onClose: () => void;
}

type Mode = 'puzzle' | 'bot' | 'local' | 'online';
type BotDifficulty = 'easy' | 'medium' | 'hard' | 'stockfish';
type BoardThemeId = 'emerald' | 'walnut' | 'obsidian';

const BOARD_THEMES: Record<
  BoardThemeId,
  { id: BoardThemeId; label: string; light: string; dark: string; accent: string; pro: boolean }
> = {
  emerald: {
    id: 'emerald',
    label: 'Esmeralda',
    light: '#EEEED2',
    dark: '#52916F',
    accent: '#F6F669',
    pro: false,
  },
  walnut: {
    id: 'walnut',
    label: 'Nogal Pro',
    light: '#F0D9B5',
    dark: '#B58863',
    accent: '#F7EC74',
    pro: true,
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidiana',
    light: '#D8DEE9',
    dark: '#3A465C',
    accent: '#7DD3FC',
    pro: true,
  },
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const PouchessModal: React.FC<Props> = ({
  visible,
  isPro = false,
  onRequirePro,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const theme = useAppTheme();
  const { t } = useT();
  const { sheetAnimatedStyle, dragHandlers, handleScrollEndDrag } = useSwipeDownSheet(visible, onClose);

  const pouchessStats = usePouchStore((st) => st.pouchessStats);
  const userProfile = usePouchStore((st) => st.userProfile);
  const recordPouchessPuzzleSolved = usePouchStore((st) => st.recordPouchessPuzzleSolved);
  const recordPouchessBotWin = usePouchStore((st) => st.recordPouchessBotWin);

  const [mode, setMode] = useState<Mode>('puzzle');
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const [botDiff, setBotDiff] = useState<BotDifficulty>('medium');
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [boardThemeId, setBoardThemeId] = useState<BoardThemeId>('emerald');
  const [showCoords, setShowCoords] = useState(true);
  const [autoFlip, setAutoFlip] = useState(true);
  const [manualFlip, setManualFlip] = useState(false);

  const [showHint, setShowHint] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [stateStack, setStateStack] = useState<ChessState[]>(() => [loadFen(POUCHESS_PUZZLES[0].fen)]);
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [engineBadge, setEngineBadge] = useState<string | null>(null);
  const [puzzleFeedback, setPuzzleFeedback] = useState<string | null>(null);
  const [onlineInput, setOnlineInput] = useState('');
  const [onlinePeerName, setOnlinePeerName] = useState<string | null>(null);

  const aiReqIdRef = useRef(0);
  const recordedResultRef = useRef(false);

  const gameState = stateStack[stateStack.length - 1];
  const currentPuzzle = POUCHESS_PUZZLES[puzzleIndex % POUCHESS_PUZZLES.length];
  const boardTheme = BOARD_THEMES[boardThemeId];

  // Fallback safely if user downgraded Pro while on a Pro setting
  useEffect(() => {
    if (!isPro && boardTheme.pro) {
      setBoardThemeId('emerald');
    }
    if (!isPro && botDiff === 'stockfish') {
      setBotDiff('hard');
    }
  }, [isPro, boardTheme.pro, botDiff]);

  // Anti-craving timer while modal is open
  useEffect(() => {
    if (!visible) {
      aiReqIdRef.current += 1;
      setBotThinking(false);
      return;
    }
    setElapsed(0);
    const id = setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => clearInterval(id);
  }, [visible]);

  const startFreshMode = (
    nextMode: Mode,
    nextPuzzleIdx = puzzleIndex,
    nextPlayerColor = playerColor
  ) => {
    aiReqIdRef.current += 1;
    recordedResultRef.current = false;
    setBotThinking(false);
    setEngineBadge(null);
    setPuzzleFeedback(null);
    setSelectedSq(null);
    setShowHint(false);
    setManualFlip(false);

    if (nextMode === 'puzzle') {
      const puz = POUCHESS_PUZZLES[nextPuzzleIdx % POUCHESS_PUZZLES.length];
      setStateStack([loadFen(puz.fen)]);
    } else {
      setStateStack([loadFen(INITIAL_FEN)]);
    }
    void nextPlayerColor;
  };

  const handleSelectMode = (nextMode: Mode) => {
    hapticSelection();
    setMode(nextMode);
    setOnlinePeerName(null);
    startFreshMode(nextMode);
  };

  const handleReset = () => {
    hapticSelection();
    setOnlinePeerName(null);
    startFreshMode(mode);
  };

  const handleUndo = () => {
    if (stateStack.length <= 1 || botThinking) return;
    hapticSelection();
    aiReqIdRef.current += 1;
    recordedResultRef.current = false;
    setSelectedSq(null);
    setPuzzleFeedback(null);
    // In bot mode, pop both bot reply + player move if available so turn returns to player
    const popCount = mode === 'bot' && stateStack.length >= 3 ? 2 : 1;
    setStateStack((prev) => prev.slice(0, Math.max(1, prev.length - popCount)));
  };

  const handleSwitchPuzzle = (delta: number) => {
    hapticSelection();
    const nextIdx = (puzzleIndex + delta + POUCHESS_PUZZLES.length) % POUCHESS_PUZZLES.length;
    setPuzzleIndex(nextIdx);
    startFreshMode('puzzle', nextIdx);
  };

  const status = useMemo(() => getGameStatus(gameState), [gameState]);
  const lastMove = gameState.history.length > 0 ? gameState.history[gameState.history.length - 1] : null;

  const legalMovesForSelected = useMemo(() => {
    if (selectedSq === null) return [];
    return getLegalMoves(gameState, selectedSq);
  }, [gameState, selectedSq]);

  const legalTargetMap = useMemo(() => {
    const map = new Map<number, ChessMove>();
    for (const m of legalMovesForSelected) {
      // Prefer queen promotion by default if multiple promotions exist for quick play
      const existing = map.get(m.to);
      if (!existing || m.promotion === 'q') {
        map.set(m.to, m);
      }
    }
    return map;
  }, [legalMovesForSelected]);

  const checkKingSq = useMemo(() => {
    if (status === 'check' || status === 'checkmate') {
      return findKing(gameState.board, gameState.turn);
    }
    return -1;
  }, [gameState.board, gameState.turn, status]);

  const material = useMemo(() => getMaterialAdvantage(gameState.board), [gameState.board]);

  const isFlipped = useMemo(() => {
    let baseFlip = false;
    if (mode === 'bot') {
      baseFlip = playerColor === 'b';
    } else if (mode === 'local' && autoFlip) {
      baseFlip = gameState.turn === 'b';
    }
    return manualFlip ? !baseFlip : baseFlip;
  }, [mode, playerColor, autoFlip, gameState.turn, manualFlip]);

  // Bot turn execution (supports local alpha-beta AND Stockfish depth 14)
  useEffect(() => {
    if (!visible || mode !== 'bot') return;
    if (status === 'checkmate' || status === 'stalemate') return;
    const botColor: PieceColor = playerColor === 'w' ? 'b' : 'w';
    if (gameState.turn !== botColor) return;

    const reqId = ++aiReqIdRef.current;
    setBotThinking(true);

    if (botDiff === 'stockfish') {
      fetchStockfishMove(gameState, 14)
        .then((res) => {
          if (reqId !== aiReqIdRef.current) return;
          if (res?.move) {
            setEngineBadge(
              res.source === 'stockfish'
                ? `Stockfish 14${res.evalText ? ` (${res.evalText})` : ''}`
                : 'Offline · Difícil'
            );
            setStateStack((prev) => [...prev, applyMove(prev[prev.length - 1], res.move)]);
            hapticImpact(Haptics.ImpactFeedbackStyle.Light);
          }
          setBotThinking(false);
        })
        .catch(() => {
          if (reqId !== aiReqIdRef.current) return;
          setBotThinking(false);
        });
      return;
    }

    const timer = setTimeout(() => {
      if (reqId !== aiReqIdRef.current) return;
      const move = chooseBotMove(gameState, botDiff);
      if (move) {
        setStateStack((prev) => [...prev, applyMove(prev[prev.length - 1], move)]);
        hapticImpact(Haptics.ImpactFeedbackStyle.Light);
      }
      setBotThinking(false);
    }, botDiff === 'hard' ? 160 : 280);

    return () => {
      clearTimeout(timer);
    };
  }, [visible, mode, gameState, status, botDiff, playerColor]);

  // Record puzzle solved / bot win once per game
  useEffect(() => {
    if (status !== 'checkmate' || recordedResultRef.current) return;
    if (mode === 'puzzle') {
      recordedResultRef.current = true;
      recordPouchessPuzzleSolved(currentPuzzle.id);
      hapticNotify(Haptics.NotificationFeedbackType.Success);
    } else if (mode === 'bot' && gameState.turn !== playerColor) {
      recordedResultRef.current = true;
      recordPouchessBotWin();
      hapticNotify(Haptics.NotificationFeedbackType.Success);
    }
  }, [status, mode, gameState.turn, playerColor, currentPuzzle.id, recordPouchessPuzzleSolved, recordPouchessBotWin]);

  const handleSquarePress = (sq: number) => {
    if (botThinking) return;
    if (status === 'checkmate' || status === 'stalemate') return;
    if (mode === 'bot' && gameState.turn !== playerColor) return;

    const targetMove = legalTargetMap.get(sq);
    if (targetMove) {
      const next = applyMove(gameState, targetMove);
      const nextStatus = getGameStatus(next);
      setSelectedSq(null);

      if (mode === 'puzzle') {
        if (nextStatus === 'checkmate') {
          setPuzzleFeedback(null);
          setStateStack((prev) => [...prev, next]);
          hapticNotify(Haptics.NotificationFeedbackType.Success);
        } else {
          // Mate-in-1 puzzle: keep board interactive so user can retry immediately or see feedback
          setPuzzleFeedback('Casi: busca el jaque mate en 1 jugada.');
          setStateStack((prev) => [...prev, next]);
          hapticNotify(Haptics.NotificationFeedbackType.Warning);
        }
        return;
      }

      setStateStack((prev) => [...prev, next]);
      hapticImpact(
        nextStatus === 'check' || nextStatus === 'checkmate'
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Light
      );
      return;
    }

    const piece = gameState.board[sq];
    if (piece && piece.color === gameState.turn) {
      hapticSelection();
      setSelectedSq((prev) => (prev === sq ? null : sq));
    } else {
      setSelectedSq(null);
    }
  };

  const handleShareOnlineChallenge = async () => {
    hapticSelection();
    const myName = userProfile.displayName?.trim() || 'Jugador';
    const token = encodeChessChallenge(stateToFen(gameState), myName);
    try {
      await Share.share({
        message: `Te reto en Pouchess (Pouchable). Copia este código y pégalo en Pouchess → Online:\n\n${token}`,
      });
    } catch {
      // cancelled
    }
  };

  const handleLoadOnlineCode = () => {
    const raw = onlineInput.trim();
    if (!raw) return;
    const decoded = decodeChessChallenge(raw);
    if (decoded) {
      aiReqIdRef.current += 1;
      recordedResultRef.current = false;
      setBotThinking(false);
      setSelectedSq(null);
      setOnlinePeerName(decoded.fromName);
      setStateStack([loadFen(decoded.fen)]);
      setOnlineInput('');
      hapticNotify(Haptics.NotificationFeedbackType.Success);
      return;
    }
    // Also accept raw FEN string gracefully
    if (raw.includes('/')) {
      try {
        const fenState = loadFen(raw);
        aiReqIdRef.current += 1;
        recordedResultRef.current = false;
        setBotThinking(false);
        setSelectedSq(null);
        setOnlinePeerName('Rival externo');
        setStateStack([fenState]);
        setOnlineInput('');
        hapticNotify(Haptics.NotificationFeedbackType.Success);
        return;
      } catch {
        // fall through
      }
    }
    hapticNotify(Haptics.NotificationFeedbackType.Error);
    Alert.alert('Código no válido', 'Pega el código completo que empieza por PCHG| o un FEN válido.');
  };

  const boardSide = Math.min(width - Space.lg * 2, 368);
  const sqSize = Math.floor(boardSide / 8);
  const actualBoardSide = sqSize * 8;
  const pieceSize = Math.round(sqSize * 0.84);

  const topColor: PieceColor = isFlipped ? 'w' : 'b';
  const bottomColor: PieceColor = isFlipped ? 'b' : 'w';
  const topLabel =
    mode === 'bot'
      ? playerColor === topColor
        ? userProfile.displayName || 'Tú'
        : botDiff === 'stockfish'
        ? 'Stockfish 14'
        : `Bot (${botDiff})`
      : mode === 'online' && onlinePeerName
      ? `${onlinePeerName} (${topColor === 'w' ? 'Blancas' : 'Negras'})`
      : topColor === 'w'
      ? 'Blancas'
      : 'Negras';
  const bottomLabel =
    mode === 'bot'
      ? playerColor === bottomColor
        ? userProfile.displayName || 'Tú'
        : botDiff === 'stockfish'
        ? 'Stockfish 14'
        : `Bot (${botDiff})`
      : bottomColor === 'w'
      ? 'Blancas'
      : 'Negras';

  const turnText = useMemo(() => {
    if (status === 'checkmate') {
      const winner = gameState.turn === 'w' ? 'Negras' : 'Blancas';
      return mode === 'puzzle'
        ? '¡Jaque mate! Puzzle superado.'
        : `¡Jaque mate! Ganan ${winner}.`;
    }
    if (status === 'stalemate') return 'Tablas por rey ahogado.';
    if (botThinking) {
      return botDiff === 'stockfish' ? 'Stockfish calculando…' : 'Bot pensando…';
    }
    const side = gameState.turn === 'w' ? 'Blancas' : 'Negras';
    return status === 'check' ? `Jaque · Mueve ${side}` : `Turno: ${side}`;
  }, [status, gameState.turn, botThinking, botDiff, mode]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Animated.View
          style={[
            s.sheet,
            { backgroundColor: Palette.surface1, borderColor: theme.hairlineStrong },
            sheetAnimatedStyle,
          ]}
        >
          {/* Header */}
          <View {...dragHandlers} style={s.header}>
            <View style={s.grabberRow}>
              <View style={[s.grabber, { backgroundColor: theme.hairlineStrong }]} />
            </View>
            <View style={s.headerRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={[s.logoBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                  <Crown size={18} color={theme.accent} strokeWidth={2.3} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.title, { color: theme.textPrimary }]} numberOfLines={1}>
                    {t('pouchess.title')}
                  </Text>
                  <Text style={[s.sub, { color: theme.textSecondary }]} numberOfLines={1}>
                    {pouchessStats.puzzlesSolved} puzzles · {pouchessStats.botWins} victorias
                  </Text>
                </View>
              </View>

              <View style={[s.timerPill, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                <Timer size={13} color={theme.accent} />
                <Text style={[s.timerTxt, { color: theme.textPrimary }]}>{formatTimer(elapsed)}</Text>
              </View>

              <Pressable
                onPress={onClose}
                style={[s.closeBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
                hitSlop={10}
              >
                <X size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onScrollEndDrag={handleScrollEndDrag}
            contentContainerStyle={{
              paddingHorizontal: Space.lg,
              paddingBottom: insets.bottom + Space.xl,
            }}
          >
            {/* Mode Switcher */}
            <View style={[s.modeBar, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
              {(
                [
                  { id: 'puzzle' as Mode, label: t('pouchess.modePuzzle'), Icon: Sparkles },
                  { id: 'bot' as Mode, label: t('pouchess.modeBot'), Icon: Bot },
                  { id: 'local' as Mode, label: t('pouchess.mode2p'), Icon: Users },
                  { id: 'online' as Mode, label: t('pouchess.modeOnline'), Icon: Globe },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = mode === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => handleSelectMode(id)}
                    style={[
                      s.modeBtn,
                      active && { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder, borderWidth: 1 },
                    ]}
                  >
                    <Icon size={13} color={active ? theme.accent : theme.textSecondary} />
                    <Text
                      style={[
                        s.modeTxt,
                        { color: active ? theme.accent : theme.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Mode-Specific Controls */}
            {mode === 'puzzle' && (
              <View style={[s.infoCard, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                <View style={s.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.puzzleTitle, { color: theme.textPrimary }]}>
                      #{puzzleIndex + 1}/{POUCHESS_PUZZLES.length} · {currentPuzzle.title}
                    </Text>
                    <Text style={[s.puzzleHint, { color: showHint ? theme.accent : theme.textSecondary }]}>
                      {showHint ? currentPuzzle.hint : 'Encuentra el jaque mate en 1 jugada.'}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Pressable
                      onPress={() => handleSwitchPuzzle(-1)}
                      style={[s.miniIconBtn, { backgroundColor: Palette.surface1, borderColor: theme.hairline }]}
                    >
                      <ChevronLeft size={16} color={theme.textPrimary} />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        hapticSelection();
                        setShowHint((v) => !v);
                      }}
                      style={[
                        s.miniBtn,
                        {
                          backgroundColor: showHint ? theme.accentSoft : Palette.surface1,
                          borderColor: showHint ? theme.accentBorder : theme.hairline,
                        },
                      ]}
                    >
                      <Lightbulb size={13} color={showHint ? theme.accent : theme.textSecondary} />
                      <Text style={[s.miniBtnTxt, { color: showHint ? theme.accent : theme.textPrimary }]}>
                        {t('pouchess.hint')}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleSwitchPuzzle(1)}
                      style={[s.miniIconBtn, { backgroundColor: Palette.surface1, borderColor: theme.hairline }]}
                    >
                      <ChevronRight size={16} color={theme.textPrimary} />
                    </Pressable>
                  </View>
                </View>
                {puzzleFeedback && status !== 'checkmate' && (
                  <Text style={[s.feedbackTxt, { color: Palette.amber }]}>{puzzleFeedback}</Text>
                )}
              </View>
            )}

            {mode === 'bot' && (
              <View style={[s.infoCard, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {(
                    [
                      { id: 'easy' as BotDifficulty, label: 'Fácil', pro: false },
                      { id: 'medium' as BotDifficulty, label: 'Medio', pro: false },
                      { id: 'hard' as BotDifficulty, label: 'Difícil', pro: false },
                      { id: 'stockfish' as BotDifficulty, label: 'Imposible · Stockfish', pro: true },
                    ] as const
                  ).map((d) => {
                    const active = botDiff === d.id;
                    const locked = d.pro && !isPro;
                    return (
                      <Pressable
                        key={d.id}
                        onPress={() => {
                          hapticSelection();
                          if (locked) {
                            onRequirePro?.('pouchess_pro');
                            return;
                          }
                          setBotDiff(d.id);
                          setEngineBadge(null);
                        }}
                        style={[
                          s.chip,
                          {
                            backgroundColor: active ? theme.accentSoft : Palette.surface1,
                            borderColor: active ? theme.accentBorder : theme.hairline,
                          },
                        ]}
                      >
                        {locked ? (
                          <Lock size={11} color={Palette.amber} />
                        ) : d.pro ? (
                          <Crown size={11} color={active ? theme.accent : Palette.amber} />
                        ) : null}
                        <Text
                          style={[
                            s.chipTxt,
                            { color: active ? theme.accent : theme.textPrimary },
                          ]}
                        >
                          {d.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={[s.rowBetween, { marginTop: 8 }]}>
                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      const nextColor: PieceColor = playerColor === 'w' ? 'b' : 'w';
                      setPlayerColor(nextColor);
                      startFreshMode('bot', puzzleIndex, nextColor);
                    }}
                    style={[s.miniBtn, { backgroundColor: Palette.surface1, borderColor: theme.hairline }]}
                  >
                    <ArrowLeftRight size={12} color={theme.accent} />
                    <Text style={[s.miniBtnTxt, { color: theme.textPrimary }]}>
                      Jugar: {playerColor === 'w' ? 'Blancas' : 'Negras'}
                    </Text>
                  </Pressable>
                  {engineBadge && (
                    <Text style={[s.evalBadge, { color: theme.accent }]}>{engineBadge}</Text>
                  )}
                </View>
              </View>
            )}

            {mode === 'local' && (
              <View style={[s.infoCard, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                <View style={s.rowBetween}>
                  <Text style={[s.puzzleHint, { color: theme.textSecondary, flex: 1 }]}>
                    2 jugadores en el mismo dispositivo.
                  </Text>
                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      setAutoFlip((v) => !v);
                    }}
                    style={[
                      s.miniBtn,
                      {
                        backgroundColor: autoFlip ? theme.accentSoft : Palette.surface1,
                        borderColor: autoFlip ? theme.accentBorder : theme.hairline,
                      },
                    ]}
                  >
                    <RefreshCw size={12} color={autoFlip ? theme.accent : theme.textSecondary} />
                    <Text style={[s.miniBtnTxt, { color: autoFlip ? theme.accent : theme.textPrimary }]}>
                      {t('pouchess.autoFlip')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {mode === 'online' && (
              <View style={[s.infoCard, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}>
                <Text style={[s.puzzleTitle, { color: theme.textPrimary }]}>
                  Online por turnos o en vivo
                </Text>
                <Text style={[s.puzzleHint, { color: theme.textSecondary, marginBottom: 8 }]}>
                  Mueve en el tablero y envía el código a tu amigo, o juega en vivo vía Lichess.
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                  <Pressable
                    onPress={handleShareOnlineChallenge}
                    style={[s.actionChip, { flex: 1, backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
                  >
                    <Send size={13} color={theme.accent} />
                    <Text style={[s.chipTxt, { color: theme.accent }]}>Enviar jugada</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      hapticSelection();
                      Linking.openURL('https://lichess.org/setup/friend');
                    }}
                    style={[s.actionChip, { flex: 1, backgroundColor: Palette.surface1, borderColor: theme.hairline }]}
                  >
                    <ExternalLink size={13} color={theme.textPrimary} />
                    <Text style={[s.chipTxt, { color: theme.textPrimary }]}>En vivo (Lichess)</Text>
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TextInput
                    value={onlineInput}
                    onChangeText={setOnlineInput}
                    placeholder="Pega código PCHG|... del rival"
                    placeholderTextColor={theme.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      s.codeInput,
                      {
                        backgroundColor: Palette.surface1,
                        borderColor: theme.hairline,
                        color: theme.textPrimary,
                      },
                    ]}
                  />
                  <Pressable
                    onPress={handleLoadOnlineCode}
                    style={[s.loadBtn, { backgroundColor: theme.accent }]}
                  >
                    <Text style={s.loadBtnTxt}>Cargar</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Status + Top Player Bar */}
            <View style={[s.playerBar, { width: actualBoardSide, alignSelf: 'center' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
                <View
                  style={[
                    s.colorDot,
                    {
                      backgroundColor: topColor === 'w' ? '#F8FAFC' : '#11161F',
                      borderColor: theme.hairlineStrong,
                    },
                  ]}
                />
                <Text style={[s.playerName, { color: theme.textSecondary }]} numberOfLines={1}>
                  {topLabel}
                </Text>
                {material[topColor] > 0 && (
                  <View style={[s.matPill, { backgroundColor: theme.surface2 }]}>
                    <Text style={[s.matTxt, { color: theme.textPrimary }]}>+{material[topColor]}</Text>
                  </View>
                )}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {botThinking && <ActivityIndicator size="small" color={theme.accent} />}
                <Text
                  style={[
                    s.turnTxt,
                    {
                      color:
                        status === 'checkmate'
                          ? Palette.mint
                          : status === 'check'
                          ? Palette.crimson
                          : theme.accent,
                    },
                  ]}
                >
                  {turnText}
                </Text>
              </View>
            </View>

            {/* Chessboard */}
            <View
              style={[
                s.boardFrame,
                {
                  width: actualBoardSide + 4,
                  height: actualBoardSide + 4,
                  borderColor: theme.hairlineStrong,
                  backgroundColor: theme.surface2,
                },
              ]}
            >
              <View style={{ width: actualBoardSide, height: actualBoardSide, overflow: 'hidden', borderRadius: 6 }}>
                {Array.from({ length: 8 }).map((_, displayRow) => {
                  const r = isFlipped ? 7 - displayRow : displayRow;
                  const rankLabel = String(8 - r);
                  return (
                    <View key={displayRow} style={{ flexDirection: 'row' }}>
                      {Array.from({ length: 8 }).map((__, displayCol) => {
                        const c = isFlipped ? 7 - displayCol : displayCol;
                        const sq = r * 8 + c;
                        const isLight = (r + c) % 2 === 0;
                        const piece = gameState.board[sq];
                        const isSelected = selectedSq === sq;
                        const isLegalTarget = legalTargetMap.has(sq);
                        const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
                        const isCheckSq = checkKingSq === sq;
                        const coordColor = isLight ? boardTheme.dark : boardTheme.light;

                        let bg = isLight ? boardTheme.light : boardTheme.dark;
                        if (isCheckSq) {
                          bg = '#EF4444';
                        } else if (isSelected) {
                          bg = boardTheme.accent;
                        }

                        return (
                          <Pressable
                            key={sq}
                            onPress={() => handleSquarePress(sq)}
                            style={[
                              s.square,
                              {
                                width: sqSize,
                                height: sqSize,
                                backgroundColor: bg,
                              },
                            ]}
                          >
                            {isLast && !isSelected && !isCheckSq && (
                              <View
                                pointerEvents="none"
                                style={[
                                  StyleSheet.absoluteFill,
                                  { backgroundColor: 'rgba(246, 246, 105, 0.34)' },
                                ]}
                              />
                            )}

                            {/* Coordinate labels on left edge & bottom edge */}
                            {showCoords && displayCol === 0 && (
                              <Text style={[s.coordRank, { color: coordColor }]}>{rankLabel}</Text>
                            )}
                            {showCoords && displayRow === 7 && (
                              <Text style={[s.coordFile, { color: coordColor }]}>{FILES[c]}</Text>
                            )}

                            {piece && (
                              <ChessPieceSvg type={piece.type} color={piece.color} size={pieceSize} />
                            )}

                            {/* Legal move hint overlay */}
                            {isLegalTarget && !piece && (
                              <View
                                pointerEvents="none"
                                style={[
                                  s.moveDot,
                                  {
                                    width: sqSize * 0.28,
                                    height: sqSize * 0.28,
                                    borderRadius: sqSize * 0.14,
                                  },
                                ]}
                              />
                            )}
                            {isLegalTarget && piece && (
                              <View
                                pointerEvents="none"
                                style={[
                                  s.captureRing,
                                  {
                                    width: sqSize * 0.88,
                                    height: sqSize * 0.88,
                                    borderRadius: sqSize * 0.44,
                                    borderWidth: Math.max(2.5, sqSize * 0.08),
                                  },
                                ]}
                              />
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Bottom Player Bar */}
            <View style={[s.playerBar, { width: actualBoardSide, alignSelf: 'center', marginTop: 6 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View
                  style={[
                    s.colorDot,
                    {
                      backgroundColor: bottomColor === 'w' ? '#F8FAFC' : '#11161F',
                      borderColor: theme.hairlineStrong,
                    },
                  ]}
                />
                <Text style={[s.playerName, { color: theme.textPrimary, fontWeight: '700' }]} numberOfLines={1}>
                  {bottomLabel}
                </Text>
                {material[bottomColor] > 0 && (
                  <View style={[s.matPill, { backgroundColor: theme.accentSoft }]}>
                    <Text style={[s.matTxt, { color: theme.accent }]}>+{material[bottomColor]}</Text>
                  </View>
                )}
              </View>

              {status === 'checkmate' && mode === 'puzzle' && (
                <Pressable
                  onPress={() => handleSwitchPuzzle(1)}
                  style={[s.nextPuzzleBtn, { backgroundColor: theme.accent }]}
                >
                  <CheckCircle2 size={13} color="#06120E" />
                  <Text style={s.nextPuzzleTxt}>Siguiente</Text>
                </Pressable>
              )}
            </View>

            {/* Quick Action Toolbar */}
            <View style={[s.toolbar, { width: actualBoardSide, alignSelf: 'center' }]}>
              <Pressable
                onPress={handleUndo}
                disabled={stateStack.length <= 1 || botThinking}
                style={[
                  s.toolBtn,
                  {
                    backgroundColor: theme.surface2,
                    borderColor: theme.hairline,
                    opacity: stateStack.length <= 1 || botThinking ? 0.45 : 1,
                  },
                ]}
              >
                <Undo2 size={14} color={theme.textPrimary} />
                <Text style={[s.toolTxt, { color: theme.textPrimary }]}>{t('pouchess.undo')}</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  hapticSelection();
                  setManualFlip((v) => !v);
                }}
                style={[s.toolBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
              >
                <RefreshCw size={14} color={theme.textPrimary} />
                <Text style={[s.toolTxt, { color: theme.textPrimary }]}>{t('pouchess.flip')}</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  hapticSelection();
                  setShowCoords((v) => !v);
                }}
                style={[
                  s.toolBtn,
                  {
                    backgroundColor: showCoords ? theme.accentSoft : theme.surface2,
                    borderColor: showCoords ? theme.accentBorder : theme.hairline,
                  },
                ]}
              >
                <Hash size={14} color={showCoords ? theme.accent : theme.textSecondary} />
                <Text style={[s.toolTxt, { color: showCoords ? theme.accent : theme.textPrimary }]}>
                  {t('pouchess.coords')}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleReset}
                style={[s.toolBtn, { backgroundColor: theme.surface2, borderColor: theme.hairline }]}
              >
                <RotateCcw size={14} color={theme.textPrimary} />
                <Text style={[s.toolTxt, { color: theme.textPrimary }]}>{t('pouchess.reset')}</Text>
              </Pressable>
            </View>

            {/* Board Themes */}
            <View style={[s.themesRow, { width: actualBoardSide, alignSelf: 'center' }]}>
              <PaletteIcon size={13} color={theme.textSecondary} />
              {(Object.values(BOARD_THEMES)).map((bt) => {
                const active = boardThemeId === bt.id;
                const locked = bt.pro && !isPro;
                return (
                  <Pressable
                    key={bt.id}
                    onPress={() => {
                      hapticSelection();
                      if (locked) {
                        onRequirePro?.('pouchess_pro');
                        return;
                      }
                      setBoardThemeId(bt.id);
                    }}
                    style={[
                      s.themePill,
                      {
                        backgroundColor: active ? theme.accentSoft : theme.surface2,
                        borderColor: active ? theme.accentBorder : theme.hairline,
                      },
                    ]}
                  >
                    <View style={[s.swatchPair]}>
                      <View style={{ width: 8, height: 14, backgroundColor: bt.light }} />
                      <View style={{ width: 8, height: 14, backgroundColor: bt.dark }} />
                    </View>
                    <Text style={[s.themeTxt, { color: active ? theme.accent : theme.textPrimary }]}>
                      {bt.label}
                    </Text>
                    {locked && <Lock size={10} color={Palette.amber} />}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '94%',
    borderTopLeftRadius: Radii.card,
    borderTopRightRadius: Radii.card,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  header: {
    paddingHorizontal: Space.lg,
    paddingBottom: Space.sm,
  },
  grabberRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sub: {
    fontSize: 12,
    fontWeight: '600',
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  timerTxt: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBar: {
    flexDirection: 'row',
    borderRadius: Radii.button,
    borderWidth: 1,
    padding: 4,
    gap: 4,
    marginBottom: Space.sm,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: Radii.inner,
  },
  modeTxt: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  infoCard: {
    borderRadius: Radii.button,
    borderWidth: 1,
    padding: Space.sm,
    marginBottom: Space.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  puzzleTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  puzzleHint: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  feedbackTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 6,
  },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: Radii.inner,
    borderWidth: 1,
  },
  miniIconBtn: {
    width: 30,
    height: 30,
    borderRadius: Radii.inner,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtnTxt: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: Radii.inner,
    borderWidth: 1,
  },
  chipTxt: {
    fontSize: 12,
    fontWeight: '700',
  },
  evalBadge: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  codeInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radii.inner,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
  },
  loadBtn: {
    paddingHorizontal: 14,
    borderRadius: Radii.inner,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadBtnTxt: {
    color: '#06120E',
    fontSize: 12.5,
    fontWeight: '800',
  },
  playerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  colorDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1,
  },
  playerName: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  matPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  matTxt: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  turnTxt: {
    fontSize: 12,
    fontWeight: '700',
  },
  boardFrame: {
    alignSelf: 'center',
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  square: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  coordRank: {
    position: 'absolute',
    top: 1.5,
    left: 2.5,
    fontSize: 8.5,
    fontWeight: '800',
    opacity: 0.85,
  },
  coordFile: {
    position: 'absolute',
    bottom: 1,
    right: 2.5,
    fontSize: 8.5,
    fontWeight: '800',
    opacity: 0.85,
  },
  moveDot: {
    position: 'absolute',
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
  },
  captureRing: {
    position: 'absolute',
    borderColor: 'rgba(15, 23, 42, 0.32)',
  },
  nextPuzzleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  nextPuzzleTxt: {
    color: '#06120E',
    fontSize: 12,
    fontWeight: '800',
  },
  toolbar: {
    flexDirection: 'row',
    gap: 6,
    marginTop: Space.sm,
  },
  toolBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: Radii.inner,
    borderWidth: 1,
  },
  toolTxt: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  themesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Space.sm,
    flexWrap: 'wrap',
  },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  swatchPair: {
    flexDirection: 'row',
    borderRadius: 4,
    overflow: 'hidden',
  },
  themeTxt: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
