<script lang="ts">
	import { onMount } from 'svelte';

	const translations = {
	"title": "Sænke Slagskibe",
	"back": "Tilbage",
	"cancel": "Annuller",
	"loading": "Indlæser",
	"menu": {
		"title": "Sænke Slagskibe",
		"subtitle": "Spil mod en ven!",
		"createGame": "Opret Spil",
		"joinGame": "Tilslut Spil"
	},
	"create": {
		"title": "Opret Spil",
		"selectStakes": "Vælg pointstruktur",
		"start": "Start Spil"
	},
	"stakes": {
		"highStakes": "Høj Indsats",
		"mediumStakes": "Medium Indsats",
		"lowStakes": "Lav Indsats"
	},
	"waiting": {
		"title": "Venter på modstander",
		"gameCode": "Spilkode",
		"hint": "Del koden med din ven"
	},
	"join": {
		"title": "Tilslut Spil",
		"noGames": "Ingen åbne spil",
		"refresh": "Opdater"
	},
	"time": {
		"justNow": "Lige nu",
		"oneMinuteAgo": "1 minut siden",
		"minutesAgo": "{n} minutter siden"
	},
	"placing": {
		"title": "Placer dine skibe",
		"vs": "Mod",
		"waitingOpponent": "Venter på modstander",
		"placeShip": "Placer skib",
		"allPlaced": "Alle skibe er placeret!",
		"horizontal": "Vandret",
		"vertical": "Lodret",
		"undo": "Fortryd",
		"ready": "Klar!",
		"waitingForOpponent": "Venter på at modstanderen placerer skibe"
	},
	"battle": {
		"vs": "Mod",
		"yourTurn": "Din tur",
		"opponentTurn": "Modstanderens tur",
		"opponentBoard": "Modstanderens bord",
		"yourBoard": "Dit bord"
	},
	"ended": {
		"youWon": "Du vandt!",
		"youLost": "Du tabte",
		"points": "point",
		"yourShips": "Dine skibe",
		"opponentShips": "Modstanderens skibe",
		"playAgain": "Spil igen"
	}
}

;

	// Game constants
	const GAME_NUMBER = '25';
	const GRID_SIZE = 10;
	// Standard battleship fleet
	const FLEET = [
		{ name: 'Hangarskib', length: 5 },
		{ name: 'Slagskib', length: 4 },
		{ name: 'Krydser', length: 3 },
		{ name: 'Ubåd', length: 3 },
		{ name: 'Destroyer', length: 2 }
	];
	// Helper to get translation
	function t(key: string): string {
		const keys = key.split('.');
		let value: unknown = translations;
		for (const k of keys) {
			if (value && typeof value === 'object' && k in value) {
				value = (value as Record<string, unknown>)[k];
			} else {
				return key;
			}
		}
		return typeof value === 'string' ? value : key;
	}

	// Types
	// Local placement uses objects for easier manipulation
	interface PlacedShip {
		x: number; // column
		y: number; // row
		length: number;
		horizontal: boolean;
	}

	// API format: [[row, col], ...] for ships, [[row, col, hit], ...] for shots
	// hit is 1 for hit, 0 for miss

	interface GameState {
		gameId: string;
		status: 'open' | 'placing' | 'playing' | 'ended';
		creatorName: string;
		joinerName: string | null;
		winnerPoints: number;
		loserPoints: number;
		yourRole: 'creator' | 'joiner';
		yourShips: number[][] | null; // [[row, col], ...] sorted
		opponentShips: number[][] | null; // Only revealed when game ended
		yourShots: number[][]; // [[row, col, hit], ...] sorted
		opponentShots: number[][]; // [[row, col, hit], ...] sorted
		currentTurn: 'creator' | 'joiner';
		isYourTurn: boolean;
		winner: 'creator' | 'joiner' | null;
		youWon: boolean | null;
	}

	// UI phase
	type Phase = 'menu' | 'pass' | 'waiting' | 'placing' | 'playing' | 'ended';

	// State
	let phase = $state<Phase>('menu');
	let gameId = $state<string | null>(null);
	let playerToken = $state<string | null>(null);
	let gameState = $state<GameState | null>(null);
	let loading = $state(false);
	let error = $state<string | null>(null);

	// Ship placement state
	let placingShips = $state<PlacedShip[]>([]);
	let currentShipIndex = $state(0);
	let shipHorizontal = $state(true);
	let placementPreview = $state<{ x: number; y: number } | null>(null);

	// Derived: current ship being placed
	let currentShip = $derived(
		currentShipIndex < FLEET.length ? FLEET[currentShipIndex] : null
	);

	// Derived: opponent name
	let opponentName = $derived(
		gameState
			? gameState.yourRole === 'creator'
				? gameState.joinerName
				: gameState.creatorName
			: null
	);

 import {game,move,view} from '../../functions/api/_flaade.js'
 let match = game(), local = $state(false), player=$state(0), code=$state(''), notice=$state('')
 let timer, revision=0
 function resetGame(){
   revision++
   clearTimeout(timer)
   loading=false
   gameState=null
   gameId=playerToken=error=null
   code=notice=''
   phase='menu'
   resetShipPlacement()
   local=false
   player=0
   try {sessionStorage.removeItem('wutborg.fleet')} catch {}
 }
 function startLocal(){
   match=game()
   local=true
   gameState=view(match,0)
   phase='placing'
 }
 function reveal(){
   gameState=view(match,player)
   phase=gameState.status
 }
 function localMove(m){
   move(match,player,m)
   if(match.winner!==null){reveal();return}
   notice=m.action==='shoot'?(match.shots[player].at(-1)[2]?'Træffer!':'Forbi!'):'Flåden er klar'
   player=1-player
   resetShipPlacement()
   gameState=null
   phase='pass'
 }
 async function remote(action,extra={}){
   if(loading && action==='state')return
   clearTimeout(timer)
   const rev=++revision
   loading=action!=='state'
   error=null
   try {
     const res=await fetch('/api/slagskibe',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({action,id:gameId||code.trim().toUpperCase(),token:playerToken,...extra}),signal:AbortSignal.timeout(10000)})
     const body=await res.json()
     if(rev!==revision)return
     if(!res.ok){
       if(res.status===401) throw Error('Godkend begge enheder i Madplan først.')
       if([403,404].includes(res.status) && gameId) {resetGame();error='Spillet er lukket.';return}
       throw Error(body.error||'Prøv igen.')
     }
     if(body.token){
       playerToken=body.token
       gameId=body.id||code.trim().toUpperCase()
       try {sessionStorage.setItem('wutborg.fleet',JSON.stringify([gameId,playerToken]))}catch{}
     }
     gameState=body
     phase=body.status
   }catch(e){if(rev===revision)error=e instanceof SyntaxError || e instanceof TypeError || e.name==='TimeoutError'?'Kan ikke forbinde til Wutborg.':e.message}
   finally {
     if(rev===revision){
       loading=false
       if(gameId && phase!=='ended' && (error || phase==='waiting'||(phase==='placing'&&gameState?.yourShips)||(phase==='playing'&&!gameState?.isYourTurn)))
         timer=setTimeout(()=>remote('state'),2200)
     }
   }
 }
 onMount(()=>{
   try{
     const saved=JSON.parse(sessionStorage.getItem('wutborg.fleet'))
     if(saved){[gameId,playerToken]=saved; phase='waiting'; remote('state')}
   }catch{}
   return ()=>{revision++;clearTimeout(timer)}
 })
 function submitShips(){
   const ships=$state.snapshot(placingShips)
   if(local)localMove({action:'place',ships})
   else remote('place',{ships})
 }
 function shoot(x,y){
   if(!gameState?.isYourTurn || loading)return
   if(local)localMove({action:'shoot',row:y,col:x})
   else remote('shoot',{row:y,col:x})
 }
 function shuffle(){
   resetShipPlacement()
   for(let i=0;currentShip && i<1000;i++){
     shipHorizontal=Math.random()<.5
     placeShip(Math.floor(Math.random()*10),Math.floor(Math.random()*10))
   }
 }
	function resetShipPlacement(): void {
		placingShips = [];
		currentShipIndex = 0;
		shipHorizontal = true;
		placementPreview = null;
	}

	function canPlaceShip(x: number, y: number, length: number, horizontal: boolean): boolean {
		// Check bounds
		if (horizontal) {
			if (x + length > GRID_SIZE) return false;
		} else {
			if (y + length > GRID_SIZE) return false;
		}

		// Get all cells this ship would occupy
		const cells: [number, number][] = [];
		for (let i = 0; i < length; i++) {
			const cx = horizontal ? x + i : x;
			const cy = horizontal ? y : y + i;
			cells.push([cx, cy]);
		}

		// Check each cell and its neighbors for existing ships
		for (const [cx, cy] of cells) {
			for (let dx = -1; dx <= 1; dx++) {
				for (let dy = -1; dy <= 1; dy++) {
					const nx = cx + dx;
					const ny = cy + dy;
					if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;

					// Check if any placed ship occupies this neighbor cell
					for (const ship of placingShips) {
						for (let i = 0; i < ship.length; i++) {
							const sx = ship.horizontal ? ship.x + i : ship.x;
							const sy = ship.horizontal ? ship.y : ship.y + i;
							if (sx === nx && sy === ny) return false;
						}
					}
				}
			}
		}

		return true;
	}

	function placeShip(x: number, y: number): void {
		if (!currentShip) return;
		if (!canPlaceShip(x, y, currentShip.length, shipHorizontal)) return;

		const newShip: PlacedShip = {
			x,
			y,
			length: currentShip.length,
			horizontal: shipHorizontal
		};
		placingShips = [...placingShips, newShip];
		currentShipIndex++;
		placementPreview = null;
	}

	function undoLastShip(): void {
		if (placingShips.length === 0) return;
		placingShips = placingShips.slice(0, -1);
		currentShipIndex--;
	}

	function toggleOrientation(): void {
		shipHorizontal = !shipHorizontal;
		placementPreview = null;
	}

	function handlePlacementHover(x: number, y: number): void {
		placementPreview = { x, y };
	}

	function handlePlacementLeave(): void {
		placementPreview = null;
	}

	// Check if a cell is occupied by a locally placed ship (during placement phase)
	function isPlacedShipCell(x: number, y: number, ships: PlacedShip[]): boolean {
		for (const ship of ships) {
			for (let i = 0; i < ship.length; i++) {
				const sx = ship.horizontal ? ship.x + i : ship.x;
				const sy = ship.horizontal ? ship.y : ship.y + i;
				if (sx === x && sy === y) return true;
			}
		}
		return false;
	}

	// Check if a cell is occupied by a ship from API (coordinate array [[row, col], ...])
	function isShipCellFromCoords(x: number, y: number, coords: number[][]): boolean {
		return coords.some((c) => c[0] === y && c[1] === x); // c[0]=row=y, c[1]=col=x
	}

	// Get preview cells for current ship placement
	function getPreviewCells(): { x: number; y: number; valid: boolean }[] {
		if (!currentShip || !placementPreview) return [];
		const cells: { x: number; y: number; valid: boolean }[] = [];
		const valid = canPlaceShip(
			placementPreview.x,
			placementPreview.y,
			currentShip.length,
			shipHorizontal
		);

		for (let i = 0; i < currentShip.length; i++) {
			const x = shipHorizontal ? placementPreview.x + i : placementPreview.x;
			const y = shipHorizontal ? placementPreview.y : placementPreview.y + i;
			if (x < GRID_SIZE && y < GRID_SIZE) {
				cells.push({ x, y, valid });
			}
		}
		return cells;
	}
</script>
<div class="game">
 {#if error}<p role="alert">{error}</p>{/if}
 {#if phase==='menu'}
  <div class="menu">
   <h2>På samme enhed</h2>
   <button class="btn btn-primary" disabled={loading} onclick={startLocal}>Spil på skift</button>
   <h2>På hver sin enhed</h2>
   <p>Brug to enheder, der er godkendt i <a href="madplan/" style="text-decoration:underline">Madplan</a>. Opret et spil, og del koden med din modstander.</p>
   <button class="btn btn-primary" disabled={loading} onclick={()=>remote('create')}>Opret spil</button>
   <form onsubmit={e=>{e.preventDefault();remote('join')}}>
     <input aria-label="Spilkode" placeholder="Spilkode" maxlength="8" bind:value={code} disabled={loading}/>
     <button class="btn btn-secondary" disabled={loading || code.trim().length!==8}>Deltag</button>
   </form>
  </div>
 {:else if phase==='waiting'}
   <h2>Spilkode</h2><strong style="letter-spacing:.14em;font-size:1.6rem">{gameId}</strong>
   <p>Venter på din modstander …</p>
 {:else if phase==='pass'}
   <h2>{notice}</h2><p>Giv enheden til spiller {player+1}.</p>
   <button class="btn btn-primary" onclick={reveal}>Vis mit bræt</button>
 {:else if phase==='placing' && gameState?.yourShips}
   <h2>Flåden er klar</h2><p>Venter på din modstander …</p>
{:else if phase === 'placing'}
		<!-- Ship Placement Phase -->
		<div class="placing">
			<div class="phase-header">
				<span class="opponent-label">
					{#if gameState?.joinerName || gameState?.yourRole === 'joiner'}
						{t('placing.vs')} {opponentName || t('placing.waitingOpponent')}
					{:else}
						{t('placing.waitingOpponent')}
					{/if}
				</span>
			</div>

			<h2>{t('placing.title')}</h2>

			{#if currentShip}
				<p class="placing-instruction">
					{t('placing.placeShip')}: <strong>{currentShip.name}</strong> ({currentShip.length})
				</p>
			{:else}
				<p class="placing-instruction">{t('placing.allPlaced')}</p>
			{/if}

			<div class="placement-grid">
				{#each { length: GRID_SIZE } as _, y}
					<div class="grid-row">
						{#each { length: GRID_SIZE } as _, x}
							{@const isPlaced = isPlacedShipCell(x, y, placingShips)}
							{@const previewCells = getPreviewCells()}
							{@const previewCell = previewCells.find((c) => c.x === x && c.y === y)}
							<button
								class="cell"
								class:ship={isPlaced}
								class:preview={previewCell !== undefined}
								class:valid={previewCell?.valid}
								class:invalid={previewCell !== undefined && !previewCell.valid}
								aria-label="Placér i {y+1}, {x+1}" onclick={() => placeShip(x, y)}
								onmouseenter={() => handlePlacementHover(x, y)}
								onmouseleave={handlePlacementLeave}
								disabled={!currentShip}
							></button>
						{/each}
					</div>
				{/each}
			</div>

			<small>Hold ét felt fri mellem skibene, også diagonalt.</small>
  <div class="placement-controls"><button class="btn btn-small" onclick={shuffle} disabled={loading}>Bland</button>
				<button class="btn btn-small" onclick={toggleOrientation} disabled={!currentShip}>
					{shipHorizontal ? t('placing.horizontal') : t('placing.vertical')}
				</button>
				<button
					class="btn btn-small btn-secondary"
					onclick={undoLastShip}
					disabled={loading || placingShips.length === 0}
				>
					{t('placing.undo')}
				</button>
			</div>

			{#if currentShipIndex >= FLEET.length}
				<button
					class="btn btn-primary"
					onclick={submitShips}
					disabled={loading}
				>
					{loading ? t('loading') : t('placing.ready')}
				</button>

				{#if gameState?.yourShips}
					<p class="waiting-opponent">{t('placing.waitingForOpponent')}</p>
				{/if}
			{/if}
		</div>
	{:else if phase === 'playing'}
		<!-- Battle Phase -->
		<div class="battle">
			<div class="battle-header">
				<span class="opponent-name">{t('battle.vs')} {opponentName}</span>
				<span class="turn-indicator" class:your-turn={gameState?.isYourTurn}>
					{gameState?.isYourTurn ? t('battle.yourTurn') : t('battle.opponentTurn')}
				</span>
			</div>

			<!-- Opponent's Board (where you shoot) -->
			<div class="board-section">
				<h3>{t('battle.opponentBoard')}</h3>
				<div class="battle-grid opponent-board">
					{#each { length: GRID_SIZE } as _, y}
						<div class="grid-row">
							{#each { length: GRID_SIZE } as _, x}
								{@const shot = gameState?.yourShots.find((s) => s[0] === y && s[1] === x)}
								<button
									class="cell"
									class:hit={shot && shot[2] === 1}
									class:miss={shot !== undefined && shot[2] === 0}
									aria-label="Skyd på {y+1}, {x+1}" onclick={() => shoot(x, y)}
									disabled={!gameState?.isYourTurn || shot !== undefined || loading}
								></button>
							{/each}
						</div>
					{/each}
				</div>
			</div>

			<!-- Your Board (shows your ships and opponent's shots) -->
			<div class="board-section your-board-section">
				<h3>{t('battle.yourBoard')}</h3>
				<div class="battle-grid your-board">
					{#each { length: GRID_SIZE } as _, y}
						<div class="grid-row">
							{#each { length: GRID_SIZE } as _, x}
								{@const isShip = gameState?.yourShips
									? isShipCellFromCoords(x, y, gameState.yourShips)
									: false}
								{@const opponentShot = gameState?.opponentShots.find(
									(s) => s[0] === y && s[1] === x
								)}
								<div
									class="cell"
									class:ship={isShip}
									class:hit={opponentShot && opponentShot[2] === 1}
									class:miss={opponentShot !== undefined && opponentShot[2] === 0}
								></div>
							{/each}
						</div>
					{/each}
				</div>
			</div>
		</div>
	{:else if phase === 'ended'}
		<!-- Game Ended -->
		<div class="ended">
			<h2 class="result" class:won={gameState?.youWon} class:lost={!gameState?.youWon}>
				{gameState?.youWon ? t('ended.youWon') : t('ended.youLost')}
			</h2>

			

			<!-- Show both boards -->
			<div class="final-boards">
				<div class="board-section">
					<h3>{t('ended.yourShips')}</h3>
					<div class="battle-grid small-grid">
						{#each { length: GRID_SIZE } as _, y}
							<div class="grid-row">
								{#each { length: GRID_SIZE } as _, x}
									{@const isShip = gameState?.yourShips
										? isShipCellFromCoords(x, y, gameState.yourShips)
										: false}
									{@const shot = gameState?.opponentShots.find(
										(s) => s[0] === y && s[1] === x
									)}
									<div
										class="cell"
										class:ship={isShip}
										class:hit={shot && shot[2] === 1}
										class:miss={shot !== undefined && shot[2] === 0}
									></div>
								{/each}
							</div>
						{/each}
					</div>
				</div>

				<div class="board-section">
					<h3>{t('ended.opponentShips')}</h3>
					<div class="battle-grid small-grid">
						{#each { length: GRID_SIZE } as _, y}
							<div class="grid-row">
								{#each { length: GRID_SIZE } as _, x}
									{@const isShip = gameState?.opponentShips
										? isShipCellFromCoords(x, y, gameState.opponentShips)
										: false}
									{@const shot = gameState?.yourShots.find(
										(s) => s[0] === y && s[1] === x
									)}
									<div
										class="cell"
										class:ship={isShip}
										class:hit={shot && shot[2] === 1}
										class:miss={shot !== undefined && shot[2] === 0}
									></div>
								{/each}
							</div>
						{/each}
					</div>
				</div>
			</div>

			<button class="btn btn-primary" onclick={resetGame}>
				{t('ended.playAgain')}
			</button>
		</div>
	{/if}
{#if phase!=='menu' && phase!=='ended'}<button class="leave" onclick={resetGame}>Til menuen</button>{/if}</div>
<style>
	.game {
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 10px;
	}

	/* Menu */
	.menu {
		text-align: center;
		padding: 40px 20px;
	}

	.menu h2 {
		font-size: 1.5rem;
		margin-bottom: 10px;
		color: white;
	}

	.menu-subtitle {
		color: rgba(255, 255, 255, 0.7);
		margin-bottom: 30px;
	}

	.menu-buttons {
		display: flex;
		flex-direction: column;
		gap: 15px;
		width: 100%;
		max-width: 280px;
		margin: 0 auto;
	}

	/* Buttons */
	.btn {
		padding: 14px 28px;
		font-size: 1rem;
		font-weight: 600;
		font-family: 'Poppins', sans-serif;
		border: none;
		border-radius: 25px;
		cursor: pointer;
		transition: all 0.3s ease;
	}

	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.btn:active:not(:disabled) {
		transform: scale(0.95);
	}

	.btn-primary {
		background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
		color: white;
	}

	.btn-secondary {
		background: rgba(255, 255, 255, 0.1);
		border: 1px solid rgba(255, 255, 255, 0.2);
		color: white;
	}

	.btn-small {
		padding: 10px 20px;
		font-size: 0.9rem;
	}

	.back-btn {
		align-self: flex-start;
		background: none;
		border: none;
		color: rgba(255, 255, 255, 0.7);
		font-size: 0.9rem;
		cursor: pointer;
		padding: 8px 0;
		margin-bottom: 15px;
	}

	.back-btn:hover {
		color: white;
	}

	/* Create Game */
	.create-game {
		width: 100%;
		max-width: 350px;
	}

	.create-game h2,
	.join-game h2 {
		text-align: center;
		margin-bottom: 10px;
		color: white;
	}

	.subtitle {
		text-align: center;
		color: rgba(255, 255, 255, 0.7);
		margin-bottom: 20px;
	}

	.stakes-options {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-bottom: 25px;
	}

	.stakes-option {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 15px 20px;
		background: rgba(255, 255, 255, 0.08);
		border: 2px solid rgba(255, 255, 255, 0.1);
		border-radius: 12px;
		cursor: pointer;
		transition: all 0.2s ease;
	}

	.stakes-option.selected {
		border-color: #8b5cf6;
		background: rgba(139, 92, 246, 0.15);
	}

	.stakes-label {
		color: white;
		font-weight: 500;
	}

	.stakes-points {
		color: rgba(255, 255, 255, 0.7);
		font-family: monospace;
	}

	/* Waiting */
	.waiting {
		width: 100%;
		max-width: 350px;
	}

	.waiting-content {
		text-align: center;
		padding: 40px 20px;
	}

	.waiting h2 {
		margin: 20px 0 15px;
		color: white;
	}

	.game-code {
		font-size: 1.1rem;
		color: rgba(255, 255, 255, 0.9);
		margin-bottom: 15px;
	}

	.game-code strong {
		font-family: monospace;
		font-size: 1.4rem;
		color: #8b5cf6;
		letter-spacing: 2px;
	}

	.waiting-hint {
		color: rgba(255, 255, 255, 0.5);
		font-size: 0.85rem;
	}

	.spinner {
		width: 40px;
		height: 40px;
		border: 3px solid rgba(255, 255, 255, 0.1);
		border-top-color: #8b5cf6;
		border-radius: 50%;
		animation: spin 1s linear infinite;
		margin: 0 auto;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	/* Join Game */
	.join-game {
		width: 100%;
		max-width: 400px;
	}

	.no-games {
		text-align: center;
		color: rgba(255, 255, 255, 0.6);
		padding: 30px;
	}

	.game-list {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-bottom: 20px;
	}

	.game-item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 15px 20px;
		background: rgba(255, 255, 255, 0.08);
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 12px;
		cursor: pointer;
		transition: all 0.2s ease;
	}

	.game-item:hover {
		background: rgba(255, 255, 255, 0.12);
		border-color: rgba(255, 255, 255, 0.2);
	}

	.game-item-left {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.creator-name {
		color: white;
		font-weight: 500;
	}

	.game-time {
		color: rgba(255, 255, 255, 0.5);
		font-size: 0.8rem;
	}

	.game-stakes {
		color: rgba(255, 255, 255, 0.7);
		font-family: monospace;
	}

	/* Ship Placement */
	.placing {
		width: 100%;
		max-width: 400px;
	}

	.phase-header {
		text-align: center;
		margin-bottom: 15px;
	}

	.opponent-label {
		color: rgba(255, 255, 255, 0.7);
		font-size: 0.9rem;
	}

	.placing h2 {
		text-align: center;
		color: white;
		margin-bottom: 10px;
	}

	.placing-instruction {
		text-align: center;
		color: rgba(255, 255, 255, 0.8);
		margin-bottom: 15px;
	}

	.placing-instruction strong {
		color: #8b5cf6;
	}

	.placement-grid,
	.battle-grid {
		display: flex;
		flex-direction: column;
		gap: 2px;
		background: rgba(255, 255, 255, 0.05);
		padding: 8px;
		border-radius: 12px;
		margin-bottom: 15px;
	}

	.grid-row {
		display: flex;
		gap: 2px;
	}

	.cell {
		width: 32px;
		height: 32px;
		background: rgba(255, 255, 255, 0.08);
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 4px;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.cell:disabled {
		cursor: default;
	}

	.cell.ship {
		background: linear-gradient(145deg, rgba(96, 165, 250, 0.6) 0%, rgba(59, 130, 246, 0.4) 100%);
		border-color: rgba(96, 165, 250, 0.6);
	}

	.cell.preview.valid {
		background: rgba(34, 197, 94, 0.3);
		border-color: rgba(34, 197, 94, 0.5);
	}

	.cell.preview.invalid {
		background: rgba(239, 68, 68, 0.3);
		border-color: rgba(239, 68, 68, 0.5);
	}

	.cell.hit {
		background: rgba(239, 68, 68, 0.6) !important;
		border-color: rgba(239, 68, 68, 0.8) !important;
	}

	.cell.hit::after {
		content: '✕';
		color: white;
		font-size: 1rem;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
	}

	.cell.miss {
		background: rgba(56, 189, 248, 0.2);
		border-color: rgba(56, 189, 248, 0.4);
	}

	.cell.miss::after {
		content: '○';
		color: rgba(56, 189, 248, 0.8);
		font-size: 0.8rem;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
	}

	.placement-controls {
		display: flex;
		gap: 10px;
		justify-content: center;
		margin-bottom: 15px;
	}

	.waiting-opponent {
		text-align: center;
		color: rgba(255, 255, 255, 0.6);
		margin-top: 15px;
		font-size: 0.9rem;
	}

	/* Battle Phase */
	.battle {
		width: 100%;
		max-width: 400px;
	}

	.battle-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 15px;
		padding: 10px;
		background: rgba(255, 255, 255, 0.05);
		border-radius: 10px;
	}

	.opponent-name {
		color: white;
		font-weight: 500;
	}

	.turn-indicator {
		padding: 6px 12px;
		border-radius: 15px;
		font-size: 0.85rem;
		background: rgba(255, 255, 255, 0.1);
		color: rgba(255, 255, 255, 0.7);
	}

	.turn-indicator.your-turn {
		background: rgba(34, 197, 94, 0.2);
		color: #22c55e;
	}

	.board-section {
		margin-bottom: 20px;
	}

	.board-section h3 {
		text-align: center;
		color: rgba(255, 255, 255, 0.8);
		font-size: 0.9rem;
		margin-bottom: 8px;
	}

	.your-board-section .battle-grid {
		opacity: 0.8;
	}

	.your-board .cell {
		cursor: default;
	}

	.opponent-board .cell:not(:disabled):hover {
		background: rgba(255, 255, 255, 0.15);
	}

	/* Game Ended */
	.ended {
		width: 100%;
		max-width: 400px;
		text-align: center;
	}

	.result {
		font-size: 1.8rem;
		margin-bottom: 10px;
	}

	.result.won {
		color: #22c55e;
	}

	.result.lost {
		color: #ef4444;
	}

	.points-change {
		font-size: 1.2rem;
		margin-bottom: 20px;
		color: rgba(255, 255, 255, 0.8);
	}

	.final-boards {
		display: flex;
		gap: 15px;
		justify-content: center;
		margin-bottom: 25px;
		flex-wrap: wrap;
	}

	.small-grid {
		transform: scale(0.8);
		transform-origin: top center;
	}

	.small-grid .cell {
		width: 24px;
		height: 24px;
	}

	/* Error */
	.error {
		color: #ef4444;
		text-align: center;
		margin-top: 15px;
		font-size: 0.9rem;
	}
</style>

