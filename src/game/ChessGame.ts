import * as THREE from 'three';

export type PieceType = 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king';
export type PieceColor = 'white' | 'black';

export interface ChessPiece {
  type: PieceType;
  color: PieceColor;
  position: { row: number; col: number };
  mesh: THREE.Group;
  hasMoved: boolean;
}

export interface ChessMove {
  from: { row: number; col: number };
  to: { row: number; col: number };
  piece: ChessPiece;
  captured?: ChessPiece;
}

/**
 * Interactive chess game for the games room
 */
export class ChessGame {
  readonly root = new THREE.Group();
  private board: (ChessPiece | null)[][] = [];
  private pieces: ChessPiece[] = [];
  private selectedPiece: ChessPiece | null = null;
  private validMoves: { row: number; col: number }[] = [];
  private currentTurn: PieceColor = 'white';
  private moveHistory: ChessMove[] = [];
  
  // Visual elements
  private highlightSquares: THREE.Mesh[] = [];
  private boardMesh!: THREE.Group;
  
  // Game state
  private gameOver = false;

  // Callbacks
  onMove?: (move: ChessMove) => void;
  onCheck?: (color: PieceColor) => void;
  onCheckmate?: (winner: PieceColor) => void;
  onSelect?: (piece: ChessPiece | null) => void;

  constructor(position: THREE.Vector3) {
    this.root.position.copy(position);
    this.createBoard();
    this.initializeBoard();
    this.setupPieces();
  }

  private createBoard(): void {
    this.boardMesh = new THREE.Group();
    const squareSize = 0.2;
    const boardSize = 8;

    // Create board base
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(squareSize * boardSize + 0.1, 0.05, squareSize * boardSize + 0.1),
      new THREE.MeshStandardMaterial({ 
        color: '#654321',
        roughness: 0.5,
      })
    );
    base.position.y = -0.025;
    this.boardMesh.add(base);

    // Create squares
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const isLight = (row + col) % 2 === 0;
        const square = new THREE.Mesh(
          new THREE.BoxGeometry(squareSize, 0.02, squareSize),
          new THREE.MeshStandardMaterial({ 
            color: isLight ? '#f0d9b5' : '#b58863',
            roughness: 0.6,
          })
        );
        
        const x = (col - 3.5) * squareSize;
        const z = (row - 3.5) * squareSize;
        square.position.set(x, 0, z);
        square.userData.row = row;
        square.userData.col = col;
        square.userData.selectable = true;
        
        this.boardMesh.add(square);
      }
    }

    // Board borders with coordinates
    const borderMaterial = new THREE.MeshStandardMaterial({ 
      color: '#3a2817',
      roughness: 0.7,
    });

    // Top/bottom borders
    for (let i = 0; i < 2; i++) {
      const border = new THREE.Mesh(
        new THREE.BoxGeometry(squareSize * boardSize + 0.1, 0.02, 0.05),
        borderMaterial
      );
      border.position.set(0, 0, (i === 0 ? -1 : 1) * (squareSize * 4 + 0.025));
      this.boardMesh.add(border);
    }

    // Left/right borders
    for (let i = 0; i < 2; i++) {
      const border = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.02, squareSize * boardSize + 0.1),
        borderMaterial
      );
      border.position.set((i === 0 ? -1 : 1) * (squareSize * 4 + 0.025), 0, 0);
      this.boardMesh.add(border);
    }

    this.root.add(this.boardMesh);
  }

  private initializeBoard(): void {
    // Initialize empty 8x8 board
    for (let i = 0; i < 8; i++) {
      this.board[i] = new Array(8).fill(null);
    }
  }

  private setupPieces(): void {
    // Setup pawns
    for (let col = 0; col < 8; col++) {
      this.createPiece('pawn', 'white', 6, col);
      this.createPiece('pawn', 'black', 1, col);
    }

    // Setup other pieces
    const backRow: PieceType[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
    
    for (let col = 0; col < 8; col++) {
      this.createPiece(backRow[col], 'white', 7, col);
      this.createPiece(backRow[col], 'black', 0, col);
    }
  }

  private createPiece(type: PieceType, color: PieceColor, row: number, col: number): void {
    const mesh = this.createPieceMesh(type, color);
    const squareSize = 0.2;
    const x = (col - 3.5) * squareSize;
    const z = (row - 3.5) * squareSize;
    mesh.position.set(x, 0.1, z);
    mesh.userData.selectable = true;

    const piece: ChessPiece = {
      type,
      color,
      position: { row, col },
      mesh,
      hasMoved: false,
    };

    mesh.userData.piece = piece;
    this.board[row][col] = piece;
    this.pieces.push(piece);
    this.root.add(mesh);
  }

  private createPieceMesh(type: PieceType, color: PieceColor): THREE.Group {
    const group = new THREE.Group();
    const pieceColor = color === 'white' ? '#f0f0f0' : '#1a1a1a';
    const material = new THREE.MeshStandardMaterial({ 
      color: pieceColor,
      roughness: 0.3,
      metalness: 0.1,
    });

    // Simple geometric representations
    switch (type) {
      case 'pawn':
        const pawn = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.04, 0.12, 8),
          material
        );
        const pawnTop = new THREE.Mesh(
          new THREE.SphereGeometry(0.035, 8, 8),
          material
        );
        pawnTop.position.y = 0.07;
        group.add(pawn, pawnTop);
        break;

      case 'rook':
        const rook = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.05, 0.14, 8),
          material
        );
        const battlements = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.03, 0.09),
          material
        );
        battlements.position.y = 0.085;
        group.add(rook, battlements);
        break;

      case 'knight':
        const knight = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.05, 0.14, 8),
          material
        );
        const knightHead = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.06, 0.04),
          material
        );
        knightHead.position.set(0, 0.1, 0.02);
        group.add(knight, knightHead);
        break;

      case 'bishop':
        const bishop = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.05, 0.16, 8),
          material
        );
        const bishopTop = new THREE.Mesh(
          new THREE.SphereGeometry(0.025, 8, 8),
          material
        );
        bishopTop.position.y = 0.09;
        const cross = new THREE.Mesh(
          new THREE.BoxGeometry(0.01, 0.03, 0.01),
          material
        );
        cross.position.y = 0.12;
        group.add(bishop, bishopTop, cross);
        break;

      case 'queen':
        const queen = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.055, 0.18, 8),
          material
        );
        const crown = new THREE.Mesh(
          new THREE.ConeGeometry(0.045, 0.05, 8),
          material
        );
        crown.position.y = 0.11;
        group.add(queen, crown);
        break;

      case 'king':
        const king = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.06, 0.2, 8),
          material
        );
        const kingCross = new THREE.Group();
        const vert = new THREE.Mesh(
          new THREE.BoxGeometry(0.01, 0.04, 0.01),
          material
        );
        const horiz = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.01, 0.01),
          material
        );
        horiz.position.y = 0.005;
        kingCross.add(vert, horiz);
        kingCross.position.y = 0.13;
        group.add(king, kingCross);
        break;
    }

    return group;
  }

  /**
   * Select a square or piece
   */
  selectSquare(row: number, col: number): void {
    if (this.gameOver) return;

    const piece = this.board[row][col];

    // If a piece is already selected
    if (this.selectedPiece) {
      // Try to move to this square
      if (this.isValidMove(this.selectedPiece, row, col)) {
        this.movePiece(this.selectedPiece, row, col);
        this.clearSelection();
        return;
      }
    }

    // Select this piece if it's the current player's piece
    if (piece && piece.color === this.currentTurn) {
      this.selectPiece(piece);
    } else {
      this.clearSelection();
    }
  }

  private selectPiece(piece: ChessPiece): void {
    this.selectedPiece = piece;
    this.validMoves = this.getValidMoves(piece);
    this.highlightValidMoves();

    if (this.onSelect) {
      this.onSelect(piece);
    }
  }

  private clearSelection(): void {
    this.selectedPiece = null;
    this.validMoves = [];
    this.clearHighlights();

    if (this.onSelect) {
      this.onSelect(null);
    }
  }

  private highlightValidMoves(): void {
    this.clearHighlights();
    const squareSize = 0.2;

    for (const move of this.validMoves) {
      const highlight = new THREE.Mesh(
        new THREE.RingGeometry(0.06, 0.08, 16),
        new THREE.MeshBasicMaterial({ 
          color: '#00ff00',
          transparent: true,
          opacity: 0.6,
        })
      );
      
      const x = (move.col - 3.5) * squareSize;
      const z = (move.row - 3.5) * squareSize;
      highlight.position.set(x, 0.03, z);
      highlight.rotation.x = -Math.PI / 2;
      
      this.root.add(highlight);
      this.highlightSquares.push(highlight);
    }
  }

  private clearHighlights(): void {
    for (const highlight of this.highlightSquares) {
      this.root.remove(highlight);
      highlight.geometry.dispose();
      (highlight.material as THREE.Material).dispose();
    }
    this.highlightSquares = [];
  }

  private getValidMoves(piece: ChessPiece): { row: number; col: number }[] {
    const moves: { row: number; col: number }[] = [];

    switch (piece.type) {
      case 'pawn':
        this.getPawnMoves(piece, moves);
        break;
      case 'rook':
        this.getRookMoves(piece, moves);
        break;
      case 'knight':
        this.getKnightMoves(piece, moves);
        break;
      case 'bishop':
        this.getBishopMoves(piece, moves);
        break;
      case 'queen':
        this.getQueenMoves(piece, moves);
        break;
      case 'king':
        this.getKingMoves(piece, moves);
        break;
    }

    return moves;
  }

  private getPawnMoves(piece: ChessPiece, moves: { row: number; col: number }[]): void {
    const { row, col } = piece.position;
    const direction = piece.color === 'white' ? -1 : 1;
    const startRow = piece.color === 'white' ? 6 : 1;

    // Forward move
    if (this.isInBounds(row + direction, col) && !this.board[row + direction][col]) {
      moves.push({ row: row + direction, col });

      // Double move from start
      if (row === startRow && !this.board[row + 2 * direction][col]) {
        moves.push({ row: row + 2 * direction, col });
      }
    }

    // Captures
    for (const dcol of [-1, 1]) {
      const newRow = row + direction;
      const newCol = col + dcol;
      if (this.isInBounds(newRow, newCol)) {
        const target = this.board[newRow][newCol];
        if (target && target.color !== piece.color) {
          moves.push({ row: newRow, col: newCol });
        }
      }
    }
  }

  private getRookMoves(piece: ChessPiece, moves: { row: number; col: number }[]): void {
    this.getLinearMoves(piece, moves, [
      [1, 0], [-1, 0], [0, 1], [0, -1]
    ]);
  }

  private getBishopMoves(piece: ChessPiece, moves: { row: number; col: number }[]): void {
    this.getLinearMoves(piece, moves, [
      [1, 1], [1, -1], [-1, 1], [-1, -1]
    ]);
  }

  private getQueenMoves(piece: ChessPiece, moves: { row: number; col: number }[]): void {
    this.getLinearMoves(piece, moves, [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1]
    ]);
  }

  private getKnightMoves(piece: ChessPiece, moves: { row: number; col: number }[]): void {
    const { row, col } = piece.position;
    const knightMoves = [
      [2, 1], [2, -1], [-2, 1], [-2, -1],
      [1, 2], [1, -2], [-1, 2], [-1, -2]
    ];

    for (const [dr, dc] of knightMoves) {
      const newRow = row + dr;
      const newCol = col + dc;
      if (this.isInBounds(newRow, newCol)) {
        const target = this.board[newRow][newCol];
        if (!target || target.color !== piece.color) {
          moves.push({ row: newRow, col: newCol });
        }
      }
    }
  }

  private getKingMoves(piece: ChessPiece, moves: { row: number; col: number }[]): void {
    const { row, col } = piece.position;
    
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        
        const newRow = row + dr;
        const newCol = col + dc;
        if (this.isInBounds(newRow, newCol)) {
          const target = this.board[newRow][newCol];
          if (!target || target.color !== piece.color) {
            moves.push({ row: newRow, col: newCol });
          }
        }
      }
    }
  }

  private getLinearMoves(
    piece: ChessPiece,
    moves: { row: number; col: number }[],
    directions: number[][]
  ): void {
    const { row, col } = piece.position;

    for (const [dr, dc] of directions) {
      let newRow = row + dr;
      let newCol = col + dc;

      while (this.isInBounds(newRow, newCol)) {
        const target = this.board[newRow][newCol];
        
        if (!target) {
          moves.push({ row: newRow, col: newCol });
        } else {
          if (target.color !== piece.color) {
            moves.push({ row: newRow, col: newCol });
          }
          break;
        }

        newRow += dr;
        newCol += dc;
      }
    }
  }

  private isValidMove(_piece: ChessPiece, row: number, col: number): boolean {
    return this.validMoves.some(m => m.row === row && m.col === col);
  }

  private movePiece(piece: ChessPiece, toRow: number, toCol: number): void {
    const { row: fromRow, col: fromCol } = piece.position;
    const captured = this.board[toRow][toCol];

    // Update board
    this.board[fromRow][fromCol] = null;
    this.board[toRow][toCol] = piece;

    // Update piece position
    piece.position.row = toRow;
    piece.position.col = toCol;
    piece.hasMoved = true;

    // Animate piece movement
    const squareSize = 0.2;
    const x = (toCol - 3.5) * squareSize;
    const z = (toRow - 3.5) * squareSize;
    piece.mesh.position.set(x, 0.1, z);

    // Remove captured piece
    if (captured) {
      this.root.remove(captured.mesh);
      const index = this.pieces.indexOf(captured);
      if (index >= 0) {
        this.pieces.splice(index, 1);
      }
    }

    // Record move
    const move: ChessMove = {
      from: { row: fromRow, col: fromCol },
      to: { row: toRow, col: toCol },
      piece,
      captured: captured ?? undefined,
    };
    this.moveHistory.push(move);

    if (this.onMove) {
      this.onMove(move);
    }

    // Switch turns
    this.currentTurn = this.currentTurn === 'white' ? 'black' : 'white';

    // Check for check/checkmate
    this.checkGameState();
  }

  private checkGameState(): void {
    // Simple check detection (would need proper implementation)
    // This is a placeholder for the full game logic
  }

  private isInBounds(row: number, col: number): boolean {
    return row >= 0 && row < 8 && col >= 0 && col < 8;
  }

  reset(): void {
    // Clear board
    for (const piece of this.pieces) {
      this.root.remove(piece.mesh);
    }
    this.pieces = [];
    this.initializeBoard();
    
    // Reset state
    this.selectedPiece = null;
    this.validMoves = [];
    this.currentTurn = 'white';
    this.moveHistory = [];
    this.gameOver = false;
    this.clearHighlights();

    // Setup new game
    this.setupPieces();
  }

  dispose(): void {
    for (const piece of this.pieces) {
      this.root.remove(piece.mesh);
    }
    this.clearHighlights();
  }
}
