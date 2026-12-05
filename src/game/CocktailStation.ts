import * as THREE from 'three';

export interface CocktailRecipe {
  name: string;
  ingredients: string[];
  steps: CocktailStep[];
  difficulty: number; // 1-5
  price: number;
}

export type CocktailStep = 
  | { type: 'pour'; ingredient: string; amount: number } // amount in ml
  | { type: 'shake'; duration: number } // duration in seconds
  | { type: 'stir'; duration: number }
  | { type: 'muddle' }
  | { type: 'strain' }
  | { type: 'garnish'; item: string };

export interface Ingredient {
  id: string;
  name: string;
  color: string;
  alcoholContent: number; // 0-100
  category: 'spirit' | 'mixer' | 'garnish' | 'syrup';
}

/**
 * Interactive cocktail making station for barman gameplay
 */
export class CocktailStation {
  readonly root = new THREE.Group();
  private bottles: Map<string, THREE.Group> = new Map();
  private shaker!: THREE.Group;
  private currentGlass: THREE.Mesh | null = null;
  private currentRecipe: CocktailRecipe | null = null;
  private currentStep = 0;
  private ingredients: Map<string, Ingredient> = new Map();
  
  // Animation state
  private isShaking = false;
  private shakingTime = 0;
  
  // Liquid in glass
  private liquidLevel = 0;
  private liquidColor = new THREE.Color('#ffffff');
  private liquidMesh: THREE.Mesh | null = null;

  // Callbacks
  onCocktailComplete?: (cocktail: string, quality: number) => void;
  onStepComplete?: (step: number, total: number) => void;

  constructor(position: THREE.Vector3) {
    this.root.position.copy(position);
    this.setupIngredients();
    this.createStation();
    this.createBottles();
    this.createShaker();
  }

  private setupIngredients(): void {
    const ingredients: Ingredient[] = [
      { id: 'vodka', name: 'Vodka', color: '#f0f0f0', alcoholContent: 40, category: 'spirit' },
      { id: 'rum', name: 'Rum', color: '#d4a574', alcoholContent: 40, category: 'spirit' },
      { id: 'gin', name: 'Gin', color: '#e8f4f8', alcoholContent: 40, category: 'spirit' },
      { id: 'tequila', name: 'Tequila', color: '#f4e4c1', alcoholContent: 40, category: 'spirit' },
      { id: 'whiskey', name: 'Whiskey', color: '#b87333', alcoholContent: 40, category: 'spirit' },
      { id: 'triple-sec', name: 'Triple Sec', color: '#ffebcd', alcoholContent: 20, category: 'spirit' },
      { id: 'orange-juice', name: 'Orange Juice', color: '#ff8c00', alcoholContent: 0, category: 'mixer' },
      { id: 'cranberry', name: 'Cranberry', color: '#dc143c', alcoholContent: 0, category: 'mixer' },
      { id: 'lime-juice', name: 'Lime Juice', color: '#90ee90', alcoholContent: 0, category: 'mixer' },
      { id: 'cola', name: 'Cola', color: '#3d1f00', alcoholContent: 0, category: 'mixer' },
      { id: 'tonic', name: 'Tonic Water', color: '#f0f8ff', alcoholContent: 0, category: 'mixer' },
      { id: 'simple-syrup', name: 'Simple Syrup', color: '#fffacd', alcoholContent: 0, category: 'syrup' },
      { id: 'grenadine', name: 'Grenadine', color: '#ff0000', alcoholContent: 0, category: 'syrup' },
      { id: 'mint', name: 'Mint', color: '#00ff00', alcoholContent: 0, category: 'garnish' },
      { id: 'lime', name: 'Lime Wedge', color: '#32cd32', alcoholContent: 0, category: 'garnish' },
      { id: 'cherry', name: 'Cherry', color: '#ff0000', alcoholContent: 0, category: 'garnish' },
    ];

    for (const ing of ingredients) {
      this.ingredients.set(ing.id, ing);
    }
  }

  private createStation(): void {
    // Bar counter section
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(2, 0.05, 1),
      new THREE.MeshStandardMaterial({ 
        color: '#3a2817',
        roughness: 0.4,
        metalness: 0.1,
      })
    );
    counter.position.y = 1;
    counter.receiveShadow = true;
    this.root.add(counter);

    // Bottle rack on wall
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.8, 0.1),
      new THREE.MeshStandardMaterial({ 
        color: '#654321',
        roughness: 0.6,
      })
    );
    rack.position.set(0, 1.6, -0.45);
    this.root.add(rack);

    // Work mat
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.01, 0.6),
      new THREE.MeshStandardMaterial({ 
        color: '#2d4a2b',
        roughness: 0.9,
      })
    );
    mat.position.set(0, 1.03, 0.1);
    this.root.add(mat);

    // Ice bucket
    const iceBucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.1, 0.15, 16),
      new THREE.MeshStandardMaterial({ 
        color: '#c0c0c0',
        metalness: 0.8,
        roughness: 0.2,
      })
    );
    iceBucket.position.set(0.6, 1.08, 0.1);
    this.root.add(iceBucket);

    // Strainer
    const strainer = new THREE.Mesh(
      new THREE.TorusGeometry(0.06, 0.01, 8, 16),
      new THREE.MeshStandardMaterial({ 
        color: '#silver',
        metalness: 0.9,
        roughness: 0.1,
      })
    );
    strainer.position.set(-0.5, 1.03, 0.2);
    strainer.rotation.x = -Math.PI / 2;
    this.root.add(strainer);

    // Jigger (measuring tool)
    const jigger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.04, 0.08, 8),
      new THREE.MeshStandardMaterial({ 
        color: '#silver',
        metalness: 0.9,
        roughness: 0.1,
      })
    );
    jigger.position.set(-0.4, 1.04, 0.1);
    this.root.add(jigger);
  }

  private createBottles(): void {
    const bottlePositions = [
      [-0.9, 1.6, -0.4],
      [-0.6, 1.6, -0.4],
      [-0.3, 1.6, -0.4],
      [0, 1.6, -0.4],
      [0.3, 1.6, -0.4],
      [0.6, 1.6, -0.4],
      [0.9, 1.6, -0.4],
      [-0.75, 1.9, -0.4],
      [-0.45, 1.9, -0.4],
      [-0.15, 1.9, -0.4],
      [0.15, 1.9, -0.4],
      [0.45, 1.9, -0.4],
      [0.75, 1.9, -0.4],
    ];

    const ingredientIds = Array.from(this.ingredients.keys());
    
    bottlePositions.forEach((pos, i) => {
      if (i >= ingredientIds.length) return;
      
      const ingredientId = ingredientIds[i];
      const ingredient = this.ingredients.get(ingredientId)!;
      
      if (ingredient.category === 'garnish') return; // Garnishes don't have bottles
      
      const bottle = this.createBottle(ingredient);
      bottle.position.set(pos[0], pos[1], pos[2]);
      bottle.userData.ingredientId = ingredientId;
      bottle.userData.selectable = true;
      
      this.root.add(bottle);
      this.bottles.set(ingredientId, bottle);
    });
  }

  private createBottle(ingredient: Ingredient): THREE.Group {
    const group = new THREE.Group();

    // Bottle body
    const bodyGeometry = new THREE.CylinderGeometry(0.04, 0.045, 0.25, 8);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: ingredient.color,
      transparent: true,
      opacity: 0.6,
      roughness: 0.1,
      metalness: 0.1,
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    group.add(body);

    // Bottle neck
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.04, 0.08, 8),
      bodyMaterial
    );
    neck.position.y = 0.165;
    group.add(neck);

    // Cap
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.03, 8),
      new THREE.MeshStandardMaterial({ color: '#333333' })
    );
    cap.position.y = 0.22;
    group.add(cap);

    // Label
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.06, 0.06),
      new THREE.MeshBasicMaterial({ 
        color: '#ffffff',
        transparent: true,
        opacity: 0.9,
      })
    );
    label.position.set(0, 0, 0.041);
    group.add(label);

    return group;
  }

  private createShaker(): void {
    this.shaker = new THREE.Group();

    // Bottom cup
    const bottom = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.2, 16),
      new THREE.MeshStandardMaterial({
        color: '#c0c0c0',
        metalness: 0.9,
        roughness: 0.1,
      })
    );
    this.shaker.add(bottom);

    // Top cap
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.05, 16),
      new THREE.MeshStandardMaterial({
        color: '#a8a8a8',
        metalness: 0.9,
        roughness: 0.1,
      })
    );
    top.position.y = 0.125;
    this.shaker.add(top);

    this.shaker.position.set(0.4, 1.1, 0.1);
    this.shaker.userData.selectable = true;
    this.root.add(this.shaker);
  }

  /**
   * Start making a cocktail
   */
  startCocktail(recipe: CocktailRecipe): void {
    this.currentRecipe = recipe;
    this.currentStep = 0;
    this.liquidLevel = 0;
    this.liquidColor.set('#ffffff');
    
    // Create glass
    this.currentGlass = this.createGlass();
    this.currentGlass.position.set(0, 1.05, 0.1);
    this.root.add(this.currentGlass);

    // Create liquid mesh
    this.createLiquidMesh();
  }

  private createGlass(): THREE.Mesh {
    const geometry = new THREE.CylinderGeometry(0.055, 0.045, 0.15, 16, 1, true);
    const material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.3,
      roughness: 0.05,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    return new THREE.Mesh(geometry, material);
  }

  private createLiquidMesh(): void {
    if (!this.currentGlass) return;

    const geometry = new THREE.CylinderGeometry(0.05, 0.04, 0.001, 16);
    const material = new THREE.MeshStandardMaterial({
      color: this.liquidColor,
      transparent: true,
      opacity: 0.8,
      roughness: 0.2,
      metalness: 0.1,
    });

    this.liquidMesh = new THREE.Mesh(geometry, material);
    this.liquidMesh.position.copy(this.currentGlass.position);
    this.liquidMesh.position.y = this.currentGlass.position.y - 0.07;
    this.root.add(this.liquidMesh);
  }

  /**
   * Execute current recipe step
   */
  executeStep(): void {
    if (!this.currentRecipe || this.currentStep >= this.currentRecipe.steps.length) {
      return;
    }

    const step = this.currentRecipe.steps[this.currentStep];

    switch (step.type) {
      case 'pour':
        this.startPour(step.ingredient, step.amount);
        break;
      case 'shake':
        this.startShake(step.duration);
        break;
      case 'stir':
        this.startStir(step.duration);
        break;
      case 'muddle':
        this.muddle();
        break;
      case 'strain':
        this.strain();
        break;
      case 'garnish':
        this.addGarnish(step.item);
        break;
    }
  }

  private startPour(ingredientId: string, amount: number): void {
    
    const ingredient = this.ingredients.get(ingredientId);
    if (!ingredient) return;

    // Animate bottle tipping
    const bottle = this.bottles.get(ingredientId);
    if (bottle) {
      bottle.rotation.z = Math.PI / 3;
    }

    // Add to liquid level
    const addAmount = amount / 300; // Normalize to 0-1
    this.liquidLevel = Math.min(1, this.liquidLevel + addAmount);

    // Mix colors
    this.mixColor(ingredient.color, addAmount);
    
    setTimeout(() => {
      if (bottle) {
        bottle.rotation.z = 0;
      }
      this.completeStep();
    }, (amount / 50) * 1000); // Pour time based on amount
  }

  private mixColor(newColor: string, amount: number): void {
    const color = new THREE.Color(newColor);
    this.liquidColor.lerp(color, amount * 0.5);
    
    if (this.liquidMesh) {
      (this.liquidMesh.material as THREE.MeshStandardMaterial).color.copy(this.liquidColor);
    }
  }

  private startShake(duration: number): void {
    if (!this.currentGlass) return;

    this.isShaking = true;
    this.shakingTime = duration;

    // Hide glass, show shaker
    this.currentGlass.visible = false;
    if (this.liquidMesh) this.liquidMesh.visible = false;
  }

  private startStir(duration: number): void {
    // Stir animation
    setTimeout(() => {
      this.completeStep();
    }, duration * 1000);
  }

  private muddle(): void {
    // Muddle animation (crushing ingredients)
    setTimeout(() => {
      this.completeStep();
    }, 1500);
  }

  private strain(): void {
    // Strain animation
    setTimeout(() => {
      this.completeStep();
    }, 1000);
  }

  private addGarnish(garnishId: string): void {
    if (!this.currentGlass) return;

    const ingredient = this.ingredients.get(garnishId);
    if (!ingredient) return;

    // Add garnish on glass rim
    const garnish = new THREE.Mesh(
      new THREE.SphereGeometry(0.02),
      new THREE.MeshStandardMaterial({ color: ingredient.color })
    );
    garnish.position.copy(this.currentGlass.position);
    garnish.position.y += 0.08;
    garnish.position.x += 0.05;
    this.root.add(garnish);

    setTimeout(() => {
      this.completeStep();
    }, 500);
  }

  private completeStep(): void {
    this.currentStep++;

    if (this.onStepComplete && this.currentRecipe) {
      this.onStepComplete(this.currentStep, this.currentRecipe.steps.length);
    }

    if (this.currentRecipe && this.currentStep >= this.currentRecipe.steps.length) {
      this.completeCocktail();
    }
  }

  private completeCocktail(): void {
    if (!this.currentRecipe) return;

    // Calculate quality based on timing, accuracy, etc.
    const quality = this.calculateQuality();

    if (this.onCocktailComplete) {
      this.onCocktailComplete(this.currentRecipe.name, quality);
    }

    // Reset
    setTimeout(() => {
      this.reset();
    }, 2000);
  }

  private calculateQuality(): number {
    // Simple quality calculation
    // In a real game, this would factor in timing, pour accuracy, etc.
    return 70 + Math.random() * 30;
  }

  private reset(): void {
    if (this.currentGlass) {
      this.root.remove(this.currentGlass);
      this.currentGlass = null;
    }
    
    if (this.liquidMesh) {
      this.root.remove(this.liquidMesh);
      this.liquidMesh = null;
    }

    this.currentRecipe = null;
    this.currentStep = 0;
    this.liquidLevel = 0;
    this.isShaking = false;
  }

  /**
   * Update animations
   */
  tick(dt: number): void {
    // Shaking animation
    if (this.isShaking) {
      this.shakingTime -= dt;
      
      // Shake the shaker
      this.shaker.position.y = 1.1 + Math.sin(Date.now() * 0.03) * 0.1;
      this.shaker.rotation.z = Math.sin(Date.now() * 0.02) * 0.3;

      if (this.shakingTime <= 0) {
        this.isShaking = false;
        this.shaker.position.y = 1.1;
        this.shaker.rotation.z = 0;
        
        // Show glass again
        if (this.currentGlass) {
          this.currentGlass.visible = true;
          if (this.liquidMesh) this.liquidMesh.visible = true;
        }
        
        this.completeStep();
      }
    }

    // Update liquid level
    if (this.liquidMesh && this.currentGlass) {
      const targetHeight = this.liquidLevel * 0.14;
      const currentHeight = (this.liquidMesh.geometry as THREE.CylinderGeometry).parameters.height;
      
      if (Math.abs(targetHeight - currentHeight) > 0.001) {
        const newGeometry = new THREE.CylinderGeometry(0.05, 0.04, targetHeight, 16);
        this.liquidMesh.geometry.dispose();
        this.liquidMesh.geometry = newGeometry;
        this.liquidMesh.position.y = this.currentGlass.position.y - 0.075 + targetHeight / 2;
      }
    }
  }

  dispose(): void {
    this.reset();
    
    this.bottles.forEach(bottle => {
      this.root.remove(bottle);
    });
    this.bottles.clear();

    if (this.shaker) {
      this.root.remove(this.shaker);
    }
  }
}

/**
 * Popular cocktail recipes
 */
export const COCKTAIL_RECIPES: CocktailRecipe[] = [
  {
    name: 'Mojito',
    difficulty: 2,
    price: 150,
    ingredients: ['rum', 'lime-juice', 'mint', 'simple-syrup'],
    steps: [
      { type: 'muddle' },
      { type: 'pour', ingredient: 'rum', amount: 50 },
      { type: 'pour', ingredient: 'lime-juice', amount: 25 },
      { type: 'pour', ingredient: 'simple-syrup', amount: 20 },
      { type: 'stir', duration: 2 },
      { type: 'garnish', item: 'mint' },
    ],
  },
  {
    name: 'Margarita',
    difficulty: 3,
    price: 180,
    ingredients: ['tequila', 'triple-sec', 'lime-juice'],
    steps: [
      { type: 'pour', ingredient: 'tequila', amount: 50 },
      { type: 'pour', ingredient: 'triple-sec', amount: 30 },
      { type: 'pour', ingredient: 'lime-juice', amount: 25 },
      { type: 'shake', duration: 3 },
      { type: 'strain' },
      { type: 'garnish', item: 'lime' },
    ],
  },
  {
    name: 'Cosmopolitan',
    difficulty: 3,
    price: 200,
    ingredients: ['vodka', 'triple-sec', 'cranberry', 'lime-juice'],
    steps: [
      { type: 'pour', ingredient: 'vodka', amount: 45 },
      { type: 'pour', ingredient: 'triple-sec', amount: 15 },
      { type: 'pour', ingredient: 'cranberry', amount: 30 },
      { type: 'pour', ingredient: 'lime-juice', amount: 15 },
      { type: 'shake', duration: 3 },
      { type: 'strain' },
      { type: 'garnish', item: 'lime' },
    ],
  },
  {
    name: 'Gin & Tonic',
    difficulty: 1,
    price: 120,
    ingredients: ['gin', 'tonic', 'lime'],
    steps: [
      { type: 'pour', ingredient: 'gin', amount: 50 },
      { type: 'pour', ingredient: 'tonic', amount: 150 },
      { type: 'stir', duration: 1 },
      { type: 'garnish', item: 'lime' },
    ],
  },
  {
    name: 'Long Island',
    difficulty: 5,
    price: 250,
    ingredients: ['vodka', 'rum', 'gin', 'tequila', 'triple-sec', 'cola', 'lime-juice'],
    steps: [
      { type: 'pour', ingredient: 'vodka', amount: 15 },
      { type: 'pour', ingredient: 'rum', amount: 15 },
      { type: 'pour', ingredient: 'gin', amount: 15 },
      { type: 'pour', ingredient: 'tequila', amount: 15 },
      { type: 'pour', ingredient: 'triple-sec', amount: 15 },
      { type: 'pour', ingredient: 'lime-juice', amount: 25 },
      { type: 'shake', duration: 3 },
      { type: 'strain' },
      { type: 'pour', ingredient: 'cola', amount: 30 },
      { type: 'garnish', item: 'lime' },
    ],
  },
];
