import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Crown, Flame, RefreshCw, Trophy } from 'lucide-react';
import { resolveHighestRealmIndex } from '../config/cultivation';
import {
  fetchTopLeaderboardUsers,
  syncLeaderboardEntry,
} from '../services/firestoreService';
import type { LeaderboardEntry, UserProfile } from '../types/hsk';
import { HonorTitleBadge } from './HonorTitleBadge';
import { ScrollCard } from './XianxiaDecor';

interface DaiNangLeaderboardProps {
  currentUserProfile?: UserProfile | null;
  currentUserHighestRealm: number;
  currentUserTuVi: number;
  currentUserStreak: number;
  isAdminUser?: boolean;
  canSyncCloud?: boolean;
}

export const DaiNangLeaderboard: React.FC<DaiNangLeaderboardProps> = ({
  currentUserProfile,
  currentUserHighestRealm,
  currentUserTuVi,
  currentUserStreak,
  isAdminUser = false,
  canSyncCloud = true,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const uid = currentUserProfile?.uid || '';
  const displayName = currentUserProfile?.displayName || 'Học viên';
  const resolvedHighest = resolveHighestRealmIndex(
    currentUserProfile?.highestRealmIndex,
    currentUserHighestRealm,
  );

  const loadLeaderboard = useCallback(
    async (isManualRefresh = false) => {
      if (!canSyncCloud) {
        setErrorMsg('');
        setEntries(
          currentUserProfile
            ? [
                {
                  uid: currentUserProfile.uid,
                  displayName: currentUserProfile.displayName,
                  tuVi: currentUserTuVi,
                  highestRealmIndex: resolvedHighest,
                  streakCount: currentUserStreak,
                },
              ]
            : [],
        );
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg('');

      try {
        if (uid) {
          try {
            await syncLeaderboardEntry({
              uid,
              displayName,
              tuVi: currentUserTuVi,
              highestRealmIndex: resolvedHighest,
              streakCount: currentUserStreak,
            });
          } catch (syncErr) {
            console.warn('Không thể đồng bộ thứ hạng cá nhân trước khi tải bảng xếp hạng:', syncErr);
          }
        }

        const topList = await fetchTopLeaderboardUsers(10, {
          canBackfillFromUsers: isAdminUser,
        });
        setEntries(topList);
      } catch (err) {
        console.error('Lỗi tải bảng xếp hạng:', err);
        setErrorMsg('Không thể tải bảng xếp hạng lúc này. Vui lòng thử lại.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      canSyncCloud,
      currentUserProfile,
      uid,
      displayName,
      currentUserTuVi,
      resolvedHighest,
      currentUserStreak,
      isAdminUser,
    ],
  );

  useEffect(() => {
    void loadLeaderboard(false);
  }, [loadLeaderboard]);

  const myRank = useMemo(() => {
    if (!uid) return -1;
    const idx = entries.findIndex((e) => e.uid === uid);
    return idx >= 0 ? idx + 1 : -1;
  }, [entries, uid]);

  return (
    <ScrollCard className="p-5 space-y-4" aria-label="Bảng xếp hạng học viên">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#FFF3E0] border border-[#E6C596] text-[#8E5B24] flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-serif-vn text-base sm:text-lg font-bold text-[#2B2118]">
              Bảng xếp hạng
            </h3>
            <p className="text-xs text-[#6E5F51]">
              Top 10 học viên có điểm tích lũy cao nhất
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadLeaderboard(true)}
          disabled={loading || refreshing}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#F6C453]/75 bg-[#FFF9F0] text-xs font-semibold text-[#2B2118] inline-flex items-center gap-1.5 hover:bg-[#EADFCC] disabled:opacity-60 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Đang cập nhật...' : 'Làm mới'}</span>
        </button>
      </div>

      {currentUserProfile && (
        <div
          data-testid="leaderboard-self-summary"
          className="p-3 rounded-xl bg-[#EADFCC]/65 border border-[#F6C453]/55 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-semibold text-[#2B2118] truncate">
              Thứ hạng của bạn ({currentUserProfile.displayName}):{' '}
              <span className="font-mono-num text-[#C8282E]">
                {myRank > 0 ? `#${myRank} trong Top 10` : 'Chưa lọt Top 10'}
              </span>
            </p>
            <HonorTitleBadge
              highestRealmIndex={resolvedHighest}
              showRealmLabel
            />
          </div>
          <span className="font-mono-num text-xs font-bold text-[#1E5B3A] shrink-0">
            {currentUserTuVi.toLocaleString('vi-VN')} điểm
          </span>
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-16 rounded-xl bg-[#EADFCC]/55 border border-[#F6C453]/30 animate-pulse"
            />
          ))}
        </div>
      ) : errorMsg ? (
        <div className="p-4 rounded-xl bg-[#FCE8EC] border border-[#C8282E]/45 text-xs text-[#7A191D] flex flex-wrap items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadLeaderboard(true)}
            className="min-h-[36px] px-3 rounded-lg bg-[#C8282E] text-[#FFF3E0] font-semibold hover:bg-[#A91E23] cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div className="p-6 text-center rounded-xl bg-[#FFF9F0]/80 border border-[#F6C453]/40 space-y-1">
          <p className="font-serif-vn text-sm font-bold text-[#2B2118]">
            Bảng xếp hạng đang trống
          </p>
          <p className="text-xs text-[#6E5F51]">
            Hãy bắt đầu tích lũy điểm để ghi danh vào bảng xếp hạng.
          </p>
        </div>
      ) : (
        <ol className="divide-y divide-[#F6C453]/30" data-testid="dai-nang-leaderboard-list">
          {entries.map((entry, idx) => {
            const rank = idx + 1;
            const isMe = Boolean(uid && entry.uid === uid);

            const rankBoxStyle =
              rank === 1
                ? 'bg-[#f7e7bf] text-[#8a5b14] border-2 border-[#F6C453]'
                : rank === 2
                  ? 'bg-[#dceee7] text-[#1f4e68] border border-[#3f8f7a]/65'
                  : rank === 3
                    ? 'bg-[#FCE8EC] text-[#C8282E] border border-[#C8282E]/55'
                    : 'bg-[#FFF9F0] text-[#6E5F51] border border-[#F6C453]/45';

            return (
              <li
                key={entry.uid}
                data-testid={`leaderboard-row-${rank}`}
                className={`py-3 px-2.5 first:pt-2 last:pb-2 rounded-xl flex items-center justify-between gap-3 transition-colors ${
                  isMe ? 'bg-[#FFF9F0] ring-1 ring-[#C8282E]/45' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono-num text-sm font-bold shrink-0 ${rankBoxStyle}`}
                    aria-label={`Hạng ${rank}`}
                  >
                    {rank === 1 ? (
                      <Crown className="w-5 h-5 text-[#b37b16]" />
                    ) : (
                      <span>{String(rank).padStart(2, '0')}</span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <p className="font-serif-vn text-sm sm:text-base font-bold text-[#2B2118] truncate">
                        {entry.displayName}
                      </p>
                      {isMe && (
                        <span className="text-[11px] font-semibold text-[#C8282E] shrink-0">
                          (Bạn)
                        </span>
                      )}
                    </div>
                    {/* Danh hiệu dựa trên cảnh giới cao nhất từng đạt, hiển thị ngay dưới tên */}
                    <HonorTitleBadge highestRealmIndex={entry.highestRealmIndex} />
                  </div>
                </div>

                <div className="text-right shrink-0 space-y-0.5">
                  <p className="font-mono-num text-sm sm:text-base font-bold text-[#C8282E]">
                    {entry.tuVi.toLocaleString('vi-VN')} điểm
                  </p>
                  <p className="font-mono-num text-[11px] text-[#6E5F51] inline-flex items-center justify-end gap-1">
                    <Flame className="w-3 h-3 text-[#F6C453]" />
                    <span>{entry.streakCount} ngày</span>
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </ScrollCard>
  );
};
