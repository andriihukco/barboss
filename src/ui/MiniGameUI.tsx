import React, { useEffect, useState } from 'react';
import { WashingAction } from './minigames/WashingStation';
import { CocktailRecipe } from './minigames/CocktailStation';

interface MiniGameUIProps {
  gameType: 'washing' | 'cocktail' | 'chess' | null;
  onClose: () => void;
}

export const MiniGameUI: React.FC<MiniGameUIProps> = ({ gameType, onClose }) => {
  if (!gameType) return null;

  return (
    <div className="mini-game-overlay">
      {gameType === 'washing' && <WashingGameUI onClose={onClose} />}
      {gameType === 'cocktail' && <CocktailGameUI onClose={onClose} />}
      {gameType === 'chess' && <ChessGameUI onClose={onClose} />}
    </div>
  );
};

interface WashingGameUIProps {
  onClose: () => void;
}

const WashingGameUI: React.FC<WashingGameUIProps> = ({ onClose }) => {
  const [dishProgress, setDishProgress] = useState({
    dirt: 70,
    soap: 0,
    wet: 0,
    scrubbed: 0,
  });
  const [score, setScore] = useState(0);
  const [dishesCompleted, setDishesCompleted] = useState(0);

  const performAction = (action: WashingAction) => {
    setDishProgress(prev => {
      const updated = { ...prev };
      
      switch (action) {
        case 'rinse':
          updated.wet = Math.min(100, prev.wet + 20);
          updated.soap = Math.max(0, prev.soap - 10);
          break;
        case 'soap':
          updated.soap = Math.min(100, prev.soap + 25);
          break;
        case 'scrub':
          const effectiveness = (prev.soap / 100) * (prev.wet / 100);
          updated.dirt = Math.max(0, prev.dirt - 15 * (0.3 + 0.7 * effectiveness));
          updated.scrubbed += 10;
          updated.soap = Math.max(0, prev.soap - 5);
          break;
        case 'dry':
          updated.wet = Math.max(0, prev.wet - 20);
          updated.soap = Math.max(0, prev.soap - 15);
          break;
      }
      
      return updated;
    });
  };

  useEffect(() => {
    if (dishProgress.dirt < 5 && dishProgress.wet < 10 && dishProgress.soap < 5) {
      const dishScore = Math.round(100 - dishProgress.scrubbed);
      setScore(prev => prev + dishScore);
      setDishesCompleted(prev => prev + 1);
      setDishProgress({ dirt: 60 + Math.random() * 30, soap: 0, wet: 0, scrubbed: 0 });
    }
  }, [dishProgress]);

  return (
    <div className="washing-game-ui">
      <div className="game-header">
        <h2>🧼 Wash Dishes</h2>
        <button onClick={onClose} className="close-btn">✕</button>
      </div>

      <div className="game-stats">
        <div>Score: {score}</div>
        <div>Dishes: {dishesCompleted}</div>
      </div>

      <div className="dish-status">
        <div className="status-bar">
          <label>Dirt</label>
          <div className="progress-bar">
            <div 
              className="progress-fill dirt" 
              style={{ width: `${dishProgress.dirt}%` }}
            />
          </div>
          <span>{Math.round(dishProgress.dirt)}%</span>
        </div>

        <div className="status-bar">
          <label>Soap</label>
          <div className="progress-bar">
            <div 
              className="progress-fill soap" 
              style={{ width: `${dishProgress.soap}%` }}
            />
          </div>
          <span>{Math.round(dishProgress.soap)}%</span>
        </div>

        <div className="status-bar">
          <label>Wetness</label>
          <div className="progress-bar">
            <div 
              className="progress-fill wet" 
              style={{ width: `${dishProgress.wet}%` }}
            />
          </div>
          <span>{Math.round(dishProgress.wet)}%</span>
        </div>
      </div>

      <div className="action-buttons">
        <button 
          className="action-btn rinse"
          onClick={() => performAction('rinse')}
        >
          💧 Rinse
        </button>
        <button 
          className="action-btn soap"
          onClick={() => performAction('soap')}
        >
          🧴 Soap
        </button>
        <button 
          className="action-btn scrub"
          onClick={() => performAction('scrub')}
        >
          🧽 Scrub
        </button>
        <button 
          className="action-btn dry"
          onClick={() => performAction('dry')}
        >
          🧻 Dry
        </button>
      </div>

      <div className="game-instructions">
        <p><strong>How to play:</strong></p>
        <ol>
          <li>Rinse the dish with water</li>
          <li>Apply soap</li>
          <li>Scrub while wet and soapy</li>
          <li>Dry when clean</li>
        </ol>
      </div>
    </div>
  );
};

interface CocktailGameUIProps {
  onClose: () => void;
}

const CocktailGameUI: React.FC<CocktailGameUIProps> = ({ onClose }) => {
  const [currentRecipe, setCurrentRecipe] = useState<CocktailRecipe | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [score, setScore] = useState(0);
  const [cocktailsMade, setCocktailsMade] = useState(0);

  const recipes: CocktailRecipe[] = [
    {
      name: 'Mojito',
      difficulty: 2,
      price: 150,
      ingredients: ['rum', 'lime', 'mint', 'syrup'],
      steps: [
        { type: 'muddle' },
        { type: 'pour', ingredient: 'rum', amount: 50 },
        { type: 'shake', duration: 3 },
      ],
    },
    {
      name: 'Margarita',
      difficulty: 3,
      price: 180,
      ingredients: ['tequila', 'triple-sec', 'lime'],
      steps: [
        { type: 'pour', ingredient: 'tequila', amount: 50 },
        { type: 'pour', ingredient: 'triple-sec', amount: 30 },
        { type: 'shake', duration: 3 },
        { type: 'strain' },
      ],
    },
  ];

  const startRecipe = (recipe: CocktailRecipe) => {
    setCurrentRecipe(recipe);
    setCurrentStep(0);
  };

  const executeStep = () => {
    if (!currentRecipe || currentStep >= currentRecipe.steps.length) return;
    
    setCurrentStep(prev => prev + 1);
    
    if (currentStep + 1 >= currentRecipe.steps.length) {
      const quality = 70 + Math.random() * 30;
      setScore(prev => prev + Math.round(quality));
      setCocktailsMade(prev => prev + 1);
      setCurrentRecipe(null);
      setCurrentStep(0);
    }
  };

  return (
    <div className="cocktail-game-ui">
      <div className="game-header">
        <h2>🍸 Make Cocktails</h2>
        <button onClick={onClose} className="close-btn">✕</button>
      </div>

      <div className="game-stats">
        <div>Score: {score}</div>
        <div>Cocktails: {cocktailsMade}</div>
      </div>

      {!currentRecipe ? (
        <div className="recipe-selection">
          <h3>Select a Recipe</h3>
          <div className="recipe-list">
            {recipes.map(recipe => (
              <button
                key={recipe.name}
                className="recipe-btn"
                onClick={() => startRecipe(recipe)}
              >
                <div className="recipe-name">{recipe.name}</div>
                <div className="recipe-difficulty">
                  {'⭐'.repeat(recipe.difficulty)}
                </div>
                <div className="recipe-price">{recipe.price} ₴</div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="recipe-progress">
          <h3>Making: {currentRecipe.name}</h3>
          
          <div className="steps-progress">
            {currentRecipe.steps.map((step, idx) => (
              <div 
                key={idx}
                className={`step ${idx === currentStep ? 'active' : idx < currentStep ? 'completed' : ''}`}
              >
                <div className="step-number">{idx + 1}</div>
                <div className="step-name">{step.type}</div>
              </div>
            ))}
          </div>

          {currentStep < currentRecipe.steps.length && (
            <div className="current-step">
              <p>Step {currentStep + 1}: <strong>{currentRecipe.steps[currentStep].type}</strong></p>
              <button 
                className="execute-btn"
                onClick={executeStep}
              >
                Execute Step
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface ChessGameUIProps {
  onClose: () => void;
}

const ChessGameUI: React.FC<ChessGameUIProps> = ({ onClose }) => {
  const [currentTurn] = useState<'white' | 'black'>('white');
  const [moveCount] = useState(0);

  return (
    <div className="chess-game-ui">
      <div className="game-header">
        <h2>♟️ Chess</h2>
        <button onClick={onClose} className="close-btn">✕</button>
      </div>

      <div className="game-stats">
        <div>Turn: {currentTurn}</div>
        <div>Moves: {moveCount}</div>
      </div>

      <div className="chess-info">
        <p>Use the 3D board in the game room to play.</p>
        <p>Click on a piece to select it, then click on a valid square to move.</p>
      </div>
    </div>
  );
};
