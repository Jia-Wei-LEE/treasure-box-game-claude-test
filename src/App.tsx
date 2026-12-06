import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Button } from './components/ui/button';
import closedChest from './assets/treasure_closed.png';
import treasureChest from './assets/treasure_opened.png';
import skeletonChest from './assets/treasure_opened_skeleton.png';
import keyCursor from './assets/key.png';
import chestOpenSound from './audios/chest_open.mp3';
import evilLaughSound from './audios/chest_open_with_evil_laugh.mp3';
import AuthScreen from './AuthScreen';
import { getMe, getScores, saveScore, signOut, type GameResult, type ScoreHistory, type User } from './api';

interface Box {
  id: number;
  isOpen: boolean;
  hasTreasure: boolean;
}

type Mode = 'loading' | 'auth' | 'user' | 'guest';

const getResult = (score: number): GameResult =>
  score > 0 ? 'Win' : score === 0 ? 'Tie' : 'Loss';

const RESULT_STYLES: Record<GameResult, { label: GameResult; emoji: string; color: string; bg: string; border: string }> = {
  Win: { label: 'Win', emoji: '🏆', color: '#15803d', bg: '#dcfce7', border: '#86efac' },
  Tie: { label: 'Tie', emoji: '🤝', color: '#a16207', bg: '#fef9c3', border: '#fde047' },
  Loss: { label: 'Loss', emoji: '💀', color: '#b91c1c', bg: '#fee2e2', border: '#fca5a5' },
};

export default function App() {
  const [mode, setMode] = useState<Mode>('loading');
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    getMe()
      .then((u) => {
        setUser(u);
        setMode('user');
      })
      .catch(() => setMode('auth'));
  }, []);

  const handleSignOut = async () => {
    await signOut().catch(() => {});
    setUser(null);
    setMode('auth');
  };

  if (mode === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-amber-50 to-amber-100 flex items-center justify-center">
        <p className="text-amber-800">Loading…</p>
      </div>
    );
  }

  if (mode === 'auth') {
    return (
      <AuthScreen
        onAuthenticated={(u) => {
          setUser(u);
          setMode('user');
        }}
        onGuest={() => setMode('guest')}
      />
    );
  }

  return (
    <Game
      key={user ? `user-${user.id}` : 'guest'}
      user={mode === 'user' ? user : null}
      onSignOut={handleSignOut}
      onSignIn={() => setMode('auth')}
    />
  );
}

interface GameProps {
  user: User | null; // null = guest mode, nothing is stored
  onSignOut: () => void;
  onSignIn: () => void;
}

function Game({ user, onSignOut, onSignIn }: GameProps) {
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [score, setScore] = useState(0);
  const [gameEnded, setGameEnded] = useState(false);
  const [history, setHistory] = useState<ScoreHistory | null>(null);

  const refreshHistory = () => {
    if (!user) return;
    getScores().then(setHistory).catch(() => {});
  };

  // Load the signed-in user's history on mount
  useEffect(() => {
    refreshHistory();
  }, []);

  // Save the final score once per game for signed-in users (guests store nothing)
  useEffect(() => {
    if (!gameEnded || !user) return;
    saveScore(score, getResult(score))
      .then(refreshHistory)
      .catch(() => {});
  }, [gameEnded]);

  const initializeGame = () => {
    // Randomly assign treasure to one box
    const treasureBoxIndex = Math.floor(Math.random() * 3);
    const newBoxes: Box[] = Array.from({ length: 3 }, (_, index) => ({
      id: index,
      isOpen: false,
      hasTreasure: index === treasureBoxIndex,
    }));
    
    setBoxes(newBoxes);
    setScore(0);
    setGameEnded(false);
  };

  // Initialize game automatically when component mounts
  useEffect(() => {
    initializeGame();
  }, []);

  const openBox = (boxId: number) => {
    if (gameEnded) return;

    const targetBox = boxes.find(box => box.id === boxId);
    if (targetBox && !targetBox.isOpen) {
      new Audio(targetBox.hasTreasure ? chestOpenSound : evilLaughSound).play();
    }

    setBoxes(prevBoxes => {
      const updatedBoxes = prevBoxes.map(box => {
        if (box.id === boxId && !box.isOpen) {
          const newScore = box.hasTreasure ? score + 150 : score - 50;
          setScore(newScore);
          return { ...box, isOpen: true };
        }
        return box;
      });
      
      // Check if treasure is found or all boxes are opened
      const treasureFound = updatedBoxes.some(box => box.isOpen && box.hasTreasure);
      const allOpened = updatedBoxes.every(box => box.isOpen);
      if (treasureFound || allOpened) {
        setGameEnded(true);
      }
      
      return updatedBoxes;
    });
  };

  const resetGame = () => {
    initializeGame();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-amber-100 flex flex-col items-center justify-center p-8">
      <div
        className="text-amber-900 text-sm"
        style={{ position: 'absolute', top: '1rem', right: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}
      >
        <span>
          {user ? (
            <>Signed in as <strong>{user.username}</strong></>
          ) : (
            <>🎲 Guest mode · scores not saved</>
          )}
        </span>
        <Button
          size="sm"
          onClick={user ? onSignOut : onSignIn}
          className="bg-amber-600 hover:bg-amber-700 text-white"
        >
          {user ? 'Sign Out' : 'Sign In'}
        </Button>
      </div>

      <div className="text-center mb-8">
        <h1 className="text-4xl mb-4 text-amber-900">🏴‍☠️ Treasure Hunt Game 🏴‍☠️</h1>
        <p className="text-amber-800 mb-4">
          Click on the treasure chests to discover what's inside!
        </p>
        <p className="text-amber-700 text-sm">
          💰 Treasure: +$150 | 💀 Skeleton: -$50
        </p>
      </div>

      <div className="mb-8" style={{ position: 'relative' }}>
        <div className="text-2xl text-center p-4 bg-amber-200/80 backdrop-blur-sm rounded-lg shadow-lg border-2 border-amber-400">
          <span className="text-amber-900">Current Score: </span>
          <span className={`${score >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            ${score}
          </span>
        </div>

        {gameEnded && (() => {
          const result = RESULT_STYLES[getResult(score)];
          return (
            <motion.div
              key={result.label}
              initial={{ opacity: 0, scale: 0.5, x: -10 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 15 }}
              style={{
                position: 'absolute',
                left: '100%',
                top: '50%',
                translate: '0 -50%',
                marginLeft: '1rem',
                padding: '0.5rem 1rem',
                borderRadius: '9999px',
                border: `2px solid ${result.border}`,
                background: result.bg,
                color: result.color,
                fontSize: '1.5rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
              }}
            >
              {result.emoji} {result.label}
            </motion.div>
          );
        })()}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            {boxes.map((box) => (
              <motion.div
                key={box.id}
                className="flex flex-col items-center"
                style={{
                  cursor: !box.isOpen && !gameEnded
                    ? `url(${keyCursor}) 24 24, pointer`
                    : 'default',
                }}
                whileHover={{ scale: box.isOpen ? 1 : 1.05 }}
                whileTap={{ scale: box.isOpen ? 1 : 0.95 }}
                onClick={() => openBox(box.id)}
              >
                <motion.div
                  initial={{ rotateY: 0 }}
                  animate={{ 
                    rotateY: box.isOpen ? 180 : 0,
                    scale: box.isOpen ? 1.1 : 1
                  }}
                  transition={{ 
                    duration: 0.6,
                    ease: "easeInOut"
                  }}
                  className="relative"
                >
                  <img
                    src={box.isOpen 
                      ? (box.hasTreasure ? treasureChest : skeletonChest)
                      : closedChest
                    }
                    alt={box.isOpen 
                      ? (box.hasTreasure ? "Treasure!" : "Skeleton!")
                      : "Treasure Chest"
                    }
                    className="w-48 h-48 object-contain drop-shadow-lg"
                  />
                  
                  {box.isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3, duration: 0.5 }}
                      className="absolute -top-8 left-1/2 transform -translate-x-1/2"
                    >
                      {box.hasTreasure ? (
                        <div className="text-2xl animate-bounce">✨💰✨</div>
                      ) : (
                        <div className="text-2xl animate-pulse">💀👻💀</div>
                      )}
                    </motion.div>
                  )}
                </motion.div>
                
                <div className="mt-4 text-center">
                  {box.isOpen ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.4, duration: 0.3 }}
                      className={`text-lg p-2 rounded-lg ${
                        box.hasTreasure 
                          ? 'bg-green-100 text-green-800 border border-green-300' 
                          : 'bg-red-100 text-red-800 border border-red-300'
                      }`}
                    >
                      {box.hasTreasure ? '+$150' : '-$50'}
                    </motion.div>
                  ) : (
                    <div className="text-amber-700 p-2">
                      Click to open!
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
      </div>

      {gameEnded && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <div className="mb-4 p-6 bg-amber-200/80 backdrop-blur-sm rounded-xl shadow-lg border-2 border-amber-400">
                <h2 className="text-2xl mb-2 text-amber-900">Game Over!</h2>
                <p className="text-lg text-amber-800">
                  Final Score: <span className={`${score >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ${score}
                  </span>
                </p>
                <p className="text-sm text-amber-600 mt-2">
                  {boxes.some(box => box.isOpen && box.hasTreasure) 
                    ? 'Treasure found! Well done, treasure hunter! 🎉' 
                    : 'No treasure found this time! Better luck next time! 💀'}
                </p>
              </div>
              
              <Button 
                onClick={resetGame}
                className="text-lg px-8 py-4 bg-amber-600 hover:bg-amber-700 text-white"
              >
                Play Again
              </Button>
            </motion.div>
          )}

      {user && history && (
        <div
          className="bg-amber-200/80 rounded-xl shadow-lg border-2 border-amber-400 text-amber-900"
          style={{ marginTop: '2rem', padding: '1rem 1.5rem', width: '100%', maxWidth: '24rem' }}
        >
          <h3 style={{ fontWeight: 700, fontSize: '1.125rem', marginBottom: '0.5rem' }}>📜 Your History</h3>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }} className="text-sm">
            <span>Games: <strong>{history.stats.games}</strong></span>
            <span>Best: <strong>${history.stats.best}</strong></span>
            <span>
              Total:{' '}
              <strong className={history.stats.total >= 0 ? 'text-green-600' : 'text-red-600'}>
                ${history.stats.total}
              </strong>
            </span>
          </div>
          {history.recent.length === 0 ? (
            <p className="text-sm text-amber-700">No games yet. Open a chest!</p>
          ) : (
            <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }} className="text-sm">
              {history.recent.map((row) => (
                <li key={row.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>
                    {RESULT_STYLES[row.result].emoji} {row.result}
                  </span>
                  <span className={row.score >= 0 ? 'text-green-600' : 'text-red-600'}>${row.score}</span>
                  <span className="text-amber-700">
                    {new Date(row.played_at.replace(' ', 'T') + 'Z').toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
