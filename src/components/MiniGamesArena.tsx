import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Heart,
  HelpCircle,
  Network,
  Play,
  RotateCcw,
  Swords,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { CLOZE_CHALLENGES, COMPOUND_TREES } from '../data/practiceContent';
import type { VocabWord } from '../types/hsk';
import {
  buildMemoryMatchDeck,
  calculateDuelEloDelta,
  evaluatePinyinWordleGuess,
  normalizePinyinForGame,
  pickGameWordPool,
  type GameId,
  type MemoryMatchCard,
  type WordleCellStatus,
} from '../utils/gamesEngine';
import { checkSentenceOrder, generateVocabChoices, getSentenceTokensForWord, shuffleTokensNonIdentical, type VocabChoiceOption } from '../utils/quiz';
import { speakChinese } from '../utils/speech';
import { playChimeSuccess, playChimeWrong } from '../utils/xianxiaAudio';
import { HanziWriterPad } from './HanziWriterPad';
import { ScrollCard } from './XianxiaDecor';

export interface MiniGameFinishPayload {
  gameId: GameId;
  score: number;
  pointsEarned: number;
  eloDelta?: number;
  summaryText: string;
}

interface MiniGamesArenaProps {
  gameId: GameId;
  title: string;
  words: VocabWord[];
  selectedLevel: number | 'all';
  audioEnabled: boolean;
  showPinyin: boolean;
  onFinishGame: (payload: MiniGameFinishPayload) => void;
  onExit: () => void;
}

type ArenaPhase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

/* ────────────────────────────────────────────────────────────────────────── *
 * 1. GÕ PINYIN BẮN CHỮ (Falling Hanzi Pinyin Shooter)
 * ────────────────────────────────────────────────────────────────────────── */
interface FallingItem {
  uid: string;
  word: VocabWord;
  xPercent: number;
  yPercent: number;
  speedPerSec: number;
}

const PinyinRainArena: React.FC<{
  pool: VocabWord[];
  audioEnabled: boolean;
  onComplete: (score: number, pts: number, summary: string) => void;
}> = ({ pool, audioEnabled, onComplete }) => {
  const [phase, setPhase] = useState<ArenaPhase>('TITLE_MENU');
  const [items, setItems] = useState<FallingItem[]>([]);
  const [input, setInput] = useState('');
  const [score, setScore] = useState(0);
  const [cleared, setCleared] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [lastClearedWord, setLastClearedWord] = useState<string>('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const finishedRef = useRef(false);

  const itemsRef = useRef<FallingItem[]>([]);
  const livesRef = useRef(3);
  const scoreRef = useRef(0);
  const clearedRef = useRef(0);
  const lastSpawnRef = useRef(0);

  const spawnItem = useCallback((): FallingItem | null => {
    if (pool.length === 0) return null;
    const word = pool[Math.floor(Math.random() * pool.length)];
    return {
      uid: `fall_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      word,
      xPercent: 14 + Math.random() * 72,
      yPercent: 4,
      speedPerSec: 8 + Math.min(10, clearedRef.current * 0.45),
    };
  }, [pool]);

  const startGame = () => {
    finishedRef.current = false;
    scoreRef.current = 0;
    clearedRef.current = 0;
    livesRef.current = 3;
    const first = spawnItem();
    itemsRef.current = first ? [first] : [];
    lastSpawnRef.current = performance.now();
    setScore(0);
    setCleared(0);
    setLives(3);
    setCombo(0);
    setInput('');
    setLastClearedWord('');
    setItems(itemsRef.current);
    setPhase('PLAYING');
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let frameId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const nextItems: FallingItem[] = [];
      let missedCount = 0;

      for (const item of itemsRef.current) {
        const nextY = item.yPercent + item.speedPerSec * dt;
        if (nextY >= 86) {
          missedCount += 1;
        } else {
          nextItems.push({ ...item, yPercent: nextY });
        }
      }

      if (missedCount > 0) {
        livesRef.current = Math.max(0, livesRef.current - missedCount);
        setLives(livesRef.current);
        setCombo(0);
        playChimeWrong(audioEnabled);
      }

      if (livesRef.current <= 0) {
        itemsRef.current = [];
        setItems([]);
        setPhase('GAME_OVER');
        if (!finishedRef.current) {
          finishedRef.current = true;
          const pts = Math.max(2, Math.min(12, Math.floor(clearedRef.current / 2) + 2));
          onComplete(
            scoreRef.current,
            pts,
            `Gõ đúng ${clearedRef.current} từ · ${scoreRef.current} điểm game`,
          );
        }
        return;
      }

      const spawnIntervalMs = Math.max(1500, 2900 - clearedRef.current * 55);
      if (nextItems.length < 4 && (nextItems.length === 0 || now - lastSpawnRef.current >= spawnIntervalMs)) {
        const created = spawnItem();
        if (created) {
          nextItems.push(created);
          lastSpawnRef.current = now;
        }
      }

      itemsRef.current = nextItems;
      setItems(nextItems);
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [phase, audioEnabled, onComplete, spawnItem]);

  const tryClearByInput = (rawVal: string) => {
    const norm = normalizePinyinForGame(rawVal);
    if (!norm) return false;
    const matchIdx = itemsRef.current.findIndex(
      (item) => normalizePinyinForGame(item.word.pinyin) === norm,
    );
    if (matchIdx === -1) return false;

    const hit = itemsRef.current[matchIdx];
    itemsRef.current = itemsRef.current.filter((_, idx) => idx !== matchIdx);
    setItems(itemsRef.current);
    const nextCombo = combo + 1;
    const gained = 10 + Math.min(20, nextCombo * 2);
    scoreRef.current += gained;
    clearedRef.current += 1;
    setScore(scoreRef.current);
    setCleared(clearedRef.current);
    setCombo(nextCombo);
    setInput('');
    setLastClearedWord(`${hit.word.hanzi} (${hit.word.pinyin}) — ${hit.word.meaning}`);
    playChimeSuccess(audioEnabled, nextCombo);
    speakChinese(hit.word.hanzi);
    return true;
  };

  if (phase === 'TITLE_MENU') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-lg mx-auto">
        <div className="space-y-2">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">
            Gõ Pinyin Bắn Chữ
          </h3>
          <p className="text-sm text-[#6E5F51] leading-relaxed">
            Chữ Hán rơi từ trên xuống theo cấp HSK đang chọn. Gõ Pinyin không dấu (ví dụ{' '}
            <span className="font-mono-num font-semibold text-[#2B2118]">nihao</span> hoặc{' '}
            <span className="font-mono-num font-semibold text-[#2B2118]">xiexie</span>) để ghi điểm trước khi chữ chạm đáy!
          </p>
        </div>
        <button
          type="button"
          data-testid="game-start-btn"
          onClick={startGame}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Bắt đầu chơi</span>
        </button>
      </div>
    );
  }

  if (phase === 'GAME_OVER') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-md mx-auto" data-testid="game-over-screen">
        <div className="w-12 h-12 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Kết thúc lượt chơi</h3>
          <p className="text-sm text-[#6E5F51]">
            Gõ đúng <span className="font-mono-num font-bold text-[#1E5B3A]">{cleared}</span> từ · Tổng điểm{' '}
            <span className="font-mono-num font-bold text-[#2B2118]">{score}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={startGame}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Chơi lại</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-[#2B2118]">
            Điểm: <span className="font-mono-num text-[#1E5B3A]">{score}</span>
          </span>
          <span className="font-semibold text-[#2B2118]">
            Đã gõ: <span className="font-mono-num">{cleared}</span>
          </span>
          {combo > 1 && (
            <span className="font-mono-num font-bold text-[#C8282E]">Combo x{combo}</span>
          )}
        </div>
        <div className="flex items-center gap-1 text-[#C8282E]">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${i < lives ? 'fill-[#C8282E] text-[#C8282E]' : 'text-[#EADFCC]'}`}
            />
          ))}
        </div>
      </div>

      {/* Arena Board */}
      <div className="relative h-[320px] sm:h-[360px] rounded-2xl bg-[#2B2118] border border-[#4A3A2C] overflow-hidden select-none">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-[14%] border-b border-dashed border-[#C8282E]/60"
        />
        {items.map((item) => (
          <button
            key={item.uid}
            type="button"
            onClick={() => speakChinese(item.word.hanzi)}
            style={{
              left: `${item.xPercent}%`,
              top: `${item.yPercent}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute px-3.5 py-2 rounded-xl bg-[#FFFDF9] border border-[#EADFCC] text-[#2B2118] shadow-md hover:border-[#F6C453] cursor-pointer text-center"
          >
            <span className="font-hanzi text-2xl sm:text-3xl font-bold block leading-none">
              {item.word.hanzi}
            </span>
            <span className="text-[11px] text-[#6E5F51] block mt-1 max-w-[120px] truncate">
              {item.word.meaning}
            </span>
          </button>
        ))}
        <div className="absolute bottom-2 inset-x-3 flex items-center justify-between text-[11px] text-[#EADFCC]/80">
          <span>Gõ Pinyin không dấu của chữ đang rơi</span>
          {lastClearedWord && <span className="text-[#8CE0B3] truncate max-w-[240px]">{lastClearedWord}</span>}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!tryClearByInput(input)) {
            setCombo(0);
            playChimeWrong(audioEnabled);
          }
        }}
        className="flex gap-2"
      >
        <input
          ref={inputRef}
          data-testid="pinyin-rain-input"
          type="text"
          value={input}
          onChange={(e) => {
            const val = e.target.value;
            setInput(val);
            tryClearByInput(val);
          }}
          placeholder="Nhập Pinyin (VD: nihao, xiexie)..."
          className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#FFFDF9] border border-[#EADFCC] text-[#2B2118] text-sm font-mono-num focus:outline-none focus:border-[#1E5B3A]"
        />
        <button
          type="button"
          onClick={() => {
            setPhase('GAME_OVER');
            if (!finishedRef.current) {
              finishedRef.current = true;
              const pts = Math.max(1, Math.min(12, Math.floor(clearedRef.current / 2) + 1));
              onComplete(
                scoreRef.current,
                pts,
                `Dừng lượt · Gõ đúng ${clearedRef.current} từ`,
              );
            }
          }}
          className="min-h-[46px] px-4 rounded-xl border border-[#EADFCC] bg-white text-xs font-semibold text-[#6E5F51] hover:bg-[#FFF3E0] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Kết thúc
        </button>
      </form>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 2. NỐI CẶP SIÊU TỐC 90s (90-second Pair Match)
 * ────────────────────────────────────────────────────────────────────────── */
const PairMatchArena: React.FC<{
  pool: VocabWord[];
  audioEnabled: boolean;
  onComplete: (score: number, pts: number, summary: string) => void;
}> = ({ pool, audioEnabled, onComplete }) => {
  const [phase, setPhase] = useState<ArenaPhase>('TITLE_MENU');
  const [deck, setDeck] = useState<MemoryMatchCard[]>([]);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [mismatchPair, setMismatchPair] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(90);
  const [mistakes, setMistakes] = useState(0);
  const finishedRef = useRef(false);

  const pairCount = Math.min(6, Math.max(3, pool.length));

  const startGame = () => {
    finishedRef.current = false;
    setDeck(buildMemoryMatchDeck(pool, pairCount));
    setMatchedIds([]);
    setSelectedUids([]);
    setMismatchPair([]);
    setTimeLeft(90);
    setMistakes(0);
    setPhase('PLAYING');
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(timer);
          setPhase('GAME_OVER');
          if (!finishedRef.current) {
            finishedRef.current = true;
            onComplete(matchedIds.length * 15, Math.max(2, matchedIds.length), `Hết giờ · Ghép được ${matchedIds.length}/${pairCount} cặp`);
          }
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, matchedIds.length, pairCount, onComplete]);

  const handleCardClick = (card: MemoryMatchCard) => {
    if (phase !== 'PLAYING') return;
    if (matchedIds.includes(card.pairId) || selectedUids.includes(card.uid) || mismatchPair.length > 0) return;

    if (card.side === 'hanzi') {
      speakChinese(card.text);
    }

    const nextSelected = [...selectedUids, card.uid];
    setSelectedUids(nextSelected);

    if (nextSelected.length === 2) {
      const first = deck.find((c) => c.uid === nextSelected[0]);
      const second = card;
      if (first && first.pairId === second.pairId && first.side !== second.side) {
        const nextMatched = [...matchedIds, first.pairId];
        setMatchedIds(nextMatched);
        setSelectedUids([]);
        playChimeSuccess(audioEnabled, nextMatched.length);

        if (nextMatched.length >= pairCount) {
          const finalScore = pairCount * 20 + timeLeft;
          setPhase('GAME_OVER');
          if (!finishedRef.current) {
            finishedRef.current = true;
            onComplete(
              finalScore,
              Math.max(4, Math.min(10, 4 + Math.floor(timeLeft / 20))),
              `Ghép xong ${pairCount}/${pairCount} cặp · Còn ${timeLeft}s`,
            );
          }
        }
      } else {
        setMistakes((m) => m + 1);
        setMismatchPair(nextSelected);
        playChimeWrong(audioEnabled);
        window.setTimeout(() => {
          setSelectedUids([]);
          setMismatchPair([]);
        }, 480);
      }
    }
  };

  if (phase === 'TITLE_MENU') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-lg mx-auto">
        <div className="space-y-2">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Nối Cặp Siêu Tốc 90s</h3>
          <p className="text-sm text-[#6E5F51]">
            Chạm lần lượt 1 thẻ chữ Hán và 1 thẻ nghĩa tiếng Việt tương ứng để xóa cặp. Hoàn thành càng nhanh điểm thưởng càng cao!
          </p>
        </div>
        <button
          type="button"
          data-testid="game-start-btn"
          onClick={startGame}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Bắt đầu chơi</span>
        </button>
      </div>
    );
  }

  if (phase === 'GAME_OVER') {
    const score = matchedIds.length * 20 + (matchedIds.length >= pairCount ? timeLeft : 0);
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-md mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">
            {matchedIds.length >= pairCount ? 'Hoàn thành xuất sắc!' : 'Hết thời gian'}
          </h3>
          <p className="text-sm text-[#6E5F51]">
            Ghép đúng <span className="font-mono-num font-bold text-[#1E5B3A]">{matchedIds.length}/{pairCount}</span> cặp · Sai {mistakes} lần · Điểm{' '}
            <span className="font-mono-num font-bold text-[#2B2118]">{score}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={startGame}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Chơi lại</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs sm:text-sm">
        <span className="font-semibold text-[#2B2118]">
          Đã ghép: <span className="font-mono-num text-[#1E5B3A]">{matchedIds.length}/{pairCount}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono-num font-bold text-[#C8282E]">
          <Clock className="w-4 h-4" />
          {timeLeft}s
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
        {deck.map((card) => {
          const isMatched = matchedIds.includes(card.pairId);
          const isSelected = selectedUids.includes(card.uid);
          const isMismatch = mismatchPair.includes(card.uid);
          return (
            <button
              key={card.uid}
              type="button"
              disabled={isMatched}
              onClick={() => handleCardClick(card)}
              className={`min-h-[82px] p-3 rounded-xl border text-center transition-colors flex flex-col items-center justify-center gap-1 cursor-pointer ${
                isMatched
                  ? 'bg-[#E3F2DC] border-[#C3DFBA] text-[#1E5B3A] opacity-60 cursor-default'
                  : isMismatch
                    ? 'bg-[#FCE8EC] border-[#C8282E] text-[#C8282E]'
                    : isSelected
                      ? 'bg-[#FFF3E0] border-[#1E5B3A] ring-2 ring-[#1E5B3A]/25 text-[#2B2118]'
                      : 'bg-white border-[#EADFCC] hover:border-[#F6C453] text-[#2B2118]'
              }`}
            >
              <span className={card.side === 'hanzi' ? 'font-hanzi text-2xl font-bold' : 'text-sm font-semibold'}>
                {card.text}
              </span>
              {card.side === 'meaning' && card.subText && (
                <span className="font-mono-num text-[11px] text-[#6E5F51]">{card.subText}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 3. ĐOÁN TỪ HÁN 6 LƯỢT (Hán Ngữ Wordle)
 * ────────────────────────────────────────────────────────────────────────── */
const WordleHanNguArena: React.FC<{
  pool: VocabWord[];
  audioEnabled: boolean;
  onComplete: (score: number, pts: number, summary: string) => void;
}> = ({ pool, audioEnabled, onComplete }) => {
  const [phase, setPhase] = useState<ArenaPhase>('TITLE_MENU');
  const [targetWord, setTargetWord] = useState<VocabWord | null>(null);
  const [guesses, setGuesses] = useState<Array<{ raw: string; statuses: WordleCellStatus[] }>>([]);
  const [input, setInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [won, setWon] = useState(false);

  const candidates = useMemo(
    () => pool.filter((w) => {
      const len = normalizePinyinForGame(w.pinyin).length;
      return len >= 3 && len <= 10;
    }),
    [pool],
  );

  const startGame = () => {
    const activePool = candidates.length > 0 ? candidates : pool;
    const picked = activePool[Math.floor(Math.random() * activePool.length)] || null;
    setTargetWord(picked);
    setGuesses([]);
    setInput('');
    setErrorMsg('');
    setWon(false);
    setPhase('PLAYING');
  };

  if (phase === 'TITLE_MENU') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-lg mx-auto">
        <div className="space-y-2">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Đoán Từ Hán 6 Lượt</h3>
          <p className="text-sm text-[#6E5F51]">
            Dựa vào gợi ý chữ Hán &amp; số chữ cái Pinyin không dấu để đoán đúng cách đọc trong tối đa 6 lượt. Ô xanh lá: đúng vị trí · Ô vàng: có chữ cái này ở vị trí khác.
          </p>
        </div>
        <button
          type="button"
          data-testid="game-start-btn"
          onClick={startGame}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Bắt đầu đoán từ</span>
        </button>
      </div>
    );
  }

  if (!targetWord) return null;
  const targetNorm = normalizePinyinForGame(targetWord.pinyin);

  if (phase === 'GAME_OVER') {
    const score = won ? (7 - guesses.length) * 20 : 10;
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-md mx-auto">
        <div className="space-y-2">
          <p className="font-hanzi text-4xl font-bold text-[#2B2118]">{targetWord.hanzi}</p>
          <p className="font-mono-num text-base font-semibold text-[#1E5B3A]">{targetWord.pinyin}</p>
          <p className="text-sm text-[#6E5F51]">{targetWord.meaning}</p>
          <h3 className="font-serif-vn text-xl font-bold text-[#2B2118] pt-2">
            {won ? `Đoán trúng sau ${guesses.length}/6 lượt!` : 'Chưa đoán ra trong 6 lượt'}
          </h3>
          <p className="text-xs text-[#6E5F51]">Điểm ván: {score}</p>
        </div>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => speakChinese(targetWord.hanzi)}
            className="min-h-[44px] px-4 rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-sm font-semibold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#1E5B3A]" />
            <span>Nghe phát âm</span>
          </button>
          <button
            type="button"
            onClick={startGame}
            className="min-h-[44px] px-5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Từ mới</span>
          </button>
        </div>
      </div>
    );
  }

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizePinyinForGame(input);
    if (norm.length !== targetNorm.length) {
      setErrorMsg(`Cần nhập đúng ${targetNorm.length} chữ cái Pinyin không dấu.`);
      return;
    }
    setErrorMsg('');
    const statuses = evaluatePinyinWordleGuess(norm, targetNorm);
    const nextGuesses = [...guesses, { raw: norm, statuses }];
    setGuesses(nextGuesses);
    setInput('');

    const isWin = statuses.every((s) => s === 'correct');
    if (isWin || nextGuesses.length >= 6) {
      setWon(isWin);
      setPhase('GAME_OVER');
      if (isWin) {
        playChimeSuccess(audioEnabled, 3);
        speakChinese(targetWord.hanzi);
        onComplete(
          (7 - nextGuesses.length) * 20,
          Math.max(3, 8 - nextGuesses.length),
          `Đoán trúng ${targetWord.hanzi} (${targetWord.pinyin}) sau ${nextGuesses.length} lượt`,
        );
      } else {
        playChimeWrong(audioEnabled);
        onComplete(10, 1, `Hoàn thành 6 lượt đoán từ ${targetWord.hanzi}`);
      }
    }
  };

  return (
    <div className="space-y-4 max-w-lg mx-auto">
      <div className="p-4 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#6E5F51]">Chữ Hán mục tiêu ({targetNorm.length} chữ cái Pinyin)</p>
          <p className="font-hanzi text-3xl font-bold text-[#2B2118]">{targetWord.hanzi}</p>
          {guesses.length >= 2 && (
            <p className="text-xs text-[#1E5B3A] font-medium mt-1">Gợi ý nghĩa: {targetWord.meaning}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => speakChinese(targetWord.hanzi)}
          className="min-h-[42px] px-3.5 rounded-xl bg-white border border-[#EADFCC] text-xs font-semibold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Volume2 className="w-4 h-4 text-[#C8282E]" />
          <span>Nghe gợi ý</span>
        </button>
      </div>

      {/* 6 Rows Board */}
      <div className="space-y-1.5">
        {Array.from({ length: 6 }).map((_, rowIdx) => {
          const row = guesses[rowIdx];
          return (
            <div key={rowIdx} className="flex justify-center gap-1.5">
              {Array.from({ length: targetNorm.length }).map((__, colIdx) => {
                const ch = row ? row.raw[colIdx] : '';
                const st = row ? row.statuses[colIdx] : undefined;
                const cls =
                  st === 'correct'
                    ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                    : st === 'present'
                      ? 'bg-[#F6C453] border-[#F6C453] text-[#2B2118]'
                      : st === 'absent'
                        ? 'bg-[#6E5F51] border-[#6E5F51] text-white'
                        : 'bg-white border-[#EADFCC] text-[#2B2118]';
                return (
                  <div
                    key={colIdx}
                    className={`w-9 h-10 sm:w-10 sm:h-11 rounded-lg border flex items-center justify-center font-mono-num text-sm font-bold uppercase ${cls}`}
                  >
                    {ch}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <form onSubmit={handleGuessSubmit} className="space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Nhập ${targetNorm.length} chữ cái Pinyin...`}
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#FFFDF9] border border-[#EADFCC] text-sm font-mono-num text-[#2B2118] focus:outline-none focus:border-[#1E5B3A]"
          />
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kiểm tra
          </button>
        </div>
        {errorMsg && <p className="text-xs text-[#C8282E] font-medium">{errorMsg}</p>}
      </form>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 4. XÂY CẦU GHÉP CÂU (Sentence Bridge Game)
 * ────────────────────────────────────────────────────────────────────────── */
const SentenceBridgeArena: React.FC<{
  pool: VocabWord[];
  audioEnabled: boolean;
  onComplete: (score: number, pts: number, summary: string) => void;
}> = ({ pool, audioEnabled, onComplete }) => {
  const [phase, setPhase] = useState<ArenaPhase>('TITLE_MENU');
  const [items, setItems] = useState<Array<{ word: VocabWord; tokens: string[]; shuffled: string[] }>>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [score, setScore] = useState(0);

  const startGame = () => {
    const withSentences = pool
      .map((w) => {
        const tokens = getSentenceTokensForWord(w);
        return tokens.length >= 2
          ? { word: w, tokens, shuffled: shuffleTokensNonIdentical(tokens) }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort(() => Math.random() - 0.5)
      .slice(0, 5);

    setItems(withSentences);
    setIdx(0);
    setPicked([]);
    setFeedback('idle');
    setScore(0);
    setPhase('PLAYING');
  };

  if (phase === 'TITLE_MENU') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-lg mx-auto">
        <div className="space-y-2">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Xây Cầu Ghép Câu</h3>
          <p className="text-sm text-[#6E5F51]">
            Chạm các khối chữ Hán theo đúng trật tự ngữ pháp qua 5 nhịp cầu để hoàn thành câu hoàn chỉnh.
          </p>
        </div>
        <button
          type="button"
          data-testid="game-start-btn"
          onClick={startGame}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Bắt đầu xây cầu</span>
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-[#6E5F51] py-8 text-center">
        Cần ít nhất 1 câu ví dụ nhiều từ để chơi Xây Cầu Ghép Câu.
      </p>
    );
  }

  if (phase === 'GAME_OVER') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-md mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Đã nối xong cây cầu!</h3>
          <p className="text-sm text-[#6E5F51]">
            Hoàn thành {items.length} câu · Điểm game{' '}
            <span className="font-mono-num font-bold text-[#1E5B3A]">{score}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={startGame}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Chơi lại</span>
        </button>
      </div>
    );
  }

  const current = items[idx];

  const handleCheck = () => {
    const built = picked.map((i) => current.shuffled[i]);
    const ok = checkSentenceOrder(built, current.tokens);
    setFeedback(ok ? 'correct' : 'wrong');
    if (ok) {
      playChimeSuccess(audioEnabled, idx + 1);
      speakChinese(current.word.exampleHanzi);
      const nextScore = score + 25;
      setScore(nextScore);
      window.setTimeout(() => {
        if (idx < items.length - 1) {
          setIdx((i) => i + 1);
          setPicked([]);
          setFeedback('idle');
        } else {
          setPhase('GAME_OVER');
          onComplete(nextScore, 6, `Xây cầu qua ${items.length}/${items.length} câu ngữ pháp`);
        }
      }, 650);
    } else {
      playChimeWrong(audioEnabled);
    }
  };

  return (
    <div className="space-y-4">
      {/* Bridge Progress visual */}
      <div className="flex items-center justify-between gap-2 text-xs text-[#6E5F51]">
        <span>Nhịp cầu {idx + 1}/{items.length}</span>
        <span className="font-mono-num font-bold text-[#1E5B3A]">Điểm: {score}</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {items.map((_, bIdx) => (
          <div
            key={bIdx}
            className={`h-2.5 rounded-full transition-colors ${
              bIdx < idx
                ? 'bg-[#1E5B3A]'
                : bIdx === idx
                  ? 'bg-[#F6C453]'
                  : 'bg-[#EADFCC]'
            }`}
          />
        ))}
      </div>

      <div className="space-y-1">
        <p className="text-xs text-[#6E5F51]">Nghĩa tiếng Việt</p>
        <p className="font-serif-vn text-lg font-bold text-[#2B2118]">
          {current.word.exampleMeaning || current.word.meaning}
        </p>
      </div>

      {/* Bridge Slot Zone */}
      <div
        className={`min-h-[68px] p-3 rounded-xl border-2 border-dashed flex flex-wrap gap-2 items-center ${
          feedback === 'correct'
            ? 'bg-[#E3F2DC] border-[#1E5B3A]'
            : feedback === 'wrong'
              ? 'bg-[#FCE8EC] border-[#C8282E]'
              : 'bg-[#FFFDF9] border-[#EADFCC]'
        }`}
      >
        {picked.length === 0 ? (
          <span className="text-xs text-[#6E5F51]">Chạm các khối bên dưới để nối cầu...</span>
        ) : (
          picked.map((tokIdx) => (
            <button
              key={`b-ans-${tokIdx}`}
              type="button"
              onClick={() => {
                if (feedback === 'correct') return;
                setFeedback('idle');
                setPicked((p) => p.filter((x) => x !== tokIdx));
              }}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#2B2118] text-white font-hanzi text-xl font-semibold cursor-pointer"
            >
              {current.shuffled[tokIdx]}
            </button>
          ))
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {current.shuffled.map((tok, tokIdx) => {
          const used = picked.includes(tokIdx);
          return (
            <button
              key={`b-pool-${tokIdx}`}
              type="button"
              disabled={used || feedback === 'correct'}
              onClick={() => {
                setFeedback('idle');
                setPicked((p) => [...p, tokIdx]);
              }}
              className={`min-h-[42px] px-3.5 rounded-xl border font-hanzi text-xl font-semibold cursor-pointer ${
                used
                  ? 'bg-[#FFF3E0] text-[#6E5F51]/45 border-[#EADFCC] cursor-default'
                  : 'bg-white text-[#2B2118] border-[#EADFCC] hover:border-[#1E5B3A]'
              }`}
            >
              {tok}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={picked.length === 0 || feedback === 'correct'}
          onClick={handleCheck}
          className="min-h-[44px] px-5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] disabled:opacity-45 cursor-pointer"
        >
          Kiểm tra nhịp cầu
        </button>
        <button
          type="button"
          onClick={() => {
            setPicked([]);
            setFeedback('idle');
          }}
          className="min-h-[44px] px-4 rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-sm font-semibold text-[#2B2118] cursor-pointer"
        >
          Xếp lại
        </button>
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 5. ĐỤC LỖ TỐC ĐỘ (Measure Word & Context Cloze)
 * ────────────────────────────────────────────────────────────────────────── */
const ClozeSpeedArena: React.FC<{
  audioEnabled: boolean;
  onComplete: (score: number, pts: number, summary: string) => void;
}> = ({ audioEnabled, onComplete }) => {
  const [phase, setPhase] = useState<ArenaPhase>('TITLE_MENU');
  const [questions, setQuestions] = useState(CLOZE_CHALLENGES.slice(0, 6));
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const startGame = () => {
    setQuestions([...CLOZE_CHALLENGES].sort(() => Math.random() - 0.5).slice(0, 6));
    setIdx(0);
    setSelected(null);
    setCorrectCount(0);
    setPhase('PLAYING');
  };

  if (phase === 'TITLE_MENU') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-lg mx-auto">
        <div className="space-y-2">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Đục Lỗ Tốc Độ</h3>
          <p className="text-sm text-[#6E5F51]">
            Chọn nhanh lượng từ và từ nối chuẩn xác cho 6 câu ngữ cảnh HSK kèm giải thích chi tiết ngay sau mỗi câu.
          </p>
        </div>
        <button
          type="button"
          data-testid="game-start-btn"
          onClick={startGame}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Bắt đầu chơi</span>
        </button>
      </div>
    );
  }

  if (phase === 'GAME_OVER') {
    const score = correctCount * 20;
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-md mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Hoàn thành Đục Lỗ Tốc Độ</h3>
          <p className="text-sm text-[#6E5F51]">
            Đúng <span className="font-mono-num font-bold text-[#1E5B3A]">{correctCount}/{questions.length}</span> câu · Điểm game{' '}
            <span className="font-mono-num font-bold text-[#2B2118]">{score}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={startGame}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Chơi lượt mới</span>
        </button>
      </div>
    );
  }

  const q = questions[idx];

  const handleChoose = (opt: string) => {
    if (selected) return;
    setSelected(opt);
    const ok = opt === q.answer;
    if (ok) {
      setCorrectCount((c) => c + 1);
      playChimeSuccess(audioEnabled, idx + 1);
      speakChinese(`${q.promptBefore}${q.answer}${q.promptAfter}`);
    } else {
      playChimeWrong(audioEnabled);
    }
  };

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <div className="flex items-center justify-between text-xs text-[#6E5F51]">
        <span>Câu {idx + 1}/{questions.length} · {q.category} · HSK {q.hskLevel}</span>
        <span className="font-mono-num font-semibold text-[#1E5B3A]">Đúng {correctCount}</span>
      </div>

      <div className="p-5 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] space-y-2 text-center">
        <p className="font-hanzi text-2xl sm:text-3xl font-bold text-[#2B2118]">
          {q.promptBefore}
          <span className="inline-block min-w-[42px] mx-1 px-2 py-0.5 rounded-lg bg-white border border-[#F6C453] text-[#C8282E]">
            {selected ? q.answer : '？'}
          </span>
          {q.promptAfter}
        </p>
        <p className="font-mono-num text-xs text-[#6E5F51]">{q.pinyin}</p>
        <p className="text-sm text-[#2B2118]">{q.meaning}</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {q.options.map((opt) => {
          const isPicked = selected === opt;
          const isAns = opt === q.answer;
          let cls = 'bg-white border-[#EADFCC] text-[#2B2118] hover:border-[#1E5B3A]';
          if (selected) {
            if (isAns) cls = 'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A]';
            else if (isPicked) cls = 'bg-[#FCE8EC] border-[#C8282E] text-[#C8282E]';
            else cls = 'bg-white border-[#EADFCC] text-[#6E5F51] opacity-60';
          }
          return (
            <button
              key={opt}
              type="button"
              disabled={Boolean(selected)}
              onClick={() => handleChoose(opt)}
              className={`min-h-[52px] rounded-xl border font-hanzi text-2xl font-bold transition-colors cursor-pointer ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="p-3.5 rounded-xl bg-[#FFFDF9] border border-[#EADFCC] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#2B2118] flex-1">{q.explanation}</p>
          <button
            type="button"
            onClick={() => {
              if (idx < questions.length - 1) {
                setIdx((i) => i + 1);
                setSelected(null);
              } else {
                const finalCorrect = correctCount;
                setPhase('GAME_OVER');
                onComplete(finalCorrect * 20, Math.max(2, finalCorrect + 1), `Đúng ${finalCorrect}/${questions.length} câu điền từ`);
              }
            }}
            className="min-h-[40px] px-4 rounded-xl bg-[#1E5B3A] text-white text-xs font-semibold hover:bg-[#17462C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {idx < questions.length - 1 ? 'Câu tiếp theo' : 'Xem kết quả'}
          </button>
        </div>
      )}
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 6. ĐẤU TRƯỜNG 1V1 (10 câu x 15s vs Adaptive Bot + Elo)
 * ────────────────────────────────────────────────────────────────────────── */
const Duel1v1Arena: React.FC<{
  pool: VocabWord[];
  audioEnabled: boolean;
  onComplete: (score: number, pts: number, eloDelta: number, summary: string) => void;
}> = ({ pool, audioEnabled, onComplete }) => {
  const [phase, setPhase] = useState<ArenaPhase>('TITLE_MENU');
  const [rounds, setRounds] = useState<Array<{ target: VocabWord; choices: VocabChoiceOption[] }>>([]);
  const [idx, setIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [playerScore, setPlayerScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [botStatus, setBotStatus] = useState<'thinking' | 'correct' | 'wrong'>('thinking');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const botScoredRef = useRef(false);

  const roundTotal = Math.min(8, Math.max(4, pool.length));

  const startDuel = () => {
    const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, roundTotal);
    const built = picked.map((target) => ({
      target,
      choices: generateVocabChoices(target, pool, pool, 4),
    }));
    setRounds(built);
    setIdx(0);
    setTimeLeft(15);
    setPlayerScore(0);
    setBotScore(0);
    setBotStatus('thinking');
    setPickedId(null);
    botScoredRef.current = false;
    setPhase('PLAYING');
  };

  useEffect(() => {
    if (phase !== 'PLAYING' || rounds.length === 0) return;
    const botDelayMs = 2200 + Math.floor(Math.random() * 2600);
    const botWillPass = Math.random() < 0.72;
    const botTimer = window.setTimeout(() => {
      if (botScoredRef.current) return;
      botScoredRef.current = true;
      if (botWillPass) {
        setBotStatus('correct');
        setBotScore((b) => b + 1);
      } else {
        setBotStatus('wrong');
      }
    }, botDelayMs);

    const secTimer = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(secTimer);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => {
      window.clearTimeout(botTimer);
      window.clearInterval(secTimer);
    };
  }, [phase, idx, rounds.length]);

  const advanceRound = useCallback(
    (nextPlayerScore: number, nextBotScore: number) => {
      if (idx < rounds.length - 1) {
        setIdx((i) => i + 1);
        setTimeLeft(15);
        setPickedId(null);
        setBotStatus('thinking');
        botScoredRef.current = false;
      } else {
        const delta = calculateDuelEloDelta(nextPlayerScore, nextBotScore);
        setPhase('GAME_OVER');
        onComplete(
          nextPlayerScore * 15,
          Math.max(3, nextPlayerScore + (delta > 0 ? 4 : 1)),
          delta,
          `Tỉ số ${nextPlayerScore} - ${nextBotScore} (${delta >= 0 ? `+${delta}` : delta} Elo)`,
        );
      }
    },
    [idx, rounds.length, onComplete],
  );

  useEffect(() => {
    if (phase === 'PLAYING' && timeLeft === 0 && !pickedId) {
      advanceRound(playerScore, botScore);
    }
  }, [phase, timeLeft, pickedId, advanceRound, playerScore, botScore]);

  if (phase === 'TITLE_MENU') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-lg mx-auto">
        <div className="space-y-2">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Đấu Trường 1v1 Tốc Độ</h3>
          <p className="text-sm text-[#6E5F51]">
            Thi đấu trực tiếp {roundTotal} câu (15 giây/câu) với Bot HSK để cộng điểm xếp hạng Elo!
          </p>
        </div>
        <button
          type="button"
          data-testid="game-start-btn"
          onClick={startDuel}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23] inline-flex items-center gap-2 cursor-pointer"
        >
          <Swords className="w-4 h-4" />
          <span>Vào trận đấu 1v1</span>
        </button>
      </div>
    );
  }

  if (phase === 'GAME_OVER') {
    const delta = calculateDuelEloDelta(playerScore, botScore);
    const outcome =
      playerScore > botScore ? 'Chiến thắng!' : playerScore === botScore ? 'Hòa nhau!' : 'Thua sát nút';
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-md mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF3E0] text-[#C8282E] flex items-center justify-center mx-auto">
          <Swords className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">{outcome}</h3>
          <p className="text-sm text-[#6E5F51]">
            Bạn <span className="font-mono-num font-bold text-[#1E5B3A]">{playerScore}</span> –{' '}
            <span className="font-mono-num font-bold text-[#C8282E]">{botScore}</span> Bot HSK ·{' '}
            <span className="font-mono-num font-bold text-[#2B2118]">
              {delta >= 0 ? `+${delta}` : delta} Elo
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={startDuel}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23] inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Tái đấu</span>
        </button>
      </div>
    );
  }

  const current = rounds[idx];
  if (!current) return null;

  const handlePick = (optId: string) => {
    if (pickedId) return;
    setPickedId(optId);
    const ok = optId === current.target.id;
    const nextP = ok ? playerScore + 1 : playerScore;
    if (ok) {
      setPlayerScore(nextP);
      playChimeSuccess(audioEnabled, nextP);
      speakChinese(current.target.hanzi);
    } else {
      playChimeWrong(audioEnabled);
    }
    window.setTimeout(() => {
      advanceRound(nextP, botScore);
    }, 600);
  };

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <div className="p-3.5 rounded-xl bg-[#FFFDF9] border border-[#EADFCC] flex items-center justify-between gap-2 text-xs sm:text-sm">
        <span className="font-bold text-[#1E5B3A]">
          Bạn: <span className="font-mono-num">{playerScore}</span>
        </span>
        <span className="font-mono-num font-semibold text-[#C8282E]">
          Câu {idx + 1}/{rounds.length} · {timeLeft}s
        </span>
        <span className="font-bold text-[#6E5F51]">
          Bot HSK: <span className="font-mono-num">{botScore}</span>{' '}
          <span className="text-[11px] font-normal">
            ({botStatus === 'thinking' ? 'đang chọn...' : botStatus === 'correct' ? 'đúng' : 'sai'})
          </span>
        </span>
      </div>

      <div className="p-5 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] text-center space-y-1.5">
        <p className="text-xs text-[#6E5F51]">Chọn nghĩa tiếng Việt đúng cho từ sau</p>
        <p className="font-hanzi text-4xl font-bold text-[#2B2118]">{current.target.hanzi}</p>
        <button
          type="button"
          onClick={() => speakChinese(current.target.hanzi)}
          className="min-h-[34px] px-3 rounded-lg bg-white border border-[#EADFCC] text-xs font-medium text-[#6E5F51] inline-flex items-center gap-1 cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5 text-[#1E5B3A]" />
          <span>Nghe âm</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {current.choices.map((opt) => {
          const isAns = opt.wordId === current.target.id;
          const isPicked = pickedId === opt.wordId;
          let cls = 'bg-white border-[#EADFCC] text-[#2B2118] hover:border-[#1E5B3A]';
          if (pickedId) {
            if (isAns) cls = 'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A]';
            else if (isPicked) cls = 'bg-[#FCE8EC] border-[#C8282E] text-[#C8282E]';
          }
          return (
            <button
              key={opt.wordId}
              type="button"
              disabled={Boolean(pickedId)}
              onClick={() => handlePick(opt.wordId)}
              className={`min-h-[54px] p-3.5 rounded-xl border text-left text-sm font-semibold transition-colors cursor-pointer ${cls}`}
            >
              {opt.meaning}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 7. THẦN BÚT VIẾT CHỮ (Hanzi Stroke Challenge)
 * ────────────────────────────────────────────────────────────────────────── */
const HanziStrokeArena: React.FC<{
  pool: VocabWord[];
  showPinyin: boolean;
  onComplete: (score: number, pts: number, summary: string) => void;
}> = ({ pool, showPinyin, onComplete }) => {
  const [phase, setPhase] = useState<ArenaPhase>('TITLE_MENU');
  const [roundWords, setRoundWords] = useState<VocabWord[]>([]);
  const [idx, setIdx] = useState(0);
  const [doneCount, setDoneCount] = useState(0);

  const startGame = () => {
    const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    setRoundWords(picked);
    setIdx(0);
    setDoneCount(0);
    setPhase('PLAYING');
  };

  if (phase === 'TITLE_MENU') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-lg mx-auto">
        <div className="space-y-2">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Thần Bút Viết Chữ</h3>
          <p className="text-sm text-[#6E5F51]">
            Hoàn thành viết đúng nét 3 từ vựng HSK liên tiếp theo thứ tự bút thuận chuẩn.
          </p>
        </div>
        <button
          type="button"
          data-testid="game-start-btn"
          onClick={startGame}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Bắt đầu viết</span>
        </button>
      </div>
    );
  }

  if (phase === 'GAME_OVER') {
    return (
      <div className="py-8 px-4 text-center space-y-5 max-w-md mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">Hoàn thành luyện bút!</h3>
          <p className="text-sm text-[#6E5F51]">
            Đã viết xong {doneCount}/{roundWords.length} từ · Điểm game {doneCount * 30}
          </p>
        </div>
        <button
          type="button"
          onClick={startGame}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Viết bộ từ mới</span>
        </button>
      </div>
    );
  }

  const word = roundWords[idx];
  if (!word) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[#6E5F51]">
        <span>Chữ {idx + 1}/{roundWords.length} · <strong className="text-[#2B2118]">{word.meaning}</strong></span>
        <span className="font-mono-num text-[#1E5B3A] font-semibold">Đã xong {doneCount}</span>
      </div>

      <HanziWriterPad
        key={word.id}
        hanzi={word.hanzi}
        pinyin={word.pinyin}
        meaning={word.meaning}
        showPinyin={showPinyin}
        onCompleteWord={() => {
          const nextDone = doneCount + 1;
          setDoneCount(nextDone);
          if (idx < roundWords.length - 1) {
            window.setTimeout(() => setIdx((i) => i + 1), 650);
          } else {
            window.setTimeout(() => {
              setPhase('GAME_OVER');
              onComplete(nextDone * 30, 5, `Hoàn thành viết ${nextDone}/${roundWords.length} từ Hán tự`);
            }, 650);
          }
        }}
      />
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 8. SƠ ĐỒ TỪ GHÉP HSK (Compound Word Mindmap)
 * ────────────────────────────────────────────────────────────────────────── */
const CompoundMindmapArena: React.FC<{
  audioEnabled: boolean;
  onComplete: (score: number, pts: number, summary: string) => void;
}> = ({ audioEnabled, onComplete }) => {
  const [treeIdx, setTreeIdx] = useState(0);
  const [explored, setExplored] = useState<string[]>([]);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const tree = COMPOUND_TREES[treeIdx];

  const quizBranch = tree.branches[tree.branches.length - 1];
  const quizOptions = useMemo(
    () => [...tree.branches.slice(0, 3), quizBranch].sort((a, b) => a.word.localeCompare(b.word)),
    [tree, quizBranch],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {COMPOUND_TREES.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTreeIdx(i);
                setExplored([]);
                setQuizAnswer(null);
              }}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                i === treeIdx
                  ? 'bg-[#1E5B3A] text-white border-[#1E5B3A]'
                  : 'bg-[#FFFDF9] text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF3E0]'
              }`}
            >
              Chữ gốc: <span className="font-hanzi text-sm">{t.rootHanzi}</span>
            </button>
          ))}
        </div>
        <span className="text-xs text-[#6E5F51]">
          Đã khám phá <span className="font-mono-num font-bold text-[#1E5B3A]">{explored.length}/{tree.branches.length}</span> từ ghép
        </span>
      </div>

      {/* Mindmap Center + Branches */}
      <div className="p-5 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] space-y-4">
        <div className="text-center space-y-1">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#C8282E] text-white font-hanzi text-3xl font-bold">
            {tree.rootHanzi}
          </div>
          <p className="font-mono-num text-sm font-semibold text-[#1E5B3A]">{tree.rootPinyin}</p>
          <p className="text-xs text-[#6E5F51]">Gốc nghĩa: {tree.rootMeaning} (HSK {tree.hskLevel})</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {tree.branches.map((b) => {
            const opened = explored.includes(b.word);
            return (
              <button
                key={b.word}
                type="button"
                onClick={() => {
                  speakChinese(b.word);
                  if (!opened) setExplored((prev) => [...prev, b.word]);
                }}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  opened
                    ? 'bg-[#E3F2DC] border-[#1E5B3A]'
                    : 'bg-white border-[#EADFCC] hover:border-[#F6C453]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-hanzi text-xl font-bold text-[#2B2118]">{b.word}</span>
                  <Volume2 className="w-3.5 h-3.5 text-[#1E5B3A] shrink-0" />
                </div>
                <p className="font-mono-num text-xs text-[#C8282E] mt-0.5">{b.pinyin}</p>
                <p className="text-xs text-[#6E5F51] mt-0.5">{b.meaning}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Branch Verification Quiz */}
      <div className="p-4 rounded-2xl bg-white border border-[#EADFCC] space-y-3">
        <p className="text-xs font-semibold text-[#2B2118] flex items-center gap-1.5">
          <Network className="w-4 h-4 text-[#1E5B3A]" />
          <span>Câu hỏi nhanh: Từ nào mang nghĩa “{quizBranch.meaning}”?</span>
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {quizOptions.map((opt) => {
            const isPicked = quizAnswer === opt.word;
            const isRight = opt.word === quizBranch.word;
            return (
              <button
                key={opt.word}
                type="button"
                disabled={Boolean(quizAnswer)}
                onClick={() => {
                  setQuizAnswer(opt.word);
                  if (isRight) {
                    playChimeSuccess(audioEnabled, 2);
                    speakChinese(opt.word);
                    onComplete(
                      60 + explored.length * 5,
                      4,
                      `Hoàn thành sơ đồ chữ ${tree.rootHanzi} (${explored.length} nhánh)`,
                    );
                  } else {
                    playChimeWrong(audioEnabled);
                  }
                }}
                className={`min-h-[44px] px-3 rounded-xl border font-hanzi text-lg font-bold cursor-pointer ${
                  quizAnswer
                    ? isRight
                      ? 'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A]'
                      : isPicked
                        ? 'bg-[#FCE8EC] border-[#C8282E] text-[#C8282E]'
                        : 'bg-[#FFFDF9] border-[#EADFCC] opacity-60'
                    : 'bg-[#FFFDF9] border-[#EADFCC] hover:border-[#1E5B3A]'
                }`}
              >
                {opt.word}
              </button>
            );
          })}
        </div>
        {quizAnswer && (
          <p className="text-xs font-medium text-[#1E5B3A] flex items-center gap-1.5">
            {quizAnswer === quizBranch.word ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Chính xác! Bạn đã nhận điểm thưởng cho sơ đồ chữ {tree.rootHanzi}.</span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-[#C8282E]" />
                <span className="text-[#C8282E]">Đáp án đúng là {quizBranch.word} ({quizBranch.pinyin}).</span>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
};

export const MiniGamesArena: React.FC<MiniGamesArenaProps> = ({
  gameId,
  title,
  words,
  selectedLevel,
  audioEnabled,
  showPinyin,
  onFinishGame,
  onExit,
}) => {
  const [lastResultBanner, setLastResultBanner] = useState<string>('');
  const pool = useMemo(() => pickGameWordPool(words, selectedLevel, 4), [words, selectedLevel]);

  const handleComplete = useCallback(
    (score: number, pointsEarned: number, summaryText: string, eloDelta?: number) => {
      setLastResultBanner(`${summaryText} · +${pointsEarned} điểm`);
      onFinishGame({
        gameId,
        score,
        pointsEarned,
        eloDelta,
        summaryText,
      });
    },
    [gameId, onFinishGame],
  );

  return (
    <ScrollCard className="p-4 sm:p-6 space-y-5" data-testid="active-game-arena">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EADFCC]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            data-testid="game-arena-back-btn"
            onClick={onExit}
            className="min-h-[42px] px-3.5 rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-xs sm:text-sm font-semibold text-[#2B2118] hover:bg-[#FFF3E0] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kho trò chơi</span>
          </button>
          <div className="min-w-0">
            <h2 className="font-serif-vn text-lg sm:text-xl font-bold text-[#2B2118] truncate">
              {title}
            </h2>
            <p className="text-xs text-[#6E5F51]">
              {selectedLevel === 'all' ? 'Tất cả cấp HSK' : `HSK ${selectedLevel}`} · {pool.length} từ khả dụng
            </p>
          </div>
        </div>

        {lastResultBanner && (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E5B3A]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{lastResultBanner}</span>
          </div>
        )}
      </div>

      {pool.length === 0 && gameId !== 'cloze_speed' && gameId !== 'compound_mindmap' ? (
        <div className="py-8 text-center space-y-2">
          <HelpCircle className="w-8 h-8 text-[#6E5F51] mx-auto" />
          <p className="text-sm text-[#6E5F51]">
            Chưa có từ vựng nào ở cấp độ đang chọn để khởi tạo trò chơi.
          </p>
        </div>
      ) : (
        <>
          {gameId === 'pinyin_rain' && (
            <PinyinRainArena
              pool={pool}
              audioEnabled={audioEnabled}
              onComplete={(sc, pts, sum) => handleComplete(sc, pts, sum)}
            />
          )}
          {gameId === 'pair_match' && (
            <PairMatchArena
              pool={pool}
              audioEnabled={audioEnabled}
              onComplete={(sc, pts, sum) => handleComplete(sc, pts, sum)}
            />
          )}
          {gameId === 'wordle_hanngu' && (
            <WordleHanNguArena
              pool={pool}
              audioEnabled={audioEnabled}
              onComplete={(sc, pts, sum) => handleComplete(sc, pts, sum)}
            />
          )}
          {gameId === 'sentence_bridge' && (
            <SentenceBridgeArena
              pool={pool}
              audioEnabled={audioEnabled}
              onComplete={(sc, pts, sum) => handleComplete(sc, pts, sum)}
            />
          )}
          {gameId === 'cloze_speed' && (
            <ClozeSpeedArena
              audioEnabled={audioEnabled}
              onComplete={(sc, pts, sum) => handleComplete(sc, pts, sum)}
            />
          )}
          {gameId === 'duel_1v1' && (
            <Duel1v1Arena
              pool={pool}
              audioEnabled={audioEnabled}
              onComplete={(sc, pts, delta, sum) => handleComplete(sc, pts, sum, delta)}
            />
          )}
          {gameId === 'hanzi_stroke' && (
            <HanziStrokeArena
              pool={pool}
              showPinyin={showPinyin}
              onComplete={(sc, pts, sum) => handleComplete(sc, pts, sum)}
            />
          )}
          {gameId === 'compound_mindmap' && (
            <CompoundMindmapArena
              audioEnabled={audioEnabled}
              onComplete={(sc, pts, sum) => handleComplete(sc, pts, sum)}
            />
          )}
        </>
      )}
    </ScrollCard>
  );
};
