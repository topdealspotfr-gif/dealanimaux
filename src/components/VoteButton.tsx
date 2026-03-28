'use client';

import { useState } from 'react';
import clsx from 'clsx';

interface VoteButtonProps {
  dealId: string;
  currentVotes: number;
}

export default function VoteButton({ dealId, currentVotes }: VoteButtonProps) {
  const [votes, setVotes] = useState(currentVotes);
  const [userVote, setUserVote] = useState<1 | -1 | 0>(0);
  const [loading, setLoading] = useState(false);

  async function handleVote(value: 1 | -1) {
    if (loading) return;

    const newVote = userVote === value ? 0 : value;
    const delta = newVote - userVote;

    setUserVote(newVote as 0 | 1 | -1);
    setVotes((v) => v + delta);
    setLoading(true);

    try {
      await fetch('/api/votes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dealId, value: delta }),
      });
    } catch {
      // revert on error
      setUserVote(userVote);
      setVotes(currentVotes);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-1 bg-gray-50 rounded-xl p-1">
      <button
        onClick={() => handleVote(1)}
        className={clsx(
          'text-lg p-1 rounded-lg transition-all',
          userVote === 1
            ? 'text-orange-500 bg-orange-100'
            : 'text-gray-400 hover:text-orange-400 hover:bg-orange-50'
        )}
        aria-label="Voter positif"
      >
        🔥
      </button>
      <span
        className={clsx(
          'text-sm font-bold min-w-[2rem] text-center',
          votes > 0 ? 'text-orange-600' : votes < 0 ? 'text-gray-400' : 'text-gray-500'
        )}
      >
        {votes > 0 ? `+${votes}` : votes}
      </span>
      <button
        onClick={() => handleVote(-1)}
        className={clsx(
          'text-lg p-1 rounded-lg transition-all',
          userVote === -1
            ? 'text-gray-600 bg-gray-200'
            : 'text-gray-300 hover:text-gray-500 hover:bg-gray-100'
        )}
        aria-label="Voter négatif"
      >
        👎
      </button>
    </div>
  );
}
