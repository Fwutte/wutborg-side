(() => {
  "use strict";

  const VIEW_WIDTH = 864;
  const VIEW_HEIGHT = 648;
  const TILE = 48;
  const GRAVITY = 1850;
  const MAX_FALL_SPEED = 920;
  let TOTAL_LEVELS = 3;
  const FIXED_STEP = 1 / 60;
  const MAX_STEPS_PER_FRAME = 15;
  const getLevelLabel = (index) => LEVEL_DEFINITIONS[index]?.id || `1-${index + 1}`;

  const SPRITE_RECTS = {
    marioSmall: { x: 2, y: 8, w: 16, h: 16 },
    marioBig: { x: 2, y: 32, w: 16, h: 32 },
    goomba: { x: 0, y: 15, w: 16, h: 16 },
    goombaSquished: { x: 36, y: 15, w: 16, h: 16 },
    mushroom: { x: 0, y: 8, w: 16, h: 16 },
    coin: { x: 180, y: 34, w: 16, h: 16 },
    brick: { x: 180, y: 8, w: 16, h: 16 },
    usedBlock: { x: 216, y: 8, w: 16, h: 16 },
    questionBlock: { x: 586, y: 79, w: 16, h: 16 },
    ground: { x: 34, y: 16, w: 16, h: 16 },
    pipe: { x: 112, y: 624, w: 32, h: 64 },
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const snapPixel = (value) => Math.round(value / 3) * 3;
  const rectsOverlap = (a, b) =>
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y;
  const touchesFinishPole = (player, finish) =>
    player.x < finish.x + finish.w && player.x + player.w > finish.x;

  function roundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  class SpriteAtlas {
    constructor() {
      this.images = {
        players: this.load("assets/mario/mario-luigi-transparent.png"),
        enemies: this.load("assets/mario/enemies-bosses-transparent.png"),
        objects: this.load("assets/mario/items-objects-npcs-transparent.png"),
        tiles: this.load("assets/mario/tileset-transparent.png"),
      };
      this.readyPromise = Promise.all(
        Object.values(this.images).map(
          (image) => new Promise((resolve, reject) => {
            if (image.complete) {
              if (image.naturalWidth) resolve();
              else reject(new Error("Et spriteark kunne ikke indlæses"));
              return;
            }
            image.addEventListener("load", resolve, { once: true });
            image.addEventListener("error", () => reject(new Error("Et spriteark kunne ikke indlæses")), { once: true });
          })
        )
      );
    }

    load(src) {
      const image = new Image();
      image.src = src;
      return image;
    }

    isReady(name) {
      const image = this.images[name];
      return Boolean(image?.complete && image.naturalWidth);
    }

    ready() {
      return this.readyPromise;
    }

    draw(ctx, name, rect, dx, dy, dw, dh, flipX = false) {
      if (!this.isReady(name)) return false;
      const image = this.images[name];
      const renderX = snapPixel(dx);
      const renderY = snapPixel(dy);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (flipX) {
        ctx.translate(renderX + dw, renderY);
        ctx.scale(-1, 1);
        ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h, 0, 0, dw, dh);
      } else {
        ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h, renderX, renderY, dw, dh);
      }
      ctx.restore();
      return true;
    }
  }

  function createMap(width, height, build) {
    const grid = Array.from({ length: height }, () => Array(width).fill("."));
    const api = {
      set(x, y, symbol) {
        if (x >= 0 && x < width && y >= 0 && y < height) {
          grid[y][x] = symbol;
        }
      },
      line(x1, x2, y, symbol) {
        for (let x = x1; x <= x2; x += 1) this.set(x, y, symbol);
      },
      rect(x, y, w, h, symbol) {
        for (let row = y; row < y + h; row += 1) {
          this.line(x, x + w - 1, row, symbol);
        }
      },
      clear(x, y, w, h) {
        this.rect(x, y, w, h, ".");
      },
    };

    build(api);
    return grid.map((row) => row.join(""));
  }

  function addGround(map, width) {
    map.rect(0, 11, width, 3, "X");
  }

  const LEGACY_LEVEL_DEFINITIONS = [
    {
      name: "Kløverengen",
      subtitle: "Lær Marios bevægelser på den solrige eng.",
      time: 170,
      palette: {
        skyTop: "#5c94fc",
        skyBottom: "#5c94fc",
        hillFar: "#80d010",
        hillNear: "#00a800",
        dirt: "#a9623d",
        grass: "#00a800",
      },
      map: createMap(82, 14, (m) => {
        addGround(m, 82);
        m.clear(18, 11, 3, 3);
        m.clear(40, 11, 3, 3);
        m.clear(63, 11, 3, 3);

        m.set(2, 10, "P");
        m.line(7, 12, 8, "X");
        m.line(23, 28, 7, "X");
        m.line(32, 36, 9, "X");
        m.line(46, 51, 8, "X");
        m.line(55, 60, 6, "X");
        m.line(68, 73, 8, "X");

        m.line(8, 11, 7, "C");
        m.set(13, 9, "?");
        m.set(15, 9, "B");
        m.set(16, 9, "?");
        m.line(23, 27, 6, "C");
        m.set(29, 9, "?");
        m.rect(34, 9, 2, 2, "R");
        m.line(46, 50, 7, "C");
        m.set(52, 9, "?");
        m.line(56, 59, 5, "C");
        m.set(58, 4, "M");
        m.set(69, 7, "?");
        m.line(70, 73, 7, "C");

        m.set(14, 10, "E");
        m.set(30, 10, "E");
        m.set(37, 10, "E");
        m.set(53, 10, "E");
        m.set(71, 7, "E");
        m.set(38, 10, "K");
        m.set(79, 9, "F");
      }),
    },
    {
      name: "Vindbroerne",
      subtitle: "Kryds høje broer og pas på de lange fald.",
      time: 190,
      palette: {
        skyTop: "#5c94fc",
        skyBottom: "#5c94fc",
        hillFar: "#9bb5d5",
        hillNear: "#657fa8",
        dirt: "#8a674e",
        grass: "#56b99c",
      },
      map: createMap(94, 14, (m) => {
        addGround(m, 94);
        m.clear(14, 11, 5, 3);
        m.clear(31, 11, 4, 3);
        m.clear(50, 11, 6, 3);
        m.clear(72, 11, 5, 3);

        m.set(2, 10, "P");
        m.line(8, 12, 8, "X");
        m.line(15, 18, 9, "X");
        m.line(22, 27, 7, "X");
        m.line(31, 35, 8, "X");
        m.line(39, 45, 6, "X");
        m.line(50, 55, 9, "X");
        m.line(59, 65, 7, "X");
        m.line(71, 76, 8, "X");
        m.line(81, 87, 6, "X");

        m.line(8, 12, 7, "C");
        m.line(15, 18, 8, "C");
        m.set(20, 9, "?");
        m.line(23, 26, 6, "C");
        m.set(28, 8, "B");
        m.line(31, 35, 7, "C");
        m.set(37, 9, "?");
        m.line(40, 44, 5, "C");
        m.set(43, 4, "M");
        m.line(51, 54, 8, "C");
        m.set(57, 9, "?");
        m.line(60, 64, 6, "C");
        m.line(72, 75, 7, "C");
        m.set(78, 9, "?");
        m.line(82, 86, 5, "C");

        m.set(12, 10, "E");
        m.set(24, 6, "E");
        m.set(39, 10, "E");
        m.set(53, 8, "E");
        m.set(62, 6, "E");
        m.set(69, 10, "E");
        m.set(84, 5, "E");
        m.set(46, 10, "K");
        m.rect(67, 9, 2, 2, "R");
        m.set(91, 9, "F");
      }),
    },
    {
      name: "Solruinerne",
      subtitle: "Den sidste vej går gennem glødende gamle ruiner.",
      time: 215,
      palette: {
        skyTop: "#7c7bd2",
        skyBottom: "#ffc782",
        hillFar: "#a76878",
        hillNear: "#73536f",
        dirt: "#84513f",
        grass: "#e4a54d",
      },
      map: createMap(108, 14, (m) => {
        addGround(m, 108);
        m.clear(17, 11, 4, 3);
        m.clear(36, 11, 5, 3);
        m.clear(58, 11, 5, 3);
        m.clear(79, 11, 4, 3);
        m.clear(96, 11, 5, 3);

        m.set(2, 10, "P");
        m.line(9, 14, 8, "X");
        m.line(17, 20, 9, "X");
        m.line(24, 30, 7, "X");
        m.line(36, 40, 8, "X");
        m.line(44, 50, 6, "X");
        m.line(57, 62, 8, "X");
        m.line(66, 72, 6, "X");
        m.line(78, 82, 8, "X");
        m.line(86, 92, 6, "X");
        m.line(97, 100, 8, "X");

        m.line(9, 13, 7, "C");
        m.set(15, 9, "?");
        m.line(17, 20, 8, "C");
        m.set(22, 9, "B");
        m.line(25, 29, 6, "C");
        m.set(32, 9, "?");
        m.line(36, 40, 7, "C");
        m.line(45, 49, 5, "C");
        m.set(48, 4, "M");
        m.set(53, 9, "?");
        m.line(58, 61, 7, "C");
        m.line(67, 71, 5, "C");
        m.set(74, 9, "B");
        m.line(78, 82, 7, "C");
        m.set(84, 9, "?");
        m.line(87, 91, 5, "C");
        m.set(90, 4, "M");
        m.line(97, 100, 7, "C");

        m.set(13, 10, "E");
        m.set(26, 6, "E");
        m.set(34, 10, "E");
        m.set(46, 5, "E");
        m.set(55, 10, "E");
        m.set(60, 7, "E");
        m.set(69, 5, "E");
        m.set(76, 10, "E");
        m.set(89, 5, "E");
        m.set(103, 10, "E");
        m.set(52, 10, "K");
        m.rect(93, 9, 2, 2, "R");
        m.set(105, 9, "F");

        m.set(6, 10, "^");
        m.set(43, 10, "^");
        m.set(64, 10, "^");
        m.set(85, 10, "^");
      }),
    },
  ];

  const LEVEL_DEFINITIONS = window.PipsSkyboundCampaign?.levels || LEGACY_LEVEL_DEFINITIONS;
  TOTAL_LEVELS = LEVEL_DEFINITIONS.length;

  class InputManager {
    constructor() {
      this.left = false;
      this.right = false;
      this.down = false;
      this.run = false;
      this.fire = false;
      this.firePressed = false;
      this.jump = false;
      this.jumpPressed = false;
      this.jumpReleased = false;
      this.spin = false;
      this.spinPressed = false;
      this.pausePressed = false;
      this.held = new Map();
      this.clearTouch = [];
      this.touchButtons = Array.from(document.querySelectorAll("[data-control]"));
      this.bindKeyboard();
      this.bindTouch();
    }

    setHeld(control, source, active) {
      if (!this.held.has(control)) this.held.set(control, new Set());
      const sources = this.held.get(control);
      const wasHeld = sources.size > 0;
      if (active) sources.add(source);
      else sources.delete(source);
      const isHeld = sources.size > 0;
      this[control] = isHeld;
      if (isHeld === wasHeld) return;
      if (control === "jump") {
        if (isHeld) this.jumpPressed = true;
        else this.jumpReleased = true;
      }
      if (control === "spin" && isHeld) this.spinPressed = true;
      if (control === "fire" && isHeld) this.firePressed = true;
    }

    bindKeyboard() {
      const controls = new Map(Object.entries({
        ArrowLeft: "left", KeyA: "left",
        ArrowRight: "right", KeyD: "right",
        ArrowDown: "down", KeyS: "down",
        ShiftLeft: "run", ShiftRight: "run", KeyX: "run",
        KeyC: "spin", KeyZ: "fire",
        ArrowUp: "jump", KeyW: "jump", Space: "jump",
      }));
      window.addEventListener("keydown", (event) => {
        const control = controls.get(event.code);
        if (control) {
          if (control !== "fire") event.preventDefault();
          // A held key must not reassert itself after a focus or menu reset.
          if (!event.repeat) this.setHeld(control, event.code, true);
        }
        if (!event.repeat && ["Escape", "KeyP"].includes(event.code)) this.pausePressed = true;
      });
      window.addEventListener("keyup", (event) => {
        const control = controls.get(event.code);
        if (control) this.setHeld(control, event.code, false);
      });
      window.addEventListener("blur", () => this.releaseAll());
    }

    bindTouch() {
      this.touchButtons.forEach((button, index) => {
        const control = button.dataset.control;
        const pointers = new Set();
        const source = `touch:${index}`;
        button.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          button.setPointerCapture?.(event.pointerId);
          const wasHeld = pointers.size > 0;
          pointers.add(event.pointerId);
          button.classList.add("active");
          this.setHeld(control, source, true);
          if (control === "run" && !wasHeld) this.firePressed = true;
        });
        ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => {
          button.addEventListener(type, (event) => {
            event.preventDefault();
            if (!pointers.delete(event.pointerId)) return;
            const isHeld = pointers.size > 0;
            button.classList.toggle("active", isHeld);
            this.setHeld(control, source, isHeld);
          });
        });
        this.clearTouch.push(() => {
          pointers.clear();
          button.classList.remove("active");
        });
      });
    }

    get axis() {
      return (this.right ? 1 : 0) - (this.left ? 1 : 0);
    }

    endFrame() {
      this.jumpPressed = false;
      this.jumpReleased = false;
      this.spinPressed = false;
      this.firePressed = false;
      this.pausePressed = false;
    }

    releaseAll() {
      const wasJumping = this.jump;
      this.held.clear();
      for (const control of ["left", "right", "down", "run", "fire", "jump", "spin"]) {
        this[control] = false;
      }
      this.endFrame();
      this.jumpReleased = wasJumping;
      this.clearTouch.forEach((clear) => clear());
    }
  }

  class AudioManager {
    constructor() {
      this.context = null;
      this.muted = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicTheme = "overworld";
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.context) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        this.context = new AudioContext();
      }
      if (this.context.state === "suspended") this.context.resume();
      return this.context;
    }

    tone(frequency, duration, type = "sine", volume = 0.08, delay = 0) {
      const context = this.ensureContext();
      if (!context) return;
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration);
    }

    play(name) {
      if (this.muted) return;
      const sounds = {
        jump: () => {
          this.tone(410, 0.13, "square", 0.045);
          this.tone(610, 0.09, "square", 0.03, 0.05);
        },
        spin: () => {
          this.tone(760, 0.07, "square", 0.04);
          this.tone(520, 0.08, "square", 0.035, 0.04);
          this.tone(820, 0.09, "triangle", 0.03, 0.08);
        },
        coin: () => {
          this.tone(880, 0.08, "sine", 0.07);
          this.tone(1320, 0.12, "sine", 0.05, 0.05);
        },
        bump: () => this.tone(150, 0.09, "square", 0.035),
        stomp: () => {
          this.tone(130, 0.09, "square", 0.06);
          this.tone(230, 0.11, "triangle", 0.035, 0.04);
        },
        fire: () => {
          this.tone(980, 0.07, "square", 0.05);
          this.tone(620, 0.12, "triangle", 0.04, 0.03);
        },
        power: () => {
          [523, 659, 784, 1047].forEach((note, index) => {
            this.tone(note, 0.16, "triangle", 0.05, index * 0.06);
          });
        },
        hurt: () => {
          this.tone(240, 0.2, "sawtooth", 0.045);
          this.tone(120, 0.28, "sawtooth", 0.04, 0.08);
        },
        checkpoint: () => {
          [440, 554, 659].forEach((note, index) => {
            this.tone(note, 0.18, "sine", 0.05, index * 0.08);
          });
        },
        complete: () => {
          [523, 659, 784, 1047, 1319].forEach((note, index) => {
            this.tone(note, 0.25, "triangle", 0.055, index * 0.1);
          });
        },
        gameOver: () => {
          [330, 247, 196, 147].forEach((note, index) => {
            this.tone(note, 0.35, "triangle", 0.045, index * 0.18);
          });
        },
      };
      sounds[name]?.();
    }

    toggle() {
      this.muted = !this.muted;
      if (this.muted) this.stopMusic();
      else this.ensureContext();
      return this.muted;
    }

    startMusic(theme = "overworld") {
      this.musicTheme = theme;
      this.stopMusic();
      if (!this.ensureContext()) return;
      const patterns = {
        overworld: [523, 659, 784, 659, 587, 523, 440, 0],
        underground: [196, 0, 220, 0, 196, 147, 0, 0],
        athletic: [659, 784, 880, 784, 659, 587, 659, 0],
        night: [392, 440, 523, 440, 392, 330, 294, 0],
        water: [330, 392, 440, 392, 330, 294, 262, 0],
        castle: [147, 175, 147, 131, 147, 110, 98, 0],
        bonus: [784, 988, 1175, 988, 784, 659, 784, 0],
      };
      const pattern = patterns[theme] || patterns.overworld;
      this.musicStep = 0;
      const playStep = () => {
        if (this.muted) return;
        const note = pattern[this.musicStep % pattern.length];
        const bass = pattern[(this.musicStep + 4) % pattern.length] || 0;
        if (note) this.tone(note, 0.11, "square", 0.022);
        if (bass && this.musicStep % 2 === 0) this.tone(bass / 2, 0.14, "triangle", 0.018);
        this.musicStep += 1;
      };
      playStep();
      this.musicTimer = window.setInterval(playStep, 150);
    }

    stopMusic() {
      if (this.musicTimer) window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  class Camera {
    constructor() {
      this.x = 0;
      this.y = 0;
      this.lookAhead = 0;
    }

    reset(x = 0) {
      this.x = Math.floor(Math.max(0, x) / 3) * 3;
      this.y = 0;
      this.lookAhead = 0;
    }

    update(player, worldWidth, dt = FIXED_STEP) {
      const desiredLookAhead = clamp(player.vx || 0, -360, 360) * 0.22;
      this.lookAhead += (desiredLookAhead - this.lookAhead) * Math.min(1, dt * 4.5);
      const target = clamp(
        player.x + player.w / 2 + this.lookAhead - VIEW_WIDTH * 0.45,
        0,
        Math.max(0, worldWidth - VIEW_WIDTH)
      );
      // Super Mario World tillader tilbagescrolling; 3 px-snap holder sprites skarpe.
      const eased = this.x + (target - this.x) * Math.min(1, dt * 7.5);
      this.x = Math.floor(Math.max(0, eased) / 3) * 3;
    }
  }

  class Particle {
    constructor(x, y, color, options = {}) {
      this.x = x;
      this.y = y;
      this.vx = options.vx ?? (Math.random() - 0.5) * 220;
      this.vy = options.vy ?? -120 - Math.random() * 180;
      this.life = options.life ?? 0.65;
      this.maxLife = this.life;
      this.size = options.size ?? 7 + Math.random() * 7;
      this.color = color;
      this.gravity = options.gravity ?? 500;
      this.shape = options.shape ?? "square";
    }

    update(dt) {
      this.life -= dt;
      this.vy += this.gravity * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      return this.life > 0;
    }

    draw(ctx, camera) {
      const alpha = clamp(this.life / this.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.color;
      ctx.translate(this.x - camera.x, this.y - camera.y);
      ctx.rotate((1 - alpha) * 3);
      if (this.shape === "circle") {
        ctx.beginPath();
        ctx.arc(0, 0, this.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
      }
      ctx.restore();
    }
  }

  class Fireball {
    constructor(x, y, direction) {
      this.x = x;
      this.y = y;
      this.w = 18;
      this.h = 18;
      this.vx = direction * 460;
      this.vy = -120;
      this.bounces = 0;
      this.active = true;
    }

    update(dt, tileMap) {
      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * 0.75 * dt);
      this.x += this.vx * dt;
      if (tileMap.resolveHorizontal(this)) {
        this.active = false;
        return;
      }
      this.y += this.vy * dt;
      if (tileMap.resolveVertical(this)) {
        if (this.bounces >= 3) {
          this.active = false;
        } else {
          this.vy = -360;
          this.bounces += 1;
        }
      }
      if (this.y > tileMap.worldHeight + TILE) this.active = false;
    }

    draw(ctx, camera) {
      if (!this.active) return;
      const x = snapPixel(this.x - camera.x);
      const y = snapPixel(this.y - camera.y);
      ctx.save();
      ctx.fillStyle = "#fff2a4";
      ctx.fillRect(x, y, 18, 18);
      ctx.fillStyle = "#e6472f";
      ctx.fillRect(x + 3, y + 3, 12, 12);
      ctx.restore();
    }
  }

  class Coin {
    constructor(x, y) {
      this.x = x + TILE / 2;
      this.y = y + TILE / 2;
      this.w = 24;
      this.h = 34;
      this.phase = Math.random() * Math.PI * 2;
      this.collected = false;
    }

    get rect() {
      return {
        x: this.x - this.w / 2,
        y: this.y - this.h / 2,
        w: this.w,
        h: this.h,
      };
    }

    update(dt) {
      this.phase += dt * 5.5;
    }

    draw(ctx, camera, sprites) {
      if (this.collected) return;
      if(window.MarioArt){window.MarioArt.coin(ctx,camera,this);return;}
      const x = this.x - camera.x - 24;
      const y = this.y - camera.y - 24;
      sprites.draw(ctx, "objects", SPRITE_RECTS.coin, x, y, 48, 48);
    }
  }

  class PowerUp {
    constructor(x, y, emerging = false, type = "mushroom") {
      this.x = x + 7;
      this.y = emerging ? y + 10 : y + 7;
      this.w = 34;
      this.h = 34;
      this.vx = emerging ? 70 : 55;
      this.vy = 0;
      this.active = true;
      this.emerging = emerging ? 0.5 : 0;
      this.targetY = y - 36;
      this.phase = Math.random() * Math.PI * 2;
      this.type = type;
      this.life = type === "star" ? 9 : Infinity;
    }

    update(dt, tileMap) {
      this.phase += dt * 4;
      this.life -= dt;
      if (this.life <= 0) {
        this.active = false;
        return;
      }
      if (this.emerging > 0) {
        this.emerging -= dt;
        this.y = Math.max(this.targetY, this.y - 90 * dt);
        return;
      }

      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * dt);
      this.x += this.vx * dt;
      if (tileMap.resolveHorizontal(this)) this.vx *= -1;
      this.y += this.vy * dt;
      tileMap.resolveVertical(this);
    }

    draw(ctx, camera, sprites) {
      if (!this.active) return;
      if(window.MarioArt){window.MarioArt.powerUp(ctx,camera,this);return;}
      const x = this.x - camera.x - 7;
      const y = this.y - camera.y - 7;
      if (this.type === "mushroom") {
        sprites.draw(ctx, "objects", SPRITE_RECTS.mushroom, x, y, 48, 48);
        return;
      }
      if (this.type === "feather") {
        ctx.save();
        ctx.translate(snapPixel(x + 24), snapPixel(y + 24));
        ctx.rotate(Math.sin(this.phase) * 0.18 - 0.35);
        ctx.fillStyle = "#ffe45d";
        ctx.strokeStyle = "#9a541c";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, -2, 10, 23, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(0, 24);
        ctx.stroke();
        ctx.restore();
        return;
      }
      const color = this.type === "flower" ? "#f4e647" : this.type === "star" ? "#fbd000" : "#54d45d";
      ctx.save();
      ctx.fillStyle = "#fff";
      ctx.fillRect(snapPixel(x + 9), snapPixel(y + 9), 30, 30);
      ctx.fillStyle = color;
      if (this.type === "star") {
        ctx.beginPath();
        for (let point = 0; point < 10; point += 1) {
          const angle = -Math.PI / 2 + point * Math.PI / 5;
          const radius = point % 2 ? 10 : 21;
          const px = x + 24 + Math.cos(angle) * radius;
          const py = y + 24 + Math.sin(angle) * radius;
          if (point === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else if (this.type === "flower") {
        ctx.fillRect(snapPixel(x + 15), snapPixel(y + 6), 18, 18);
        ctx.fillStyle = "#e63931";
        ctx.fillRect(snapPixel(x + 6), snapPixel(y + 15), 36, 18);
        ctx.fillStyle = "#48aa4e";
        ctx.fillRect(snapPixel(x + 21), snapPixel(y + 30), 9, 15);
      } else {
        ctx.fillRect(snapPixel(x + 12), snapPixel(y + 12), 24, 24);
        ctx.fillStyle = "#fff";
        ctx.font = "900 18px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText("1", snapPixel(x + 24), snapPixel(y + 32));
      }
      ctx.restore();
    }
  }

  class Enemy {
    constructor(x, y, type = "goomba", options = {}) {
      const profiles = {
        goomba: { w: 38, h: 31, speed: 66, offsetY: 15 },
        koopa: { w: 38, h: 44, speed: 58, offsetY: 4 },
        buzzy: { w: 40, h: 35, speed: 62, offsetY: 11 },
        flyer: { w: 40, h: 34, speed: 72, offsetY: 0, airborne: true },
        piranha: { w: 34, h: 48, speed: 0, offsetY: 0, anchored: true },
        swimmer: { w: 42, h: 30, speed: 54, offsetY: 0, airborne: true },
        boss: { w: 64, h: 54, speed: 46, offsetY: 42, boss: true },
      };
      const profile = profiles[type] || profiles.goomba;
      this.type = type;
      this.x = x + 5;
      this.y = y + profile.offsetY;
      this.anchorY = this.y;
      this.flightPatrol = profile.airborne && options.patrolTiles > 0
        ? { center: this.x, radius: options.patrolTiles * TILE } : null;
      this.w = profile.w;
      this.h = profile.h;
      this.vx = profile.speed ? -profile.speed : 0;
      this.vy = 0;
      this.active = true;
      this.awake = false;
      this.squished = 0;
      this.phase = Math.random() * Math.PI * 2;
      this.airborne = Boolean(profile.airborne);
      this.anchored = Boolean(profile.anchored);
      this.isBoss = Boolean(profile.boss);
      this.shell = false;
      this.shellGrace = 0;
      this.awaitingSeparation = false;
      this.winged = type === "flyer";
      this.hidden = false;
      this.range = 62 + (options.range || 1) * 4;
      this.piranhaClock = Math.random() * 4.8;
      this.bossJumpTimer = 1.2 + Math.random();
      this.hurtTimer = 0;
      this.comboValue = 1;
      this.hitsRemaining = options.hits || (this.isBoss ? 3 : 1);
      this.maxHits=this.hitsRemaining;this.anchorX=this.x;this.attackClock=2;this.warning=0;this.attackIndex=options.style||0;this.shots=[];
    }

    update(dt, tileMap, cameraX, player = null) {
      if (!this.active) return;
      if (!this.awake) {
        if (this.x > cameraX + VIEW_WIDTH + TILE) return;
        this.awake = true;
      }
      if (this.squished > 0) {
        this.squished -= dt;
        if (this.squished <= 0) this.active = false;
        return;
      }

      this.phase += dt * 7;
      this.shellGrace = Math.max(0, this.shellGrace - dt);
      this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      if (this.anchored) {
        const playerNear = player && Math.abs((player.x + player.w / 2) - (this.x + this.w / 2)) < TILE * 1.7;
        const cycle = this.piranhaClock % 4.8;
        if (!(playerNear && cycle >= 3)) this.piranhaClock = (this.piranhaClock + dt) % 4.8;
        const nextCycle = this.piranhaClock % 4.8;
        let offset = this.range;
        if (nextCycle < 0.75) offset = this.range * (1 - nextCycle / 0.75);
        else if (nextCycle < 2.1) offset = 0;
        else if (nextCycle < 2.85) offset = this.range * ((nextCycle - 2.1) / 0.75);
        this.y = this.anchorY + offset;
        this.hidden = offset > this.range * 0.78;
        return;
      }

      if (this.airborne) {
        this.x += this.vx * dt;
        const waveHeight = this.type === "flyer" ? 42 : 22;
        this.y = this.anchorY + Math.sin(this.phase * (this.type === "flyer" ? 0.62 : 0.48)) * waveHeight;
        if (this.flightPatrol) {
          const { center, radius } = this.flightPatrol;
          const min = Math.max(0, center - radius);
          const max = Math.min(tileMap.worldWidth - this.w, center + radius);
          if (this.x <= min) {
            this.x = min;
            this.vx = Math.abs(this.vx);
          } else if (this.x >= max) {
            this.x = max;
            this.vx = -Math.abs(this.vx);
          }
        } else if (this.x < cameraX - TILE || this.x > tileMap.worldWidth - this.w) {
          this.vx *= -1;
        }
        return;
      }

      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * dt);
      this.x += this.vx * dt;
      if (tileMap.resolveHorizontal(this)) this.vx *= -1;
      this.y += this.vy * dt;
      tileMap.resolveVertical(this);
      if (this.isBoss) {
        const enraged=this.hitsRemaining<=this.maxHits/2;
        if(this.x<this.anchorX-TILE*5||this.x>tileMap.worldWidth-TILE*5)this.vx=(this.x<this.anchorX?1:-1)*(enraged?95:58);
        this.attackClock-=dt;
        if(this.attackClock<.65)this.warning=Math.max(0,this.attackClock);
        if(this.attackClock<=0&&player){
          const direction=Math.sign(player.x-this.x)||-1;const wave=this.attackIndex++%2===0;
          for(let i=0;i<(enraged?3:2);i++)this.shots.push({x:this.x+this.w/2,y:wave?TILE*11-20:this.y+20-i*22,w:22,h:18,vx:direction*(wave?220:170),vy:wave?0:(i-1)*70,life:3.2,wave});
          this.attackClock=enraged?1.9:2.8;this.warning=0;
        }
        this.bossJumpTimer -= dt;
        if (this.bossJumpTimer <= 0 && Math.abs(this.vy) < 1) {
          this.vy = -470;
          if (player) this.vx = Math.sign((player.x + player.w / 2) - (this.x + this.w / 2)) * 58;
          this.bossJumpTimer = this.hitsRemaining<=this.maxHits/2?1.25:2.3;
        }
      }
      if (this.y > tileMap.worldHeight + TILE) this.active = false;
    }

    stomp(attackerX = this.x + this.w / 2) {
      if (this.anchored) return { defeated: false, score: 0 };
      if (this.isBoss) {
        if(this.hurtTimer>0)return {defeated:false,score:0};
        this.hitsRemaining -= 1;
        this.hurtTimer = 0.42;
        this.vx = attackerX < this.x + this.w / 2 ? 95 : -95;
        this.vy = -250;
        if (this.hitsRemaining <= 0) {
          this.squished = 0.45;
          return { defeated: true, score: 5000 };
        }
        return { defeated: false, score: 1000 };
      }
      if (this.type === "flyer" && this.winged) {
        const bottom = this.y + this.h;
        this.winged = false;
        this.airborne = false;
        this.h = 44;
        this.y = bottom - this.h;
        this.vx = attackerX < this.x + this.w / 2 ? 72 : -72;
        this.vy = -120;
        return { defeated: false, score: 200 };
      }
      if (["koopa", "buzzy", "flyer"].includes(this.type) && !this.shell) {
        const bottom = this.y + this.h;
        this.shell = true;
        this.vx = 0;
        this.h = 30;
        this.y = bottom - this.h;
        return { defeated: false, score: this.type === "buzzy" ? 200 : 100 };
      }
      if (this.shell) {
        if (Math.abs(this.vx) < 20) this.kick(attackerX);
        else this.vx = 0;
        return { defeated: false, score: 400 };
      }
      this.squished = 0.28;
      this.vx = 0;
      return { defeated: true, score: this.type === "buzzy" ? 200 : 100 };
    }

    kick(attackerX) {
      if (!this.shell || Math.abs(this.vx) >= 20) return false;
      this.vx = attackerX < this.x + this.w / 2 ? 390 : -390;
      this.comboValue = 1;
      return true;
    }

    draw(ctx, camera, sprites) {
      if (!this.active) return;
      const x = snapPixel(this.x - camera.x);
      const y = snapPixel(this.y - camera.y);
      if (this.squished > 0) {
        this.drawSquished(ctx, x, y);
        return;
      }
      if (this.type === "piranha") {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 32, -TILE, this.w + 64, snapPixel(this.anchorY - camera.y + TILE) + TILE);
        ctx.clip();
        this.drawVariant(ctx, x, y, sprites);
        ctx.restore();
        return;
      }
      this.drawVariant(ctx, x, y, sprites);
    }

    drawSquished(ctx, x, y) {
      const bottom = y + this.h;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "rgba(11, 25, 43, 0.25)";
      ctx.beginPath();
      ctx.ellipse(x + this.w / 2, bottom + 2, this.w * 0.48, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.isBoss ? "#d45435" : this.type === "buzzy" ? "#45628e" : "#9c4a2c";
      ctx.strokeStyle = "#17213b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x + this.w / 2, bottom - 5, this.w * 0.46, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawVariant(ctx, x, y) {
      const bottom = y + this.h;
      const center = x + this.w / 2;
      const outline = "#17213b";
      const ellipse = (cx, cy, rx, ry, fill, lineWidth = 3) => {
        if(window.MarioArt){window.MarioArt.oval(ctx,cx,cy,rx,ry,fill,fill,outline,lineWidth*.65);return;}
        ctx.fillStyle = fill;
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        ctx.ellipse(snapPixel(cx), snapPixel(cy), rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        if (lineWidth) ctx.stroke();
      };
      const footStep = Math.floor(this.phase * 0.7) % 2;
      const direction = this.vx >= 0 ? 1 : -1;
      ctx.save();
      ctx.imageSmoothingEnabled = false;

      ctx.globalAlpha = 0.2;
      ellipse(center, bottom + 2, this.w * 0.46, 5, "#081527", 0);
      ctx.globalAlpha = 1;

      if (this.type === "piranha") {
        ctx.strokeStyle = "#196c38";
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(center, bottom + 2);
        ctx.quadraticCurveTo(center - 5, bottom - 18, center, bottom - 29);
        ctx.stroke();
        ellipse(center - 10, bottom - 13, 10, 5, "#38a84f", 2);
        ellipse(center + 10, bottom - 20, 10, 5, "#38a84f", 2);
        ellipse(center, bottom - 39, 21, 17, "#e9493a");
        ctx.fillStyle = "#fff7df";
        [[-10, -45], [8, -42], [-1, -31]].forEach(([dx, dy]) => ellipse(center + dx, bottom + dy, 4, 4, "#fff7df", 0));
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.moveTo(center - 18, bottom - 37);
        ctx.quadraticCurveTo(center, bottom - 24, center + 18, bottom - 37);
        ctx.lineTo(center + 16, bottom - 31);
        ctx.quadraticCurveTo(center, bottom - 19, center - 16, bottom - 31);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff";
        for (const toothX of [-10, 8]) {
          ctx.beginPath();
          ctx.moveTo(center + toothX - 3, bottom - 35);
          ctx.lineTo(center + toothX + 3, bottom - 35);
          ctx.lineTo(center + toothX, bottom - 29);
          ctx.fill();
        }
      } else if (this.type === "swimmer") {
        ctx.translate(center, bottom - 15);
        ctx.scale(direction, 1);
        ctx.fillStyle = "#e64636";
        ctx.strokeStyle = outline;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-17, 0);
        ctx.lineTo(-31, -12);
        ctx.lineTo(-28, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ellipse(2, 0, 21, 15, "#f05b3f");
        ctx.fillStyle = "#ffd87b";
        ctx.beginPath();
        ctx.moveTo(-4, 10);
        ctx.lineTo(7, 21);
        ctx.lineTo(12, 8);
        ctx.fill();
        ctx.stroke();
        ellipse(13, -4, 6, 7, "#fff", 2);
        ellipse(15, -4, 2.5, 3.5, outline, 0);
        ctx.fillStyle = "#fff4c7";
        ctx.fillRect(19, 2, 8, 4);
      } else if (this.type === "boss") {
        ctx.translate(center, bottom);
        ctx.scale(direction, 1);
        if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 28) % 2) ctx.globalAlpha = 0.42;
        ellipse(-5, -29, 29, 25, "#3f8f48");
        ctx.fillStyle = "#fff0b0";
        ctx.strokeStyle = outline;
        for (let spike = -19; spike <= 14; spike += 11) {
          ctx.beginPath();
          ctx.moveTo(spike, -49);
          ctx.lineTo(spike + 5, -65);
          ctx.lineTo(spike + 11, -47);
          ctx.fill();
          ctx.stroke();
        }
        ellipse(18, -40, 22, 18, "#e0a14a");
        ellipse(29, -44, 7, 8, "#fff", 2);
        ellipse(32, -43, 3, 4, outline, 0);
        ctx.fillStyle = "#fff0b0";
        ctx.strokeStyle = outline;
        ctx.beginPath();
        ctx.moveTo(7, -55); ctx.lineTo(13, -70); ctx.lineTo(19, -54); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(24, -56); ctx.lineTo(31, -69); ctx.lineTo(35, -52); ctx.fill(); ctx.stroke();
        ellipse(25, -29, 18, 9, "#f2c36b");
        ctx.fillStyle = "#fff";
        for (const toothX of [17, 27, 37]) ctx.fillRect(toothX, -29, 4, 7);
        ellipse(-17, -6, 13, 7, "#d57c38");
        ellipse(13, -6, 13, 7, "#d57c38");
        for (let hit = 0; hit < this.hitsRemaining; hit += 1) ellipse(-17 + hit * 12, -76, 4, 4, "#ffd84d", 1);
      } else if (this.type === "goomba") {
        const bob = footStep ? 1 : -1;
        ellipse(center - 10, bottom - 3 + bob, 10, 6, "#f0b35a");
        ellipse(center + 10, bottom - 3 - bob, 10, 6, "#f0b35a");
        ellipse(center, bottom - 19, 19, 17, "#a84f2e");
        ellipse(center, bottom - 15, 14, 11, "#e6a553", 2);
        ctx.fillStyle = outline;
        ctx.fillRect(center - 13, bottom - 28, 9, 4);
        ctx.fillRect(center + 4, bottom - 28, 9, 4);
        ellipse(center - 7, bottom - 22, 3, 5, "#fff", 1);
        ellipse(center + 7, bottom - 22, 3, 5, "#fff", 1);
        ellipse(center - 6, bottom - 21, 1.5, 2.5, outline, 0);
        ellipse(center + 6, bottom - 21, 1.5, 2.5, outline, 0);
      } else {
        ctx.translate(center, bottom);
        ctx.scale(direction, 1);
        const buzzy = this.type === "buzzy";
        const shellColor = buzzy ? "#496184" : this.type === "flyer" ? "#d94a40" : "#45a34f";
        if (this.winged) {
          const wingLift = footStep ? -7 : 1;
          ellipse(-19, -29 + wingLift, 11, 18, "#fff8df", 2);
          ellipse(12, -32 - wingLift, 10, 17, "#fff8df", 2);
          ctx.strokeStyle = "#9db7c8";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-24, -38 + wingLift); ctx.lineTo(-15, -24 + wingLift); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(8, -41 - wingLift); ctx.lineTo(17, -27 - wingLift); ctx.stroke();
        }
        ellipse(-4, -19, 20, 16, shellColor);
        ellipse(-4, -19, 12, 10, buzzy ? "#263c5c" : "#f0cb63", 2);
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-4, -19, 7, -1.2, 1.55); ctx.stroke();
        if (!this.shell) {
          ellipse(13, -38, buzzy ? 13 : 11, buzzy ? 11 : 14, buzzy ? "#334b70" : "#e5b75e");
          ellipse(18, -41, 4, 6, "#fff", 1);
          ellipse(20, -40, 2, 3, outline, 0);
          if (!buzzy) {
            ctx.fillStyle = "#f4d17c";
            ctx.strokeStyle = outline;
            ctx.beginPath(); ctx.moveTo(21, -35); ctx.lineTo(31, -31); ctx.lineTo(20, -27); ctx.closePath(); ctx.fill(); ctx.stroke();
          }
          ellipse(-11, -3 + (footStep ? 1 : -1), 11, 6, buzzy ? "#d88943" : "#e7b95f");
          ellipse(11, -3 + (footStep ? -1 : 1), 11, 6, buzzy ? "#d88943" : "#e7b95f");
        }
      }
      ctx.restore();
    }
  }

  class TileMap {
    constructor(definition, game) {
      this.game = game;
      this.definition = definition;
      this.rows = definition.map.map((row) => row.split(""));
      this.width = this.rows[0].length;
      this.height = this.rows.length;
      this.worldWidth = this.width * TILE;
      this.worldHeight = this.height * TILE;
      this.usedBlocks = new Set();
      this.brokenBlocks = new Set();
      this.bumpTimers = new Map();
    }

    key(tx, ty) {
      return `${tx},${ty}`;
    }

    getTile(tx, ty) {
      if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) return ".";
      const key = this.key(tx, ty);
      if (this.brokenBlocks.has(key)) return ".";
      return this.rows[ty][tx];
    }

    isSolidTile(symbol) {
      return ["X", "?", "M", "I", "S", "L", "T", "B", "R"].includes(symbol);
    }

    isSolidAtPixel(x, y) {
      return this.isSolidTile(this.getTile(Math.floor(x / TILE), Math.floor(y / TILE)));
    }

    getNearbySolidTiles(entity) {
      const left = Math.floor(entity.x / TILE) - 1;
      const right = Math.floor((entity.x + entity.w) / TILE) + 1;
      const top = Math.floor(entity.y / TILE) - 1;
      const bottom = Math.floor((entity.y + entity.h) / TILE) + 1;
      const tiles = [];

      for (let ty = top; ty <= bottom; ty += 1) {
        for (let tx = left; tx <= right; tx += 1) {
          const symbol = this.getTile(tx, ty);
          if (this.isSolidTile(symbol)) {
            tiles.push({ tx, ty, symbol, x: tx * TILE, y: ty * TILE, w: TILE, h: TILE });
          }
        }
      }
      return tiles;
    }

    resolveHorizontal(entity) {
      let collided = false;
      this.getNearbySolidTiles(entity).forEach((tile) => {
        if (!rectsOverlap(entity, tile)) return;
        collided = true;
        if (entity.vx > 0) entity.x = tile.x - entity.w;
        if (entity.vx < 0) entity.x = tile.x + tile.w;
      });
      return collided;
    }

    resolveVertical(entity) {
      let collided = false;
      if ("grounded" in entity) entity.grounded = false;
      this.getNearbySolidTiles(entity).forEach((tile) => {
        if (!rectsOverlap(entity, tile)) return;
        collided = true;
        if (entity.vy > 0) {
          entity.y = tile.y - entity.h;
          entity.vy = 0;
          if ("grounded" in entity) entity.grounded = true;
        } else if (entity.vy < 0) {
          entity.y = tile.y + tile.h;
          entity.vy = 0;
          if (entity instanceof Player) this.hitBlock(tile.tx, tile.ty, entity);
        }
      });
      return collided;
    }

    hitBlock(tx, ty, player) {
      const symbol = this.getTile(tx, ty);
      const key = this.key(tx, ty);
      if (!["?", "M", "I", "S", "L", "T", "B"].includes(symbol)) return;
      this.bumpTimers.set(key, 0.16);
      this.game.audio.play("bump");

      if (["M", "I", "S", "L", "T"].includes(symbol) && !this.usedBlocks.has(key)) {
        this.usedBlocks.add(key);
        const type = symbol === "M"
          ? "mushroom"
          : symbol === "I"
            ? player.powered ? "flower" : "mushroom"
            : symbol === "S" ? "star" : symbol === "T" ? "feather" : "life";
        this.game.level.powerUps.push(new PowerUp(tx * TILE, ty * TILE, true, type));
        this.game.showToast(type === "star" ? "Stjernekraft!" : type === "life" ? "Ekstra liv!" : "Power-up!");
      } else if (symbol === "?" && !this.usedBlocks.has(key)) {
        this.usedBlocks.add(key);
        this.game.collectCoin(tx * TILE + TILE / 2, ty * TILE - 6);
      } else if (symbol === "B" && player.powered) {
        this.brokenBlocks.add(key);
        this.game.addScore(50);
        for (let index = 0; index < 8; index += 1) {
          this.game.addParticle(tx * TILE + TILE / 2, ty * TILE + TILE / 2, "#b85e3f", {
            vx: (Math.random() - 0.5) * 300,
            vy: -100 - Math.random() * 230,
            size: 8,
          });
        }
      }
    }

    update(dt) {
      this.bumpTimers.forEach((time, key) => {
        const next = time - dt;
        if (next <= 0) this.bumpTimers.delete(key);
        else this.bumpTimers.set(key, next);
      });
    }

    getBumpOffset(tx, ty) {
      const time = this.bumpTimers.get(this.key(tx, ty));
      if (!time) return 0;
      return -Math.sin((time / 0.16) * Math.PI) * 9;
    }

    draw(ctx, camera, palette) {
      const startX = Math.max(0, Math.floor(camera.x / TILE) - 1);
      const endX = Math.min(this.width - 1, Math.ceil((camera.x + VIEW_WIDTH) / TILE) + 1);
      const startY = Math.max(0, Math.floor(camera.y / TILE) - 1);
      const endY = Math.min(this.height - 1, Math.ceil((camera.y + VIEW_HEIGHT) / TILE) + 1);

      for (let ty = startY; ty <= endY; ty += 1) {
        for (let tx = startX; tx <= endX; tx += 1) {
          const symbol = this.getTile(tx, ty);
          if (!this.isSolidTile(symbol)) continue;
          const x = tx * TILE - camera.x;
          const y = ty * TILE - camera.y + this.getBumpOffset(tx, ty);
          if (symbol === "R") {
            const startsPipe =
              this.getTile(tx - 1, ty) !== "R" && this.getTile(tx, ty - 1) !== "R";
            if (startsPipe) this.drawPipe(ctx, x, y, tx, ty);
            continue;
          }
          this.drawTile(ctx, x, y, tx, ty, symbol, palette);
        }
      }
    }

    drawPipe(ctx, x, y, tx, ty) {
      let tileWidth = 1;
      let tileHeight = 1;
      while (this.getTile(tx + tileWidth, ty) === "R") tileWidth += 1;
      while (this.getTile(tx, ty + tileHeight) === "R") tileHeight += 1;

      const width = tileWidth * TILE;
      const height = tileHeight * TILE;
      const pipeRect = {
        ...SPRITE_RECTS.pipe,
        h: Math.min(SPRITE_RECTS.pipe.h, tileHeight * 16),
      };
      if (
        !window.MarioArt && this.game.sprites.draw(
          ctx,
          "tiles",
          pipeRect,
          x,
          y,
          width,
          height
        )
      ) {
        return;
      }
      const bodyX = x + 9;
      const bodyY = y + 18;
      const bodyWidth = width - 18;

      ctx.fillStyle = "rgba(13, 42, 64, 0.2)";
      roundedRect(ctx, bodyX + 7, bodyY + 8, bodyWidth, height - 13, 8);
      ctx.fill();

      ctx.fillStyle = "#173f5d";
      roundedRect(ctx, bodyX - 4, bodyY - 1, bodyWidth + 8, height - 17, 8);
      ctx.fill();
      ctx.fillStyle = "#289f79";
      roundedRect(ctx, bodyX, bodyY + 3, bodyWidth, height - 25, 5);
      ctx.fill();

      const bodyGradient = ctx.createLinearGradient(bodyX, 0, bodyX + bodyWidth, 0);
      bodyGradient.addColorStop(0, "#54dfaa");
      bodyGradient.addColorStop(0.22, "#2fc794");
      bodyGradient.addColorStop(0.74, "#15926e");
      bodyGradient.addColorStop(1, "#0b7259");
      ctx.fillStyle = bodyGradient;
      ctx.fillRect(bodyX + 8, bodyY + 6, bodyWidth - 16, height - 31);

      ctx.fillStyle = "#173f5d";
      roundedRect(ctx, x - 2, y + 1, width + 4, 30, 8);
      ctx.fill();
      const rimGradient = ctx.createLinearGradient(x, 0, x + width, 0);
      rimGradient.addColorStop(0, "#67e6b5");
      rimGradient.addColorStop(0.22, "#38cc9b");
      rimGradient.addColorStop(0.76, "#188d6d");
      rimGradient.addColorStop(1, "#0e7159");
      ctx.fillStyle = rimGradient;
      roundedRect(ctx, x + 4, y + 5, width - 8, 21, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.42)";
      roundedRect(ctx, x + 11, y + 8, 8, 15, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(13,42,64,0.25)";
      ctx.fillRect(x + width - 17, y + 7, 7, 17);
    }

    drawTile(ctx, x, y, tx, ty, symbol, palette) {
      const key = this.key(tx, ty);
      if(symbol === "X" && window.MarioArt){window.MarioArt.terrain(ctx,x,y,tx,ty,this.definition.biome,!this.isSolidTile(this.getTile(tx,ty-1)),palette);return;}
      if (symbol === "X") {
        ctx.fillStyle = palette.dirt;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = "rgba(55, 31, 24, 0.18)";
        ctx.beginPath();
        ctx.arc(x + 10 + ((tx * 7 + ty * 3) % 13), y + 25, 4, 0, Math.PI * 2);
        ctx.arc(x + 33, y + 38 - ((tx * 5) % 7), 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 221, 160, 0.13)";
        ctx.beginPath();
        ctx.arc(x + 27, y + 22 + ((tx + ty) % 8), 3, 0, Math.PI * 2);
        ctx.fill();
        if (!this.isSolidTile(this.getTile(tx, ty - 1))) {
          ctx.fillStyle = "rgba(13, 42, 64, 0.18)";
          ctx.fillRect(x, y + 12, TILE, 5);
          ctx.fillStyle = palette.grass;
          ctx.fillRect(x, y, TILE, 14);
          ctx.fillStyle = "rgba(255,255,255,0.34)";
          ctx.fillRect(x, y, TILE, 5);
          ctx.fillStyle = palette.dirt;
          for (let blade = 0; blade < 4; blade += 1) {
            ctx.beginPath();
            ctx.moveTo(x + blade * 12, y + 13);
            ctx.lineTo(x + 6 + blade * 12, y + 20);
            ctx.lineTo(x + 12 + blade * 12, y + 13);
            ctx.fill();
          }
        }
        if(this.definition.biome==="snow"){
          ctx.fillStyle="rgba(162,211,236,.3)";ctx.fillRect(x,y,TILE,TILE);
          if(!this.isSolidTile(this.getTile(tx,ty-1))){ctx.fillStyle="#f3fcff";ctx.fillRect(x,y,TILE,9);ctx.fillStyle="#a9d9e7";for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(x+8+i*15,y+10);ctx.lineTo(x+11+i*15,y+22+(tx+i)%3*3);ctx.lineTo(x+15+i*15,y+10);ctx.fill();}}
        }
        if(["castle","underground"].includes(this.definition.biome)){
          ctx.strokeStyle="rgba(24,25,40,.5)";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y+24);ctx.lineTo(x+48,y+24);ctx.moveTo(x+(ty%2?12:36),y+24);ctx.lineTo(x+(ty%2?12:36),y+48);ctx.stroke();
        }
        ctx.strokeStyle = "rgba(73, 39, 28, 0.22)";
        ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
        return;
      }

      const isBonusBlock = ["?", "M", "I", "S", "L", "T"].includes(symbol);
      const used = isBonusBlock && this.usedBlocks.has(key);
      const spriteRect =
        symbol === "B"
          ? SPRITE_RECTS.brick
          : used
            ? SPRITE_RECTS.usedBlock
            : SPRITE_RECTS.questionBlock;
      const spriteSheet = isBonusBlock && !used ? "tiles" : "objects";
      if (!window.MarioArt && this.game.sprites.draw(ctx, spriteSheet, spriteRect, x, y, TILE, TILE)) {
        return;
      }
      ctx.fillStyle = "#173f5d";
      roundedRect(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 6);
      ctx.fill();
      if (isBonusBlock) {
        const blockGradient = ctx.createLinearGradient(0, y + 4, 0, y + TILE - 5);
        blockGradient.addColorStop(0, used ? "#b7c3ba" : "#ffe878");
        blockGradient.addColorStop(1, used ? "#758981" : "#efa91f");
        ctx.fillStyle = blockGradient;
        roundedRect(ctx, x + 5, y + 5, TILE - 10, TILE - 10, 3);
        ctx.fill();
        ctx.fillStyle = used ? "#667a73" : "#9b6118";
        [[10, 10], [38, 10], [10, 38], [38, 38]].forEach(([px, py]) => {
          ctx.beginPath();
          ctx.arc(x + px, y + py, 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        ctx.fillStyle = "#dd694c";
        ctx.fillRect(x + 5, y + 5, TILE - 10, TILE - 10);
        ctx.fillStyle = "#f19064";
        ctx.fillRect(x + 6, y + 6, TILE - 12, 5);
      }

      if (isBonusBlock && !used) {
        ctx.fillStyle = "#173f5d";
        ctx.font = "900 27px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("?", x + TILE / 2, y + TILE / 2 + 1);
      } else if (symbol === "B") {
        ctx.strokeStyle = "#833c32";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 5, y + TILE / 2);
        ctx.lineTo(x + TILE - 5, y + TILE / 2);
        ctx.moveTo(x + TILE / 2, y + 5);
        ctx.lineTo(x + TILE / 2, y + TILE / 2);
        ctx.moveTo(x + 16, y + TILE / 2);
        ctx.lineTo(x + 16, y + TILE - 5);
        ctx.stroke();
      }
    }
  }

  class Player {
    constructor(x, y) {
      this.x = x + 7;
      this.y = y + 3;
      this.w = 34;
      this.h = 44;
      this.vx = 0;
      this.vy = 0;
      this.grounded = false;
      this.coyoteTime = 0;
      this.jumpBuffer = 0;
      this.facing = 1;
      this.powered = false;
      this.fire = false;
      this.cape = false;
      this.starTimer = 0;
      this.invincible = 0;
      this.runTime = 0;
      this.running = false;
      this.skidding = false;
      this.crouching = false;
      this.spinJumping = false;
      this.capeGliding = false;
      this.runCharge = 0;
      this.bufferedSpin = false;
      this.previousBottom = this.y + this.h;
    }

    update(dt, input, tileMap, audio) {
      this.previousBottom = this.y + this.h;
      this.invincible = Math.max(0, this.invincible - dt);
      this.starTimer = Math.max(0, this.starTimer - dt);
      this.runTime += dt * (1 + Math.abs(this.vx) / 80);

      if (this.grounded) this.coyoteTime = 0.11;
      else this.coyoteTime = Math.max(0, this.coyoteTime - dt);

      if (input.jumpPressed || input.spinPressed) {
        this.jumpBuffer = 0.14;
        this.bufferedSpin = input.spinPressed;
      } else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

      const axis = input.axis;
      const previousSpeed = Math.abs(this.vx);
      this.running = input.run;
      this.crouching = this.powered && this.grounded && input.down;
      this.skidding = axis !== 0 && Math.abs(this.vx) > 95 && Math.sign(this.vx) !== axis;
      const chargingRun = input.run && this.grounded && Math.abs(this.vx) > 315 && !this.skidding;
      this.runCharge = clamp(this.runCharge + dt * (chargingRun ? 0.78 : -1.15), 0, 1);
      if (axis !== 0 && !this.crouching) {
        const acceleration = this.grounded
          ? this.skidding ? 2850 : input.run ? 2050 : 1520
          : input.run ? 1180 : 960;
        this.vx += axis * acceleration * dt;
        if (!this.skidding || Math.abs(this.vx) < 90) this.facing = axis;
      } else {
        const drag = this.grounded ? tileMap.definition?.biome === "snow" ? .12 : this.crouching ? 0.035 : 0.00012 : 0.065;
        this.vx *= Math.pow(drag, dt);
        if (Math.abs(this.vx) < 3) this.vx = 0;
      }
      const maxSpeed = this.crouching ? Math.max(150, Math.abs(this.vx)) : input.run ? 420 + this.runCharge * 70 : 285;
      // Shed sprint momentum gradually, particularly while already airborne.
      const speedCap = input.run || this.crouching ? maxSpeed
        : Math.max(maxSpeed, previousSpeed - dt * (this.grounded ? 460 : 110));
      this.vx = clamp(this.vx, -speedCap, speedCap);

      const startsJump = !this.crouching && this.jumpBuffer > 0 && this.coyoteTime > 0;
      if (startsJump) {
        this.spinJumping = this.bufferedSpin;
        this.vy = this.spinJumping ? -625 : -(665 + Math.min(42, Math.abs(this.vx) * 0.09));
        this.grounded = false;
        this.coyoteTime = 0;
        this.jumpBuffer = 0;
        audio.play(this.spinJumping ? "spin" : "jump");
      }
      // A buffered tap may have been released before landing.
      if ((input.jumpReleased || (startsJump && !input.jump)) && !this.spinJumping && this.vy < -210) {
        this.vy *= 0.48;
      }

      this.capeGliding = this.cape && !this.grounded && input.jump && this.vy > 30;
      const gravityScale = this.capeGliding ? 0.26 : input.jump && this.vy < 0 && !this.spinJumping ? 0.82 : 1;
      const fallLimit = this.capeGliding ? 260 : MAX_FALL_SPEED;
      this.vy = Math.min(fallLimit, this.vy + GRAVITY * gravityScale * dt);
      this.x += this.vx * dt;
      if (tileMap.resolveHorizontal(this)) this.vx = 0;
      this.y += this.vy * dt;
      tileMap.resolveVertical(this);
      if (this.grounded) {
        this.spinJumping = false;
        this.capeGliding = false;
      }

      this.x = clamp(this.x, 0, tileMap.worldWidth - this.w);
    }

    grow() {
      // Keep the movement collider unchanged so every passage remains traversable.
      // The powered form is larger visually and still functions as a one-hit shield.
      this.powered = true;
      this.invincible = 1;
    }

    grantFire() {
      this.powered = true;
      this.fire = true;
      this.cape = false;
      this.invincible = 1;
    }

    grantCape() {
      this.powered = true;
      this.fire = false;
      this.cape = true;
      this.invincible = 1;
    }

    grantStar() {
      this.starTimer = 9;
      this.invincible = 0.3;
    }

    shrink() {
      this.powered = false;
      this.fire = false;
      this.cape = false;
      this.invincible = 2;
    }

    draw(ctx, camera, sprites) {
      if(window.MarioArt){window.MarioArt.player(ctx,camera,this);return;}
      if (this.invincible > 0 && Math.floor(this.invincible * 12) % 2 === 0) return;
      const x = this.x - camera.x;
      const y = this.y - camera.y;
      let frame = 0;
      if (!this.grounded) {
        frame = this.spinJumping ? Math.floor(this.runTime * 2.2) % 4 : 3;
      } else if (this.skidding) {
        frame = 4;
      } else if (Math.abs(this.vx) > 24) {
        frame = 1 + (Math.floor(this.runTime * 0.7) % 3);
      }

      const baseRect = this.powered ? SPRITE_RECTS.marioBig : SPRITE_RECTS.marioSmall;
      const rect = { ...baseRect, x: baseRect.x + frame * 18 };
      const drawWidth = 48;
      const drawHeight = this.powered ? this.crouching ? 72 : 96 : 48;
      const drawX = x + this.w / 2 - drawWidth / 2;
      const drawY = y + this.h - drawHeight;
      const displayFacing = this.spinJumping && Math.floor(this.runTime * 2.4) % 2 ? -this.facing : this.facing;
      if (this.cape) {
        ctx.save();
        ctx.fillStyle = this.capeGliding ? "#ffd94d" : "#f3bf31";
        ctx.strokeStyle = "#8d4c16";
        ctx.lineWidth = 3;
        ctx.beginPath();
        const capeSide = displayFacing > 0 ? -1 : 1;
        const capeX = x + this.w / 2 + capeSide * 7;
        ctx.moveTo(capeX, y + 5);
        ctx.lineTo(capeX + capeSide * (this.capeGliding ? 45 : 31), y + 22);
        ctx.lineTo(capeX + capeSide * 12, y + this.h + 13);
        ctx.lineTo(capeX - capeSide * 3, y + this.h - 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      const drawn = sprites.draw(
        ctx,
        "players",
        rect,
        drawX,
        drawY,
        drawWidth,
        drawHeight,
        displayFacing < 0
      );

      if (!drawn) {
        ctx.fillStyle = "#e23b2e";
        ctx.fillRect(x + 4, y, this.w - 8, this.h);
      }
      if (this.starTimer > 0) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = Math.floor(this.starTimer * 14) % 2 ? "#fbd000" : "#51d9ff";
        ctx.fillRect(snapPixel(x - 3), snapPixel(y - 3), 42, this.h + 6);
        ctx.restore();
      }
      if (this.spinJumping) {
        ctx.save();
        ctx.strokeStyle = "rgba(255,236,112,.72)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(snapPixel(x + this.w / 2), snapPixel(y + this.h / 2), 27 + Math.sin(this.runTime * 2) * 4, 0.2, Math.PI * 1.55);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  class Level {
    constructor(definition, game) {
      this.definition = definition;
      this.game = game;
      this.tileMap = new TileMap(definition, game);
      this.coins = [];
      this.enemies = [];
      this.carriedShell = null;
      this.powerUps = [];
      this.checkpoints = [];
      this.pipes = [];
      this.hazards = [];
      this.platforms=[];this.springs=[];this.secrets=[];this.enemyShots=[];this.clock=0;
      this.finish = null;
      this.spawn = { x: TILE * 2, y: TILE * 9 };
      this.parseEntities();
    }

    parseEntities() {
      const addEntity = (entity) => {
        const x = entity.x * TILE;
        const y = entity.y * TILE;
        if(entity.type==="platform")this.platforms.push({x,y,baseX:x,baseY:y,w:(entity.width||3)*TILE,h:16,range:(entity.range||0)*TILE,axis:entity.axis||"x",crumble:entity.crumble,age:0,fall:0});
        if(entity.type==="spring")this.springs.push({x,y:y-16,w:TILE,h:16,pulse:0});
        if(entity.type==="secret")this.secrets.push({x,y,w:40,h:90});
        if (entity.type === "player") this.spawn = { x, y };
        if (entity.type === "coin") this.coins.push(new Coin(x, y));
        if (["goomba", "koopa", "buzzy", "flyer", "piranha", "swimmer", "boss"].includes(entity.type)) {
          this.enemies.push(new Enemy(x, y, entity.type, entity));
        }
        if (entity.type === "powerUp") this.powerUps.push(new PowerUp(x, y));
        if (entity.type === "checkpoint") {
          this.checkpoints.push({ x: x + 13, y: y - 47, w: 30, h: 95, active: false });
        }
        if (entity.type === "pipe") {
          this.pipes.push({ x, y, w: TILE * 2, h: TILE * 2, target: entity.target });
        }
        if (entity.type === "finish") {
          this.finish = {
            x: x + 8,
            y: y - 24,
            w: 45,
            h: 120,
            castle: Boolean(entity.castle),
            exit: Boolean(entity.exit),
          };
        }
      };

      if (Array.isArray(this.definition.entities)) {
        this.definition.entities.forEach(addEntity);
      }

      this.definition.map.forEach((row, ty) => {
        Array.from(row).forEach((symbol, tx) => {
          const x = tx * TILE;
          const y = ty * TILE;
          if (!this.definition.entities && symbol === "P") this.spawn = { x, y };
          if (!this.definition.entities && symbol === "C") this.coins.push(new Coin(x, y));
          if (!this.definition.entities && symbol === "E") this.enemies.push(new Enemy(x, y, "goomba"));
          if (!this.definition.entities && symbol === "U") this.powerUps.push(new PowerUp(x, y));
          if (!this.definition.entities && symbol === "K") {
            this.checkpoints.push({ x: x + 13, y: y - 47, w: 30, h: 95, active: false });
          }
          if (!this.definition.entities && symbol === "F") this.finish = { x: x + 8, y: y - 24, w: 45, h: 120 };
          if (symbol === "^") this.hazards.push({ x: x + 5, y: y + 18, w: TILE - 10, h: 30 });
        });
      });
    }

    positionCarriedShell(player) {
      const { enemy } = this.carriedShell;
      enemy.x = player.facing > 0 ? player.x + player.w - 8 : player.x + 8 - enemy.w;
      enemy.y = player.y + player.h - enemy.h - 4;
    }

    grabShell(enemy, player) {
      this.carriedShell = { enemy, startX: enemy.x, startY: enemy.y };
      enemy.vx = 0;
      enemy.vy = 0;
      this.positionCarriedShell(player);
    }

    releaseCarriedShell(throwShell = false) {
      if (!this.carriedShell) return;
      const { enemy, startX, startY } = this.carriedShell;
      const player = this.game.player;
      this.positionCarriedShell(player);
      this.carriedShell = null;
      const clear = () => !this.tileMap.getNearbySolidTiles(enemy)
        .some(tile => rectsOverlap(enemy, tile));
      if (!clear()) {
        enemy.x = player.x + (player.w - enemy.w) / 2;
        if (!clear()) {
          enemy.x = startX;
          enemy.y = startY;
          throwShell = false;
        }
      }
      enemy.vx = throwShell ? player.facing * 390 : 0;
      enemy.vy = 0;
      enemy.comboValue = 1;
      enemy.shellGrace = throwShell ? 0.18 : 0;
      enemy.awaitingSeparation = !throwShell;
      if (throwShell) this.game.audio.play("stomp");
    }

    update(dt) {
      const player = this.game.player;
      this.tileMap.update(dt);
      this.updateAdventure(dt);
      if (this.carriedShell) {
        if (this.game.input.run) this.positionCarriedShell(player);
        else this.releaseCarriedShell(true);
      }

      this.coins.forEach((coin) => {
        coin.update(dt);
        if (!coin.collected && rectsOverlap(player, coin.rect)) {
          coin.collected = true;
          this.game.collectCoin(coin.x, coin.y);
        }
      });

      this.enemies.forEach((enemy) => {
        if (enemy === this.carriedShell?.enemy) return;
        enemy.update(dt, this.tileMap, this.game.camera.x, player);
        if(enemy.shots.length)this.enemyShots.push(...enemy.shots.splice(0));
        const fireball = this.game.fireballs.find(
          (item) => item.active && enemy.active && !enemy.hidden && enemy.squished<=0 && enemy.hurtTimer<=0 && rectsOverlap(item, enemy)
        );
        if (fireball) {
          fireball.active = false;
          if (enemy.type !== "buzzy") {
            if (enemy.isBoss) {
              enemy.hitsRemaining -= 1;
              enemy.hurtTimer = 0.35;
              if (enemy.hitsRemaining <= 0) enemy.squished = 0.45;
            } else {
              enemy.squished = 0.24;
            }
            enemy.vx = 0;
            this.game.addScore(enemy.isBoss ? 3000 : 200);
            this.game.audio.play("stomp");
          }
        }
        const overlapsPlayer = rectsOverlap(player, enemy);
        if (!overlapsPlayer) enemy.awaitingSeparation = false;
        if (!enemy.active || enemy.hidden || enemy.squished > 0 || !overlapsPlayer ||
            enemy.shellGrace > 0 || enemy.awaitingSeparation) return;
        if (enemy.shell && Math.abs(enemy.vx) < 20) {
          if (this.game.input.run && !this.carriedShell) {
            this.grabShell(enemy, player);
            return;
          }
          enemy.kick(player.x + player.w / 2);
          player.vx = enemy.vx > 0 ? -75 : 75;
          this.game.addScore(200);
          this.game.audio.play("stomp");
          this.game.burst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#fff2a4", 5);
          return;
        }
        if (player.starTimer > 0 && !enemy.isBoss) {
          enemy.squished = 0.18;
          enemy.vx = 0;
          this.game.addScore(500);
          this.game.audio.play("stomp");
          return;
        }
        const stomped = player.vy > 80 && player.previousBottom <= enemy.y + 13;
        const capeSpinHit = player.spinJumping && player.cape && !enemy.anchored;
        if ((stomped || capeSpinHit) && !enemy.anchored) {
          const result = enemy.stomp(player.x + player.w / 2);
          player.vy = capeSpinHit && !stomped ? -260 : -430;
          this.game.addScore(result.score);
          this.game.audio.play("stomp");
          this.game.burst(enemy.x + enemy.w / 2, enemy.y + 5, "#fff2a4", 7);
          if (enemy.isBoss && !result.defeated) this.game.showToast(`${enemy.hitsRemaining} træffere tilbage`);
        } else {
          this.game.damagePlayer();
        }
      });

      this.enemies
        .filter((enemy) => enemy.active && enemy.shell && Math.abs(enemy.vx) > 150)
        .forEach((shell) => {
          this.enemies.forEach((target) => {
            if (target === shell || target === this.carriedShell?.enemy || !target.active || target.hidden || target.squished > 0 || target.isBoss) return;
            if (!rectsOverlap(shell, target)) return;
            target.squished = 0.3;
            target.vx = 0;
            shell.comboValue = Math.min(8, shell.comboValue + 1);
            this.game.addScore(200 * shell.comboValue);
            this.game.audio.play("stomp");
            this.game.burst(target.x + target.w / 2, target.y + target.h / 2, "#fff2a4", 8);
          });
        });

      this.powerUps.forEach((powerUp) => {
        powerUp.update(dt, this.tileMap);
        if (powerUp.active && rectsOverlap(player, powerUp)) {
          powerUp.active = false;
          if (powerUp.type === "mushroom") player.grow();
          if (powerUp.type === "flower") player.grantFire();
          if (powerUp.type === "feather") player.grantCape();
          if (powerUp.type === "star") player.grantStar();
          if (powerUp.type === "life") this.game.lives += 1;
          this.game.addScore(1000);
          this.game.audio.play("power");
          this.game.showToast(
            powerUp.type === "star"
              ? "Uovervindelig!"
              : powerUp.type === "life"
                ? "Ekstra liv!"
                : powerUp.type === "feather"
                  ? "Kappefjer! Hold hop for at svæve."
                  : powerUp.type === "flower"
                    ? "Ildkraft!"
                    : "Supersvamp! Ét ekstra hit."
          );
          this.game.burst(powerUp.x + powerUp.w / 2, powerUp.y, "#ffd45d", 12);
        }
      });

      this.checkpoints.forEach((checkpoint) => {
        if (!checkpoint.active && rectsOverlap(player, checkpoint)) {
          this.checkpoints.forEach((item) => {
            item.active = false;
          });
          checkpoint.active = true;
          this.game.respawnPoint = {
            x: checkpoint.x - 7,
            y: checkpoint.y + checkpoint.h - TILE,
          };
          this.game.audio.play("checkpoint");
          this.game.showToast("Checkpoint gemt");
        }
      });

      const pipe = this.pipes.find((item) =>
        player.x + player.w > item.x + 6 &&
        player.x < item.x + item.w - 6 &&
        Math.abs(player.y + player.h - item.y) < 14
      );
      if (pipe && this.game.input.down && this.game.pipeCooldown <= 0) {
        this.game.enterSubarea(pipe);
        return;
      }

      const bossAlive = this.enemies.some((enemy) => enemy.isBoss && enemy.active);
      // Flagstangen er høj: Mario skal også afslutte banen, når han rammer
      // den under et højt spring, ikke kun når hans fødder er ved jorden.
      if (this.finish && touchesFinishPole(player, this.finish)) {
        if (this.finish.exit) this.game.exitSubarea();
        else if (bossAlive) this.game.showToast("Besejr slotsherren først");
        else this.game.completeLevel();
      }
      if (this.hazards.some((hazard) => rectsOverlap(player, hazard))) this.game.damagePlayer(true);
    }

    updateAdventure(dt){
      this.clock+=dt;const p=this.game.player;
      for(const platform of this.platforms){
        const oldX=platform.x,oldY=platform.y;
        if(platform.fall>0){platform.fall+=dt;platform.y+=platform.fall*380*dt;if(platform.fall>2.5){platform.fall=0;platform.age=0;platform.x=platform.baseX;platform.y=platform.baseY;}continue;}
        platform[platform.axis]=(platform.axis==="x"?platform.baseX:platform.baseY)+Math.sin(this.clock*1.2)*platform.range;
        if(p.vy>=0&&p.previousBottom<=oldY+12&&p.y+p.h>=platform.y&&p.x+p.w>platform.x&&p.x<platform.x+platform.w){
          p.x+=platform.x-oldX;p.y=platform.y-p.h;p.vy=0;p.grounded=true;p.coyoteTime=.11;
          if(platform.crumble){platform.age+=dt;if(platform.age>.65)platform.fall=.01;}
        }
      }
      for(const spring of this.springs){spring.pulse=Math.max(0,spring.pulse-dt);if(p.vy>=0&&rectsOverlap(p,spring)){p.vy=-940;p.grounded=false;p.coyoteTime=0;spring.pulse=.4;this.game.audio.play("jump");}}
      if(this.secrets.some(gate=>rectsOverlap(p,gate))){this.game.completeLevel(true);return;}
      const aliveBoss=this.enemies.some(e=>e.isBoss&&e.active&&e.squished<=0);
      this.enemyShots=this.enemyShots.filter(shot=>{shot.life-=dt;shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;if(aliveBoss&&rectsOverlap(p,shot)){this.game.damagePlayer();return false;}return aliveBoss&&shot.life>0;});
    }

    drawAdventure(ctx,camera){
      if(window.MarioArt)window.MarioArt.adventure(ctx,camera,this);
      else {
      for(const p of this.platforms){const x=p.x-camera.x,y=p.y-camera.y;ctx.fillStyle=p.crumble?(p.age>.3?"#e9a066":"#ad845d"):"#54bfa5";ctx.fillRect(x,y,p.w,p.h);ctx.fillStyle="#fff0ac";ctx.fillRect(x,y,p.w,4);ctx.strokeStyle="#4b635d";for(let i=8;i<p.w;i+=20){ctx.beginPath();ctx.moveTo(x+i,y+4);ctx.lineTo(x+i-5,y+14);ctx.stroke();}}
      for(const s of this.springs){const x=s.x-camera.x,y=s.y-camera.y;ctx.fillStyle="#e14f58";ctx.fillRect(x,y-(s.pulse?8:0),s.w,7);ctx.strokeStyle="#d9edee";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+8,y+7);for(let i=0;i<4;i++)ctx.lineTo(x+(i%2?10:38),y+7+i*3);ctx.stroke();}
      for(const s of this.secrets){const x=s.x-camera.x,y=s.y-camera.y;ctx.fillStyle="#423764";ctx.fillRect(x,y,s.w,s.h);ctx.strokeStyle="#ffd66b";ctx.lineWidth=4;ctx.strokeRect(x,y,s.w,s.h);ctx.fillStyle="#fff0a0";ctx.font="bold 26px monospace";ctx.fillText("★",x+6,y+48);ctx.font="bold 12px monospace";ctx.fillText("HEMMELIG",x-14,y-12);}
      for(const shot of this.enemyShots){const x=shot.x-camera.x,y=shot.y-camera.y;ctx.fillStyle="#ffaf48";ctx.beginPath();ctx.ellipse(x+11,y+9,shot.wave?19:11,9,0,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff0a0";ctx.fillRect(x+6,y+5,10,6);}
      }
      const boss=this.enemies.find(e=>e.isBoss&&e.active&&e.awake&&e.squished<=0);
      if(boss){ctx.fillStyle="rgba(25,19,41,.85)";ctx.fillRect(270,32,324,52);ctx.fillStyle="#ffe7bc";ctx.font="bold 15px monospace";ctx.textAlign="center";ctx.fillText(boss.hitsRemaining<=boss.maxHits/2?"SLOTSHERREN · FASE 2":"SLOTSHERREN · FASE 1",432,52);ctx.fillStyle="#e96b68";ctx.fillRect(284,64,296*boss.hitsRemaining/boss.maxHits,8);ctx.textAlign="left";if(boss.warning>0){ctx.fillStyle="#ffe57a";ctx.font="bold 32px monospace";ctx.fillText("!",boss.x-camera.x+25,boss.y-camera.y-16);}}
    }

    draw(ctx, camera) {
      this.tileMap.draw(ctx, camera, this.definition.palette);
      this.drawAdventure(ctx,camera);
      this.hazards.forEach((hazard) => this.drawHazard(ctx, camera, hazard));
      this.checkpoints.forEach((checkpoint) => this.drawCheckpoint(ctx, camera, checkpoint));
      if (this.finish) this.drawFinish(ctx, camera, this.finish);
      if (this.game.levelIndex === 0 && this.game.state === "playing") {
        this.drawTutorial(ctx, camera);
      }
      this.coins.forEach((coin) => coin.draw(ctx, camera, this.game.sprites));
      this.powerUps.forEach((powerUp) => powerUp.draw(ctx, camera, this.game.sprites));
      this.enemies.forEach((enemy) => enemy.draw(ctx, camera, this.game.sprites));
    }

    drawTutorial(ctx, camera) {
      const tips = this.game.touchLayout?.matches ? [
        { x: 230, y: 410, title: "←  →", copy: "Bevæg dig" },
        { x: 620, y: 345, title: "B · HOP", copy: "Hold for højde" },
      ] : [
        { x: 230, y: 410, title: "A / D", copy: "Bevæg dig" },
        { x: 620, y: 345, title: "SPACE", copy: "Hold for højde" },
      ];

      tips.forEach((tip) => {
        const x = Math.floor((tip.x - camera.x) / 3) * 3;
        if (x < -170 || x > VIEW_WIDTH + 30) return;
        ctx.fillStyle = "rgba(0, 0, 0, 0.88)";
        ctx.fillRect(x, tip.y, 144, 57);
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1.5, tip.y + 1.5, 141, 54);
        ctx.fillStyle = "#fbd000";
        ctx.font = "900 17px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(tip.title, x + 71, tip.y + 23);
        ctx.fillStyle = "#fff";
        ctx.font = "800 12px ui-monospace, Consolas, monospace";
        ctx.fillText(tip.copy, x + 71, tip.y + 42);
      });
    }

    drawCheckpoint(ctx, camera, checkpoint) {
      const x = checkpoint.x - camera.x;
      const y = checkpoint.y - camera.y;
      ctx.strokeStyle = "#173f5d";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + 5, y + checkpoint.h);
      ctx.lineTo(x + 5, y + 8);
      ctx.stroke();
      ctx.fillStyle = checkpoint.active ? "#ffd45d" : "#f26850";
      ctx.strokeStyle = "#173f5d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 7, y + 10);
      ctx.lineTo(x + 35, y + 18);
      ctx.lineTo(x + 7, y + 31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    drawFinish(ctx, camera, finish) {
      const x = finish.x - camera.x;
      const y = finish.y - camera.y;
      ctx.strokeStyle = "#f7efc6";
      ctx.lineWidth = 7;
      ctx.lineCap = "square";
      ctx.beginPath();
      ctx.moveTo(x + 5, y + finish.h);
      ctx.lineTo(x + 5, y + 4);
      ctx.lineTo(x + 43, y + 4);
      ctx.lineTo(x + 43, y + finish.h);
      ctx.stroke();
      ctx.strokeStyle = "#274a70";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, y, 46, finish.h + 4);
      const tapeY = y + 28 + (Math.sin((this.game.player?.runTime || 0) * 0.42) + 1) * 25;
      ctx.strokeStyle = "#f4d838";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x + 8, tapeY);
      ctx.lineTo(x + 40, tapeY);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x + 24, tapeY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e44b38";
      ctx.lineWidth = 3;
      ctx.stroke();
      if (finish.castle) {
        const castleX = x + 58;
        const castleY = y + 18;
        ctx.fillStyle = "#173f5d";
        ctx.fillRect(castleX, castleY, 84, 90);
        ctx.fillStyle = "#8e4d43";
        ctx.fillRect(castleX + 6, castleY + 18, 72, 72);
        ctx.fillStyle = "#fff2a4";
        ctx.fillRect(castleX + 12, castleY + 6, 15, 18);
        ctx.fillRect(castleX + 57, castleY + 6, 15, 18);
        ctx.fillStyle = "#111";
        ctx.fillRect(castleX + 33, castleY + 60, 18, 30);
      }
    }

    drawHazard(ctx, camera, hazard) {
      const x = hazard.x - camera.x;
      const y = hazard.y - camera.y;
      ctx.fillStyle = "#173f5d";
      ctx.beginPath();
      for (let index = 0; index < 3; index += 1) {
        const left = x + (index * hazard.w) / 3;
        const right = x + ((index + 1) * hazard.w) / 3;
        ctx.moveTo(left, y + hazard.h);
        ctx.lineTo((left + right) / 2, y);
        ctx.lineTo(right, y + hazard.h);
      }
      ctx.fill();
      ctx.fillStyle = "#f26850";
      ctx.fillRect(x, y + hazard.h - 7, hazard.w, 7);
    }
  }

  class UI {
    constructor() {
      this.screens = {
        menu: document.getElementById("menu-screen"),
        instructions: document.getElementById("instructions-screen"),
        pause: document.getElementById("pause-screen"),
        complete: document.getElementById("complete-screen"),
        gameOver: document.getElementById("game-over-screen"),
      };
      this.hud = {
        lives: document.getElementById("hud-lives"),
        score: document.getElementById("hud-score"),
        coins: document.getElementById("hud-coins"),
        level: document.getElementById("hud-level"),
        time: document.getElementById("hud-time"),
        run: document.getElementById("hud-run"),
      };
      this.toast = document.getElementById("toast");
      this.toastTimer = null;
    }

    showOnly(name) {
      Object.entries(this.screens).forEach(([screenName, element]) => {
        element.hidden = screenName !== name;
      });
    }

    hideAll() {
      Object.values(this.screens).forEach((element) => {
        element.hidden = true;
      });
    }

    updateHud(game) {
      this.hud.lives.textContent = String(game.lives);
      this.hud.score.textContent = String(game.score).padStart(6, "0");
      this.hud.coins.textContent = String(game.coins).padStart(2, "0");
      this.hud.level.textContent = getLevelLabel(game.levelIndex);
      this.hud.time.textContent = String(Math.max(0, Math.ceil(game.timeLeft)));
      const charge = Math.round((game.player?.runCharge || 0) * 6);
      this.hud.run.textContent = `${"▰".repeat(charge)}${"▱".repeat(6 - charge)}`;
      this.hud.run.parentElement.classList.toggle("charged", charge === 6);
    }

    showToast(message) {
      this.toast.textContent = message;
      this.toast.classList.add("show");
      window.clearTimeout(this.toastTimer);
      this.toastTimer = window.setTimeout(() => this.toast.classList.remove("show"), 1800);
    }
  }

  class Game {
    constructor() {
      this.saveKey = "wutborg-mario-campaign-v2";
      this.canvas = document.getElementById("game-canvas");
      this.ctx = this.canvas.getContext("2d");
      this.renderScale = Math.min(window.devicePixelRatio || 1, 2);
      if(window.MarioArt){this.canvas.width=Math.round(VIEW_WIDTH*this.renderScale);this.canvas.height=Math.round(VIEW_HEIGHT*this.renderScale);}
      this.sprites = new SpriteAtlas();
      this.assetsReady = false;
      this.input = new InputManager();
      this.touchLayout = window.matchMedia(
        "(pointer: coarse), (max-width: 760px), (max-width: 900px) and (orientation: landscape) and (max-height: 700px)"
      );
      this.audio = new AudioManager();
      this.camera = new Camera();
      this.ui = new UI();
      this.state = "menu";
      this.progress = this.loadProgress();
      this.selectedLevel = Math.min(this.progress.unlocked, TOTAL_LEVELS - 1);
      this.selectedWorld = Math.floor(this.selectedLevel / 4);
      this.levelIndex = 0;
      this.level = null;
      this.player = null;
      this.lives = 3;
      this.coins = 0;
      this.totalCoins = 0;
      this.score = 0;
      this.timeLeft = LEVEL_DEFINITIONS[0].time;
      this.respawnPoint = null;
      this.particles = [];
      this.fireballs = [];
      this.transition = 0;
      this.transitionKind = "";
      this.shake = 0;
      this.readyTimer = 0;
      this.finishTimer = 0;
      this.pipeCooldown = 0;
      this.subareaContext = null;
      this.accumulator = 0;
      this.lastTime = performance.now();
      this.bindUI();
      this.prepareAssets();
      this.populateCampaignPicker();
      this.loadLevel(this.selectedLevel);
      this.state = "menu";
      this.ui.showOnly("menu");
      this.loop = this.loop.bind(this);
      document.addEventListener("visibilitychange", () => this.handleVisibilityChange());
      requestAnimationFrame(this.loop);
    }

    bindUI() {
      document.getElementById("start-button").addEventListener("click", () => {
        if (!this.assetsReady) return;
        this.audio.ensureContext();
        this.startNewGame(this.selectedLevel);
      });
      document.getElementById("instructions-button").addEventListener("click", () => {
        this.ui.showOnly("instructions");
      });
      document.querySelectorAll("[data-close-instructions]").forEach((button) => {
        button.addEventListener("click", () => this.ui.showOnly("menu"));
      });
      document.getElementById("resume-button").addEventListener("click", () => this.resume());
      const togglePause = () => {
        if (this.state === "playing") this.pause();
        else if (this.state === "paused") this.resume();
      };
      document.getElementById("pause-button").addEventListener("click", togglePause);
      document.getElementById("mobile-pause-button").addEventListener("click", togglePause);
      document.getElementById("restart-level-button").addEventListener("click", () => {
        this.restartCurrentLevel();
      });
      document.getElementById("retry-button").addEventListener("click", () => {
        this.startNewGame(this.selectedLevel);
      });
      document.getElementById("next-level-button").addEventListener("click", () => {
        if (this.levelIndex < TOTAL_LEVELS - 1) {
          this.loadLevel(this.levelIndex + 1);
          this.beginLevelIntro();
        } else {
          this.returnToMenu();
        }
      });
      document.querySelectorAll("[data-back-menu]").forEach((button) => {
        button.addEventListener("click", () => this.returnToMenu());
      });
      const muteButtons = ["mute-button", "pause-mute-button"].map(id => document.getElementById(id));
      muteButtons.forEach(button => button.addEventListener("click", () => {
        const muted = this.audio.toggle();
        if (!muted && this.state === "playing") this.audio.startMusic(this.level.definition.biome);
        muteButtons.forEach(control => {
          control.textContent = muted ? "Lyd: fra" : "Lyd: til";
          control.setAttribute("aria-pressed", String(muted));
        });
      }));
    }

    prepareAssets() {
      const startButton = document.getElementById("start-button");
      const status = document.getElementById("asset-status");
      startButton.disabled = true;
      this.sprites.ready().then(
        () => {
          this.assetsReady = true;
          startButton.disabled = false;
          status.textContent = "Klar til eventyr";
        },
        () => {
          this.assetsReady = true;
          startButton.disabled = false;
          status.textContent = "Sprites mangler – spillet bruger en enkel reservegrafik.";
        }
      );
    }

    loadProgress() {
      try {
        const stored = JSON.parse(window.localStorage.getItem(this.saveKey));
        if (stored && Number.isInteger(stored.unlocked)) {
          return {
            unlocked: clamp(stored.unlocked, 0, TOTAL_LEVELS - 1),
            completed: Array.isArray(stored.completed) ? stored.completed : [],
            bestScores: stored.bestScores && typeof stored.bestScores === "object" ? stored.bestScores : {},
          };
        }
      } catch {
        // Et ugyldigt lokalt save må aldrig blokere spilstarten.
      }
      return { unlocked: 0, completed: [], bestScores: {} };
    }

    saveProgress() {
      try {
        window.localStorage.setItem(this.saveKey, JSON.stringify(this.progress));
      } catch {
        // Kampagnen forbliver spilbar, hvis privat browsertilstand blokerer storage.
      }
    }

    populateCampaignPicker() {
      const worldPicker = document.getElementById("world-picker");
      const levelList = document.getElementById("level-choice-list");
      const summary = document.getElementById("campaign-summary");
      const label = document.getElementById("level-picker-label");
      const worlds = window.PipsSkyboundCampaign?.worlds || [{ name: "Verden 1" }];

      worldPicker.replaceChildren();
      worlds.forEach((world, worldIndex) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "world-choice";
        button.textContent = String(worldIndex + 1);
        button.title = world.name;
        button.disabled = worldIndex * 4 > this.progress.unlocked;
        button.classList.toggle("active", worldIndex === this.selectedWorld);
        button.addEventListener("click", () => {
          this.selectedWorld = worldIndex;
          this.populateCampaignPicker();
        });
        worldPicker.append(button);
      });

      const worldStart = this.selectedWorld * 4;
      label.textContent = worlds[this.selectedWorld]?.name || "Startbane";
      levelList.replaceChildren();
      for (let stage = 0; stage < 4; stage += 1) {
        const levelIndex = worldStart + stage;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "level-choice";
        button.dataset.level = String(levelIndex);
        button.textContent = getLevelLabel(levelIndex);
        button.disabled = levelIndex > this.progress.unlocked || !LEVEL_DEFINITIONS[levelIndex];
        button.classList.toggle("active", levelIndex === this.selectedLevel);
        button.addEventListener("click", () => this.selectLevel(levelIndex));
        levelList.append(button);
      }

      const completed = new Set(this.progress.completed).size;
      summary.textContent = `${completed} / ${TOTAL_LEVELS} baner klaret · ${this.progress.unlocked + 1} åbnet`;
    }

    selectLevel(levelIndex) {
      if (levelIndex > this.progress.unlocked || !LEVEL_DEFINITIONS[levelIndex]) return;
      this.selectedLevel = levelIndex;
      this.selectedWorld = Math.floor(levelIndex / 4);
      this.loadLevel(levelIndex);
      this.state = "menu";
      this.populateCampaignPicker();
    }

    unlockLevel(levelIndex) {
      const completedId = LEVEL_DEFINITIONS[this.levelIndex]?.id;
      if (completedId && !this.progress.completed.includes(completedId)) {
        this.progress.completed.push(completedId);
      }
      this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(levelIndex, TOTAL_LEVELS - 1));
      this.progress.bestScores[LEVEL_DEFINITIONS[this.levelIndex]?.id] = Math.max(
        this.progress.bestScores[LEVEL_DEFINITIONS[this.levelIndex]?.id] || 0,
        this.score
      );
      this.saveProgress();
    }

    startNewGame(levelIndex = 0) {
      this.lives = 3;
      this.coins = 0;
      this.totalCoins = 0;
      this.score = 0;
      this.loadLevel(levelIndex);
      this.beginLevelIntro();
    }

    beginLevelIntro(duration = 1.35) {
      this.state = "ready";
      this.readyTimer = duration;
      this.accumulator = 0;
      this.input.releaseAll();
      this.ui.hideAll();
    }

    loadLevel(levelIndex) {
      this.levelIndex = clamp(levelIndex, 0, TOTAL_LEVELS - 1);
      this.level = new Level(LEVEL_DEFINITIONS[this.levelIndex], this);
      this.subareaContext = null;
      this.pipeCooldown = 0;
      this.respawnPoint = { ...this.level.spawn };
      this.player = new Player(this.respawnPoint.x, this.respawnPoint.y);
      this.timeLeft = this.level.definition.time;
      this.transition = 0;
      this.transitionKind = "";
      this.particles = [];
      this.fireballs = [];
      this.camera.reset(this.player.x + this.player.w / 2 - VIEW_WIDTH * 0.42);
      this.levelStartSnapshot = {
        lives: this.lives,
        coins: this.coins,
        totalCoins: this.totalCoins,
        score: this.score,
      };
      this.ui.updateHud(this);
    }

    movePlayerThroughPipe(x, y) {
      const previous = this.player;
      this.player = new Player(x, y);
      this.player.powered = previous.powered;
      this.player.fire = previous.fire;
      this.player.cape = previous.cape;
      this.player.starTimer = previous.starTimer;
    }

    enterSubarea(pipe) {
      if (this.subareaContext) return;
      const destination = this.level.definition.subareas?.find((area) => area.id === pipe.target);
      if (!destination) return;
      this.level?.releaseCarriedShell?.();
      this.subareaContext = {
        level: this.level,
        respawnPoint: { ...this.respawnPoint },
        pipe,
      };
      this.level = new Level(destination, this);
      this.respawnPoint = { ...this.level.spawn };
      this.movePlayerThroughPipe(this.respawnPoint.x, this.respawnPoint.y);
      this.camera.reset(this.player.x + this.player.w / 2 - VIEW_WIDTH * 0.42);
      this.pipeCooldown = 0.7;
      this.showToast("Bonusrum!");
    }

    exitSubarea() {
      const context = this.subareaContext;
      if (!context) return;
      this.level = context.level;
      this.respawnPoint = context.respawnPoint;
      const exitX = context.pipe.x + context.pipe.w + 8;
      const exitY = context.pipe.y + TILE;
      this.movePlayerThroughPipe(exitX, exitY);
      this.camera.reset(this.player.x + this.player.w / 2 - VIEW_WIDTH * 0.42);
      this.subareaContext = null;
      this.pipeCooldown = 0.7;
      this.showToast("Tilbage på banen");
    }

    restartCurrentLevel() {
      const snapshot = this.levelStartSnapshot;
      if (snapshot) {
        this.lives = Math.min(this.lives, snapshot.lives);
        this.coins = snapshot.coins;
        this.totalCoins = snapshot.totalCoins;
        this.score = snapshot.score;
      }
      this.loadLevel(this.levelIndex);
      this.beginLevelIntro();
    }

    returnToMenu() {
      this.input.releaseAll();
      this.selectedLevel = this.levelIndex;
      this.selectedWorld = Math.floor(this.selectedLevel / 4);
      this.populateCampaignPicker();
      this.state = "menu";
      this.ui.showOnly("menu");
    }

    handleVisibilityChange() {
      // Do not catch up time or retain inputs across a tab or app switch.
      this.accumulator = 0;
      this.lastTime = performance.now();
      if (!document.hidden) return;
      if (this.state === "playing" && this.transition <= 0) this.pause();
      else this.input.releaseAll();
    }

    pause() {
      if (this.state !== "playing" || this.transition > 0) return;
      this.state = "paused";
      this.level?.releaseCarriedShell?.();
      this.input.releaseAll();
      this.audio.stopMusic();
      this.ui.showOnly("pause");
    }

    resume() {
      if (this.state !== "paused" || document.hidden) return;
      this.input.releaseAll();
      this.state = "playing";
      this.ui.hideAll();
      this.audio.startMusic(this.level.definition.biome);
      this.accumulator = 0;
      this.lastTime = performance.now();
    }

    collectCoin(x, y) {
      this.coins += 1;
      this.totalCoins += 1;
      this.addScore(200);
      this.audio.play("coin");
      this.burst(x, y, "#ffd45d", 7);
      if (this.coins >= 100) {
        this.coins -= 100;
        this.lives += 1;
        this.showToast("Ekstra liv!");
        this.audio.play("power");
      }
      this.ui.updateHud(this);
    }

    addScore(points) {
      this.score = Math.max(0, this.score + Math.round(points));
      this.ui.updateHud(this);
    }

    throwFireball() {
      if (!this.player.fire || this.fireballs.filter((item) => item.active).length >= 2) return;
      const direction = this.player.facing || 1;
      const x = this.player.x + (direction > 0 ? this.player.w : -18);
      const y = this.player.y + this.player.h * 0.45;
      this.fireballs.push(new Fireball(x, y, direction));
      this.audio.play("fire");
    }

    damagePlayer(forceDeath = false) {
      if (this.state !== "playing" || this.transition > 0 || this.player.invincible > 0) return;
      if (this.player.powered && !forceDeath) {
        this.level?.releaseCarriedShell?.();
        this.player.shrink();
        this.audio.play("hurt");
        this.shake = 0.25;
        this.showToast("Supersvampen reddede Mario");
        return;
      }
      this.killPlayer();
    }

    killPlayer() {
      if (this.transition > 0) return;
      this.level?.releaseCarriedShell?.();
      this.audio.play("hurt");
      this.audio.stopMusic();
      this.transition = 0.85;
      this.transitionKind = "death";
      this.player.vy = -430;
      this.player.vx *= -0.3;
      this.shake = 0.35;
    }

    finishDeathTransition() {
      this.lives -= 1;
      if (this.lives <= 0) {
        this.state = "gameOver";
        this.audio.play("gameOver");
        this.ui.showOnly("gameOver");
      } else {
        this.subareaContext = null;
        const savedRespawn = { ...this.respawnPoint };
        this.level = new Level(LEVEL_DEFINITIONS[this.levelIndex], this);
        this.respawnPoint = savedRespawn;
        this.level.checkpoints.forEach((checkpoint) => {
          const checkpointSpawnX = checkpoint.x - 7;
          checkpoint.active = Math.abs(checkpointSpawnX - savedRespawn.x) < TILE;
        });
        this.player = new Player(this.respawnPoint.x, this.respawnPoint.y);
        this.player.invincible = 1.5;
        this.camera.reset(this.player.x + this.player.w / 2 - VIEW_WIDTH * 0.42);
        this.particles = [];
        this.timeLeft = Math.max(45, this.timeLeft);
        this.beginLevelIntro(1.05);
      }
      this.ui.updateHud(this);
    }

    completeLevel(secret = false) {
      if (this.state !== "playing" || this.transition > 0) return;
      this.secretClear=secret;
      if(secret){this.unlockLevel(Math.min(TOTAL_LEVELS-1,this.levelIndex+2));this.addScore(2000);}
      this.state = "finishing";
      this.level?.releaseCarriedShell?.();
      const gate = secret ? null : this.level?.finish;
      const player = this.player;
      this.finishMotion = null;
      if (gate) {
        const groundY = gate.y + gate.h - player.h;
        this.finishMotion = {
          startX: player.x, startY: player.y, groundY,
          railX: gate.x + 5 - player.w / 2,
          slideTime: clamp(Math.abs(groundY - player.y) / 320, 0.3, 1.25),
        };
      }
      this.finishDuration = this.finishMotion ? this.finishMotion.slideTime + 1.15 : 2.1;
      this.finishTimer = this.finishDuration;
      this.completedTime = Math.max(0, Math.ceil(this.timeLeft));
      this.addScore(this.completedTime * 50);
      this.input.releaseAll();
      this.audio.play("complete");
      this.audio.stopMusic();
      this.burst(this.player.x + this.player.w / 2, this.player.y, "#ffd45d", 24);
    }

    showCompleteScreen() {
      this.state = "complete";

      const finalLevel = this.levelIndex === TOTAL_LEVELS - 1;
      this.unlockLevel(this.levelIndex + 1);
      document.getElementById("complete-kicker").textContent = finalLevel
        ? "Hele eventyret klaret"
        : "Bane klaret";
      document.getElementById("complete-title").textContent = finalLevel
        ? "Mario klarede eventyret!"
        : "Godt gået!";
      document.getElementById("complete-copy").textContent = finalLevel
        ? "Alle otte verdener er erobret. Mario har klaret hele kampagnen!"
        : `${this.level.definition.name} er gennemført. ${getLevelLabel(this.levelIndex + 1)} venter.`;
      if(this.secretClear){document.getElementById("complete-title").textContent="Hemmelig udgang fundet!";document.getElementById("complete-copy").textContent="Du har åbnet en ekstra bane på verdenskortet og fået 2.000 bonuspoint.";}
      document.getElementById("result-coins").textContent = String(this.totalCoins);
      document.getElementById("result-time").textContent = `${this.completedTime} sek.`;
      document.getElementById("next-level-button").textContent = finalLevel
        ? "Til hovedmenu"
        : "Næste bane";
      if (finalLevel && this.selectedLevel === 0) {
        void window.WutborgHighscores?.submit({
          gameKey: "pips-skybound",
          gameTitle: "Super Mario World",
          score: this.score,
          outcome: "won",
          details: {
            coins: this.totalCoins,
            lives: this.lives,
            timeLeft: this.completedTime,
            startLevel: this.selectedLevel + 1
          }
        });
      }
      this.ui.showOnly("complete");
    }

    addParticle(x, y, color, options) {
      this.particles.push(new Particle(x, y, color, options));
    }

    burst(x, y, color, count) {
      for (let index = 0; index < count; index += 1) {
        this.addParticle(x, y, color, {
          vx: (Math.random() - 0.5) * 260,
          vy: -80 - Math.random() * 260,
          size: 5 + Math.random() * 8,
          shape: index % 2 ? "circle" : "square",
        });
      }
    }

    showToast(message) {
      this.ui.showToast(message);
    }

    update(dt) {
      if (this.input.pausePressed) {
        if (this.state === "playing") this.pause();
        else if (this.state === "paused") this.resume();
      }

      this.particles = this.particles.filter((particle) => particle.update(dt));
      this.shake = Math.max(0, this.shake - dt);
      this.pipeCooldown = Math.max(0, this.pipeCooldown - dt);

      if (this.state === "ready") {
        this.readyTimer -= dt;
        if (this.readyTimer <= 0) {
          this.state = "playing";
          this.audio.startMusic(this.level.definition.biome);
          this.showToast(this.level.definition.name);
        }
        return;
      }

      if (this.state === "finishing") {
        const motion = this.finishMotion;
        const elapsed = this.finishDuration - this.finishTimer + dt;
        if (motion) {
          const player = this.player;
          const slide = clamp(elapsed / motion.slideTime, 0, 1);
          const align = clamp(elapsed / 0.15, 0, 1);
          player.y = slide < 1 ? motion.startY + (motion.groundY - motion.startY) * slide : motion.groundY;
          player.x = motion.startX + (motion.railX - motion.startX) * align
            + Math.max(0, elapsed - motion.slideTime) * 105;
          player.grounded = slide >= 1;
          player.vx = player.grounded ? 105 : 0;
          player.vy = 0;
          player.facing = 1;
          player.spinJumping = false;
          player.capeGliding = false;
          player.runTime += dt * (player.grounded ? 2 : 1);
        }
        this.finishTimer -= dt;
        if (this.finishTimer <= 0) this.showCompleteScreen();
        return;
      }

      if (this.state !== "playing") return;

      if (this.transition > 0) {
        this.transition -= dt;
        this.player.vy = Math.min(MAX_FALL_SPEED, this.player.vy + GRAVITY * dt);
        this.player.x += this.player.vx * dt;
        this.player.y += this.player.vy * dt;
        if (this.transition <= 0 && this.transitionKind === "death") {
          this.transitionKind = "";
          this.finishDeathTransition();
        }
        return;
      }

      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.killPlayer();
        return;
      }

      this.player.update(dt, this.input, this.level.tileMap, this.audio);
      if (this.input.firePressed) this.throwFireball();
      this.fireballs.forEach((fireball) => fireball.update(dt, this.level.tileMap));
      this.fireballs = this.fireballs.filter((fireball) => fireball.active);
      this.level.update(dt);
      this.camera.update(this.player, this.level.tileMap.worldWidth, dt);
      if (this.player.y > this.level.tileMap.worldHeight + 120) this.killPlayer();
      this.ui.updateHud(this);
    }

    drawBackground() {
      if(window.MarioArt){window.MarioArt.background(this.ctx,this);return;}
      const ctx = this.ctx;
      const palette = this.level.definition.palette;
      const biome = this.level.definition.biome || "overworld";
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
      sky.addColorStop(0, palette.skyTop);
      sky.addColorStop(1, ["night", "castle", "underground"].includes(biome) ? palette.skyBottom : "#b9ebff");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

      if (["underground", "castle"].includes(biome)) {
        this.drawDungeonBackdrop(biome === "castle");
        this.drawScenicDetails(palette,biome);
        return;
      }

      if (biome === "night") this.drawStars();

      this.drawClouds(this.camera.x * 0.08);
      this.drawWorldMountains(palette.hillFar, 510, this.camera.x * 0.1);
      this.drawHills(palette.hillNear, 522, 132, this.camera.x * 0.2);
      this.drawBushes(palette.grass, 552, this.camera.x * 0.32);
      this.drawScenicDetails(palette,biome);
      if (biome === "water") this.drawWaterline();
      if (biome === "snow") this.drawSnow();
    }

    drawScenicDetails(palette,biome){
      const ctx=this.ctx,t=this.level.clock||0,night=biome==="night",snow=biome==="snow",cave=biome==="underground",castle=biome==="castle";
      ctx.save();
      if(cave||castle){
        for(let i=-1;i<6;i++){
          const x=i*230-(this.camera.x*.18%230);
          ctx.fillStyle=castle?"#221c38":"#182f4a";ctx.beginPath();ctx.roundRect(x+25,112,140,430,[70,70,0,0]);ctx.fill();
          ctx.fillStyle=castle?"#73576a":"#527d94";ctx.fillRect(x+15,100,12,448);ctx.fillRect(x+165,100,12,448);ctx.fillRect(x+8,100,175,16);
          if(castle){const glow=ctx.createRadialGradient(x+175,270,2,x+175,270,100);glow.addColorStop(0,"rgba(255,154,69,.38)");glow.addColorStop(1,"rgba(255,154,69,0)");ctx.fillStyle=glow;ctx.fillRect(x+75,170,200,200);ctx.fillStyle="#c68b65";ctx.fillRect(x+164,290,20,10);ctx.fillStyle="#ffb958";ctx.beginPath();ctx.moveTo(x+161,288);ctx.lineTo(x+173,252+Math.sin(t*8+i)*8);ctx.lineTo(x+187,288);ctx.fill();}
          else for(let n=0;n<4;n++){ctx.fillStyle=n%2?"#73dcda":"#78acd5";ctx.beginPath();ctx.moveTo(x+52+n*18,526);ctx.lineTo(x+55+n*18,455-n%2*24);ctx.lineTo(x+77+n*18,526);ctx.fill();}
        }
      }else{
        const orb=ctx.createRadialGradient(690,110,12,690,110,100);orb.addColorStop(0,night?"rgba(230,224,255,.3)":"rgba(255,236,169,.42)");orb.addColorStop(1,"rgba(255,240,190,0)");ctx.fillStyle=orb;ctx.fillRect(590,10,200,200);ctx.fillStyle=night?"#fff2d5":"#fff1b2";ctx.beginPath();ctx.arc(690,110,night?25:37,0,Math.PI*2);ctx.fill();
        for(let layer=0;layer<2;layer++)for(let i=-1;i<8;i++){
          const spacing=layer?235:170,x=i*spacing-((this.camera.x*(layer?.28:.13))%spacing),y=layer?515:488,h=layer?210:145;
          ctx.fillStyle=layer?"#755c5b":palette.hillFar;ctx.fillRect(x+51,y-h,16,h);
          const shades=snow?["#91b8ca","#cce5eb"]:night?["#3c516e","#526d80"]:["#62a888","#318569"];
          for(let branch=0;branch<3;branch++){ctx.fillStyle=shades[layer];ctx.beginPath();ctx.moveTo(x+59,y-h-62+branch*40);ctx.lineTo(x-12-branch*9,y-h+54+branch*40);ctx.lineTo(x+130+branch*9,y-h+54+branch*40);ctx.closePath();ctx.fill();ctx.fillStyle=snow?"#e9f6f9":"rgba(193,236,158,.13)";ctx.beginPath();ctx.moveTo(x+59,y-h-62+branch*40);ctx.lineTo(x+25,y-h+branch*40);ctx.lineTo(x+88,y-h+branch*40);ctx.fill();}
        }
        if(biome==="water"){ctx.fillStyle="rgba(139,231,244,.6)";for(let i=0;i<3;i++){const x=i*490+130-(this.camera.x*.15%490);ctx.fillRect(x,285,33,235);ctx.fillStyle="rgba(229,255,255,.5)";for(let n=0;n<9;n++)ctx.fillRect(x+5,290+(n*27+t*55)%218,8,14);}}
      }
      for(let i=0;i<36;i++){
        const x=((i*137-this.camera.x*.36+Math.sin(t+i)*12)%VIEW_WIDTH+VIEW_WIDTH)%VIEW_WIDTH,y=80+(i*89+t*(snow?24:castle?-18:8)+8000)%420;
        ctx.fillStyle=snow?"rgba(255,255,255,.8)":castle?"#ffd087":night?"rgba(255,235,160,.55)":"rgba(233,238,158,.55)";ctx.fillRect(x,y,snow?4:3,snow?4:2);
      }
      ctx.restore();
    }

    drawDungeonBackdrop(castle) {
      const ctx = this.ctx;
      const color = castle ? "#5b3030" : "#365070";
      const highlight = castle ? "#8b4741" : "#557b9a";
      for (let y = 24; y < VIEW_HEIGHT; y += 36) {
        for (let x = (Math.floor(this.camera.x / 12) % 2) * -24; x < VIEW_WIDTH; x += 48) {
          ctx.fillStyle = color;
          ctx.fillRect(x, y, 42, 30);
          ctx.fillStyle = highlight;
          ctx.fillRect(x + 3, y + 3, 36, 6);
        }
      }
      if (castle) {
        ctx.fillStyle = "#f06b3b";
        for (let x = 42; x < VIEW_WIDTH; x += 150) {
          ctx.fillRect(x, 170 + ((x / 3) % 4) * 18, 18, 18);
        }
      }
    }

    drawStars() {
      const ctx = this.ctx;
      ctx.fillStyle = "#fff2a4";
      for (let index = 0; index < 28; index += 1) {
        const x = (index * 97 + 31) % VIEW_WIDTH;
        const y = 30 + ((index * 53) % 310);
        ctx.fillRect(snapPixel(x), snapPixel(y), 6, 6);
      }
    }

    drawWaterline() {
      const ctx = this.ctx;
      ctx.fillStyle = "#6ee4ee";
      for (let x = 0; x < VIEW_WIDTH; x += 24) {
        ctx.fillRect(x, 520 + ((x / 24) % 2) * 6, 18, 9);
      }
    }

    drawSnow() {
      const ctx = this.ctx;
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      for (let index = 0; index < 24; index += 1) {
        const x = (index * 71 - this.camera.x * 0.18) % VIEW_WIDTH;
        const y = 42 + ((index * 89) % 420);
        ctx.fillRect(snapPixel(x), snapPixel(y), 6, 6);
      }
    }

    drawClouds(offset) {
      const ctx = this.ctx;
      for (let index = -1; index < 7; index += 1) {
        const rawX = ((index * 285 - offset) % 1995) - 120;
        const x = Math.floor(rawX / 3) * 3;
        const y = Math.floor((78 + ((index * 81 + 240) % 177)) / 3) * 3;
        ctx.fillStyle = "#d8f8f8";
        ctx.fillRect(x + 18, y + 18, 108, 30);
        ctx.fillRect(x + 42, y, 48, 60);
        ctx.fillRect(x + 78, y + 9, 42, 51);
        ctx.fillStyle = "#fff";
        ctx.fillRect(x + 24, y + 12, 90, 30);
        ctx.fillRect(x + 48, y - 6, 36, 48);
      }
    }

    drawWorldMountains(color, baseline, offset) {
      const ctx = this.ctx;
      const spacing = 330;
      for (let index = -2; index < 6; index += 1) {
        const x = Math.floor((index * spacing - (offset % spacing)) / 3) * 3;
        const height = 210 + (index % 2) * 42;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x - 30, baseline);
        ctx.quadraticCurveTo(x + 85, baseline - height, x + 165, baseline - height + 18);
        ctx.quadraticCurveTo(x + 245, baseline - height, x + 360, baseline);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.28)";
        ctx.beginPath();
        ctx.ellipse(x + 137, baseline - height + 58, 10, 19, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 190, baseline - height + 53, 10, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(20,75,70,.28)";
        ctx.fillRect(x + 70, baseline - 68, 30, 15);
        ctx.fillRect(x + 245, baseline - 104, 24, 15);
      }
    }

    drawHills(color, baseline, radius, offset) {
      const ctx = this.ctx;
      const spacing = radius * 2.4;
      for (let index = -2; index < 7; index += 1) {
        const rawX = index * spacing - (offset % spacing);
        const x = Math.floor(rawX / 3) * 3;
        ctx.fillStyle = color;
        for (let step = 0; step < 8; step += 1) {
          const inset = step * 12;
          ctx.fillRect(x + inset, baseline - (step + 1) * 12, radius * 2 - inset * 2, 12);
        }
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.fillRect(x + radius - 9, baseline - 78, 18, 12);
        ctx.fillRect(x + radius - 30, baseline - 48, 12, 9);
      }
    }

    drawBushes(color, baseline, offset) {
      const ctx = this.ctx;
      for (let index = -2; index < 9; index += 1) {
        const rawX = index * 210 - (offset % 210);
        const x = Math.floor(rawX / 3) * 3;
        ctx.fillStyle = color;
        ctx.fillRect(x, baseline - 30, 126, 30);
        ctx.fillRect(x + 18, baseline - 48, 36, 18);
        ctx.fillRect(x + 66, baseline - 60, 42, 30);
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        ctx.fillRect(x + 27, baseline - 39, 9, 9);
        ctx.fillRect(x + 81, baseline - 51, 9, 9);
      }
    }

    drawLevelIntro() {
      const ctx = this.ctx;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 30px ui-monospace, Consolas, monospace";
      ctx.fillText("VERDEN", VIEW_WIDTH / 2, 205);
      ctx.font = "900 42px ui-monospace, Consolas, monospace";
      ctx.fillText(getLevelLabel(this.levelIndex), VIEW_WIDTH / 2, 255);

      const marioX = VIEW_WIDTH / 2 - 55;
      const marioY = 340;
      const drawn = this.sprites.draw(
        ctx,
        "players",
        SPRITE_RECTS.marioSmall,
        marioX,
        marioY,
        48,
        48
      );
      if (!drawn) {
        ctx.fillStyle = "#e23b2e";
        ctx.fillRect(marioX, marioY, 48, 48);
      }
      ctx.fillStyle = "#fff";
      ctx.font = "900 28px ui-monospace, Consolas, monospace";
      ctx.textAlign = "left";
      ctx.fillText(`× ${this.lives}`, VIEW_WIDTH / 2 + 12, marioY + 25);
    }

    drawCourseClear() {
      const ctx = this.ctx;
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 34px ui-monospace, Consolas, monospace";
      ctx.fillText(`${getLevelLabel(this.levelIndex)} KLARET!`, VIEW_WIDTH / 2, 275);
      ctx.fillStyle = "#ffd800";
      ctx.font = "900 24px ui-monospace, Consolas, monospace";
      ctx.fillText(`TIDSBONUS  ${this.completedTime * 50}`, VIEW_WIDTH / 2, 325);
    }

    render() {
      const ctx = this.ctx;
      if(window.MarioArt){
        const scale=Math.min(window.devicePixelRatio||1,2);
        if(scale!==this.renderScale){this.renderScale=scale;this.canvas.width=Math.round(VIEW_WIDTH*scale);this.canvas.height=Math.round(VIEW_HEIGHT*scale);}
        ctx.setTransform(this.renderScale,0,0,this.renderScale,0,0);ctx.imageSmoothingEnabled=true;
      }else ctx.imageSmoothingEnabled=false;
      if (this.state === "ready") {
        this.drawLevelIntro();
        return;
      }
      ctx.save();
      if (this.shake > 0) {
        ctx.translate((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8);
      }
      this.drawBackground();
      this.level.draw(ctx, this.camera);
      this.player.draw(ctx, this.camera, this.sprites);
      this.fireballs.forEach((fireball) => fireball.draw(ctx, this.camera));
      this.particles.forEach((particle) => particle.draw(ctx, this.camera));

      if (this.transition > 0 && this.transitionKind === "death") {
        const alpha = clamp(1 - this.transition / 0.85, 0, 0.5);
        ctx.fillStyle = `rgba(23, 63, 93, ${alpha})`;
        ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      }
      if (this.state === "finishing") this.drawCourseClear();
      ctx.restore();
    }

    loop(timestamp) {
      if (document.hidden) {
        requestAnimationFrame(this.loop);
        return;
      }
      const frameTime = Math.min(0.25, Math.max(0, (timestamp - this.lastTime) / 1000));
      this.lastTime = timestamp;
      this.accumulator = Math.min(
        this.accumulator + frameTime,
        FIXED_STEP * MAX_STEPS_PER_FRAME
      );
      let steps = 0;
      while (this.accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME) {
        this.accumulator -= FIXED_STEP;
        this.update(FIXED_STEP);
        this.input.endFrame();
        steps += 1;
      }
      this.render();
      requestAnimationFrame(this.loop);
    }
  }

  window.PipsSkybound = {
    createMap,
    LEVEL_DEFINITIONS,
    constants: {
      VIEW_WIDTH,
      VIEW_HEIGHT,
      TILE,
      FIXED_STEP,
      MAX_STEPS_PER_FRAME,
    },
    testHooks: { Camera, Enemy, Game, InputManager, Level, Player, TileMap, touchesFinishPole },
  };

  window.addEventListener("DOMContentLoaded", () => {
    window.pipsSkyboundGame = new Game();
  });
})();
