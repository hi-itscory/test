import React, { useEffect, useState } from 'react';

interface TimerProps {
  startTime: Date;
  onTimeUp?: () => void;
  timeLimit?: number; // in minutes
}

export const Timer: React.FC<TimerProps> = ({ startTime, onTimeUp, timeLimit }) => {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime.getTime()) / 1000);
      setElapsedSeconds(elapsed);

      if (timeLimit && elapsed >= timeLimit * 60 && onTimeUp) {
        onTimeUp();
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [startTime, timeLimit, onTimeUp]);

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getRemainingTime = () => {
    if (!timeLimit) return null;
    const remaining = timeLimit * 60 - elapsedSeconds;
    return remaining > 0 ? remaining : 0;
  };

  const remainingSeconds = getRemainingTime();
  const isRunningOut = remainingSeconds !== null && remainingSeconds < 300; // less than 5 minutes

  return (
    <div className={`timer ${isRunningOut ? 'warning' : ''}`}>
      <span className="timer-label">
        {timeLimit ? 'Time Remaining' : 'Time Elapsed'}:
      </span>
      <span className="timer-value">
        {formatTime(remainingSeconds !== null ? remainingSeconds : elapsedSeconds)}
      </span>
    </div>
  );
};
