import React, { useRef, useEffect, useState } from 'react';
import { Trophy, Send, Zap, MessageSquare } from 'lucide-react';
import { CONSONANTS, VOWELS } from '../data/puzzles';
import { formatGBP } from './DemocracyPanels';

export interface LeaderboardEntry {
  username: string;
  points: number;
  solves: number;
}

export interface ChatMessage {
  id: string;
  username: string;
  text: string;
  tag?: 'vote' | 'solve' | 'duplicate' | 'system';
  note?: string;
}

/* -------------------------------------------------------------------------- */
/* Compact A–Z Letter Status & Quick-Vote Strip                                */
/* -------------------------------------------------------------------------- */
interface CompactLetterTrackerProps {
  guessedLetters: Set<string>;
  voteCounts: Record<string, number>;
  isVoting: boolean;
  onQuickVote: (letter: string) => void;
}

export const CompactLetterTracker: React.FC<CompactLetterTrackerProps> = ({
  guessedLetters,
  voteCounts,
  isVoting,
  onQuickVote,
}) => {
  const maxVotes = Math.max(0, ...Object.values(voteCounts));

  return (
    <div className="w-full rounded-xl bg-[#09132B]/90 border border-[#1E335C] px-3 py-2 shrink-0">
      <div className="flex flex-col sm:flex-row gap-2 items-stretch">
        {/* Consonants */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold text-[#8FA5CC]">
              Consonants · Cash Wedge × Matches
            </span>
            {isVoting && (
              <span className="text-[11px] font-semibold text-[#FFE08A]">
                Click or type A–Z to vote
              </span>
            )}
          </div>
          <div className="grid grid-cols-7 sm:grid-cols-11 lg:grid-cols-21 gap-1">
            {CONSONANTS.map((letter) => {
              const guessed = guessedLetters.has(letter);
              const count = voteCounts[letter] || 0;
              const isLeading = isVoting && count > 0 && count === maxVotes;

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={guessed || !isVoting}
                  onClick={() => onQuickVote(letter)}
                  title={
                    guessed
                      ? `${letter} already used`
                      : isVoting
                      ? `Vote for ${letter}${count ? ` (${count} votes)` : ''}`
                      : letter
                  }
                  className={`relative h-7 rounded font-bold text-xs transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FFE08A] ${
                    guessed
                      ? 'bg-[#081022] text-[#35476B] border border-[#13203D] line-through cursor-not-allowed'
                      : isLeading
                      ? 'bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] border border-[#FFF3C4] shadow-[0_0_10px_rgba(245,185,66,0.4)] cursor-pointer'
                      : count > 0 && isVoting
                      ? 'bg-[#1D3E82] text-white border border-[#F5B942]/75 cursor-pointer'
                      : isVoting
                      ? 'bg-[#122654] text-[#E2ECFF] border border-[#274480] hover:border-[#F5B942] hover:bg-[#1B3775] cursor-pointer'
                      : 'bg-[#0D1A38] text-[#7D94BD] border border-[#192C52] cursor-default'
                  }`}
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="hidden sm:block w-px bg-[#1E335C]" />

        {/* Vowels */}
        <div className="sm:w-[155px] shrink-0">
          <div className="text-[11px] font-semibold text-[#5EEAD4]/85 mb-1">
            Vowels · £0 Cash
          </div>
          <div className="grid grid-cols-5 gap-1">
            {VOWELS.map((letter) => {
              const guessed = guessedLetters.has(letter);
              const count = voteCounts[letter] || 0;
              const isLeading = isVoting && count > 0 && count === maxVotes;

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={guessed || !isVoting}
                  onClick={() => onQuickVote(letter)}
                  title={
                    guessed
                      ? `${letter} already used`
                      : isVoting
                      ? `Vote for vowel ${letter}${count ? ` (${count} votes)` : ''}`
                      : letter
                  }
                  className={`relative h-7 rounded font-bold text-xs transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#5EEAD4] ${
                    guessed
                      ? 'bg-[#081022] text-[#35476B] border border-[#13203D] line-through cursor-not-allowed'
                      : isLeading
                      ? 'bg-gradient-to-b from-[#2DD4BF] to-[#0D9488] text-[#04121A] border border-[#A7F3D0] shadow-[0_0_10px_rgba(45,212,191,0.45)] cursor-pointer'
                      : count > 0 && isVoting
                      ? 'bg-[#0E6078] text-white border border-[#2DD4BF] cursor-pointer'
                      : isVoting
                      ? 'bg-[#0D2745] text-[#99F6E4] border border-[#18516B] hover:border-[#2DD4BF] cursor-pointer'
                      : 'bg-[#0C1D3A] text-[#5F8A9C] border border-[#163150] cursor-default'
                  }`}
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Session Leaderboard                                                         */
/* -------------------------------------------------------------------------- */
interface SessionLeaderboardProps {
  entries: LeaderboardEntry[];
  lastWinnerUsername: string | null;
}

export const SessionLeaderboard: React.FC<SessionLeaderboardProps> = ({
  entries,
  lastWinnerUsername,
}) => {
  return (
    <div className="h-full min-h-[190px] rounded-xl bg-[#09132B]/95 border border-[#1E335C] flex flex-col overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[#1A2F5A] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <Trophy className="w-4 h-4 text-[#F5B942]" />
          <h2
            className="text-sm font-bold uppercase tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Session Leaderboard
          </h2>
        </div>
        <span className="text-[11px] text-[#8FA5CC] tabular-nums">
          {entries.length} {entries.length === 1 ? 'player' : 'players'}
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2">
        {entries.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-2 py-4">
            <p className="text-xs font-medium text-[#9DB2D6]">
              No solvers yet this session.
            </p>
            <p className="text-[11px] text-[#6A81AB] mt-1">
              Type the full puzzle phrase in chat at any time to win the Round Pot!
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-[#15284E]">
            {entries.map((entry, idx) => {
              const isRecent = entry.username === lastWinnerUsername;
              return (
                <li
                  key={entry.username}
                  className={`py-1.5 px-1.5 rounded flex items-center justify-between gap-2 ${
                    isRecent ? 'bg-[#F5B942]/10' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 text-xs font-bold tabular-nums shrink-0 ${
                        idx === 0
                          ? 'text-[#FFE08A]'
                          : idx === 1
                          ? 'text-[#CBD5E1]'
                          : idx === 2
                          ? 'text-[#F59E0B]'
                          : 'text-[#6E85B2]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {entry.username}
                      </div>
                      <div className="text-[10px] text-[#8FA5CC]">
                        {entry.solves} {entry.solves === 1 ? 'solve' : 'solves'}
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-sm font-bold text-[#FFE08A] tabular-nums whitespace-nowrap shrink-0"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {formatGBP(entry.points)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Stream Chat Input & Vote Burst Simulator                                    */
/* -------------------------------------------------------------------------- */
interface StreamChatPanelProps {
  messages: ChatMessage[];
  username: string;
  isVoting: boolean;
  onUsernameChange: (name: string) => void;
  onSendMessage: (username: string, text: string) => void;
  onSimulateBurst: () => void;
}

export const StreamChatPanel: React.FC<StreamChatPanelProps> = ({
  messages,
  username,
  isVoting,
  onUsernameChange,
  onSendMessage,
  onSimulateBurst,
}) => {
  const [draft, setDraft] = useState('');
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedMsg = draft.trim();
    if (!cleanedMsg) return;
    const finalUser = username.trim() || 'Viewer1';
    onSendMessage(finalUser, cleanedMsg);
    setDraft('');
  };

  return (
    <div className="h-full min-h-[210px] rounded-xl bg-[#09132B]/95 border border-[#1E335C] flex flex-col overflow-hidden">
      {/* Header + Simulate Burst Button */}
      <div className="px-3 py-2 border-b border-[#1A2F5A] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <MessageSquare className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
          <h2
            className="text-sm font-bold uppercase tracking-wide text-white truncate"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Live Chat · Instant Solve
          </h2>
        </div>

        <button
          type="button"
          onClick={onSimulateBurst}
          disabled={!isVoting}
          title={
            isVoting
              ? 'Simulate 12 viewers voting on letters right now'
              : 'Wait for the voting countdown to simulate votes'
          }
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed ${
            isVoting
              ? 'bg-gradient-to-r from-[#0E7490] to-[#0D9488] text-white hover:brightness-110 shadow-[0_0_12px_rgba(45,212,191,0.3)]'
              : 'bg-[#101F42] text-[#5C739C] border border-[#1C315C]'
          }`}
        >
          <Zap className="w-3 h-3 shrink-0" />
          <span>Simulate Burst of Votes</span>
        </button>
      </div>

      {/* Scrollable Chat Log */}
      <div
        ref={feedRef}
        className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-1 text-xs"
      >
        {messages.length === 0 ? (
          <div className="text-[#7890B8] py-2">
            Type a single letter (<strong className="text-[#CBD5E1]">A–Z</strong>) during voting, or type the complete phrase anytime for an <strong className="text-[#FFE08A]">Instant Solve</strong>.
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="leading-snug break-words">
              {msg.tag === 'system' ? (
                <span className="text-[#8FA5CC] italic">{msg.text}</span>
              ) : (
                <>
                  <span
                    className={`font-semibold mr-1.5 ${
                      msg.tag === 'solve'
                        ? 'text-[#FFE08A]'
                        : msg.tag === 'vote'
                        ? 'text-[#5EEAD4]'
                        : 'text-[#93C5FD]'
                    }`}
                  >
                    {msg.username}:
                  </span>
                  <span
                    className={
                      msg.tag === 'solve'
                        ? 'text-[#FFF3C4] font-bold'
                        : 'text-[#E2ECFF]'
                    }
                  >
                    {msg.text}
                  </span>
                  {msg.note && (
                    <span className="ml-1.5 text-[10px] font-medium text-[#8FA5CC]">
                      · {msg.note}
                    </span>
                  )}
                </>
              )}
            </div>
          ))
        )}
      </div>

      {/* Compact Username + Message Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-2 border-t border-[#1A2F5A] bg-[#060E23] flex items-center gap-1.5 shrink-0"
      >
        <input
          type="text"
          value={username}
          onChange={(e) => onUsernameChange(e.target.value)}
          maxLength={16}
          aria-label="Chat username"
          placeholder="Username"
          className="w-24 sm:w-28 shrink-0 rounded-lg bg-[#0C1938] border border-[#243D70] px-2.5 py-1.5 text-xs font-semibold text-[#5EEAD4] placeholder-[#5B729C] focus:outline-none focus:border-[#5EEAD4]"
        />
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Chat message — single letter to vote or full phrase to solve"
          placeholder={
            isVoting
              ? 'Letter (A–Z) or full phrase...'
              : 'Type full phrase to Instant Solve...'
          }
          autoComplete="off"
          className="flex-1 min-w-0 rounded-lg bg-[#0C1938] border border-[#243D70] px-2.5 py-1.5 text-xs text-white placeholder-[#5B729C] focus:outline-none focus:border-[#F5B942]"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Send chat message"
          className="p-1.5 rounded-lg bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] disabled:opacity-40 hover:brightness-110 transition-all shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
