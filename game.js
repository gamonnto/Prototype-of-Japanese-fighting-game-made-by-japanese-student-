/* --- ゲーム進行・ステージ・描画管理クラス --- */
class FightingGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d', { alpha: false });
        this.uiCache = {
            p1Hp: document.getElementById('p1-hp-bar'),
            p2Hp: document.getElementById('p2-hp-bar'),
            p1HpRed: document.getElementById('p1-hp-red'),
            p2HpRed: document.getElementById('p2-hp-red'),
            p1Sp: document.getElementById('p1-sp-bar'),
            p2Sp: document.getElementById('p2-sp-bar'),
            p1SpText: document.getElementById('p1-sp-text'),
            p2SpText: document.getElementById('p2-sp-text'),
            p1Combo: document.getElementById('p1-combo'),
            p2Combo: document.getElementById('p2-combo'),
            lastP1Hp: -1,
            lastP2Hp: -1,
            lastP1Sp: -1,
            lastP2Sp: -1,
            lastP1Combo: -1,
            lastP2Combo: -1,
            p1RedHp: 100,
            p2RedHp: 100,
            p1RedDelay: 0,
            p2RedDelay: 0
        };
        
        this.mode = 'CPU'; 
        this.difficulty = 'NORMAL';
        this.gameState = 'MENU';

        this.p1 = null;
        this.p2 = null;
        
        this.p1Char = 'MOMOTARO';
        this.p2Char = 'KAGUYA';
        this.charSelectStep = 1;

        this.timer = 99;
        this.timerInterval = null;
        this.p1Rounds = 0;
        this.p2Rounds = 0;

        this.announcementTimer = null;

        this.projectiles = [];
        this.particles = [];
        this.hitSlashes = [];
        this.muzzleFlashes = [];

        this.keys = {};
        this.touchState = {};

        this.hitstop = 0;
        this.screenShake = 0;

        this.cutinState = {
            active: false,
            timer: 0,
            maxTimer: 15, 
            fighter: null,
            moveName: '',
            charName: ''
        };
        this.danzaiCutin = {
            active: false,
            timer: 0,
            maxTimer: 60, 
            target: null,
            attacker: null
        };

        this.previousStateBeforeMoveList = 'MENU';

        this.stages = ['ONIGASHIMA', 'BAMBOO_MOON', 'MOUNT_FUJI', 'RYUGU_JO'];
        this.selectedStage = 'ONIGASHIMA';
        this.stage = this.selectedStage;
        this.items = [];
        this.itemSpawnTimer = 300; 
        this.turtleTimer = 600;  
        this.turtleWarning = 0;  
        this.turtleActive = false;
        this.turtleX = -200;
        this.turtleDir = 1; 
        this.turtleHitP1 = false;
        this.turtleHitP2 = false;
        this.windTimer = 300;
        this.windActive = false;
        this.windDir = 1;
        this.windDuration = 0;
        this.platforms = [];
        this.warashibaItem = null;
        this.firePillarTimer = 300;
        this.firePillars = [];

        this.setupInputs();
        this.gameLoop = this.gameLoop.bind(this);
        requestAnimationFrame(this.gameLoop);
    }

    setupInputs() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            sound.init();
            if (!e.repeat) {
                const p1Keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyT', 'KeyJ', 'KeyK', 'KeyL', 'KeyU'];
                const p2Keys = [
                    'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 
                    'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 
                    'KeyN', 'KeyM', 'Comma', 'Period', 
                    'Numpad1', 'Numpad2', 'Numpad3', 'Numpad0'
                ];
                if (this.p1 && p1Keys.includes(e.code)) {
                    this.p1.recordInput(e.code);
                }
                if (this.p2 && this.mode === '2P' && p2Keys.includes(e.code)) {
                    this.p2.recordInput(e.code);
                }
            }
        });
        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        // スマホ・タブレット判定＆縦画面チェック
        this.isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        const checkOrientation = () => {
            const notice = document.getElementById('rotate-notice');
            if (!notice) return;
            if (this.isTouchDevice && window.innerHeight > window.innerWidth) {
                notice.classList.remove('hidden');
            } else {
                notice.classList.add('hidden');
            }
        };
        window.addEventListener('resize', checkOrientation);
        checkOrientation();

        // タッチボタンをPCキー入力＆隠しコマンド履歴と連動
        const bindTouch = (id, shortKey, keyCode) => {
            const btn = document.getElementById(id);
            if (!btn) return;

            const press = (e) => {
                if (e.cancelable) e.preventDefault();
                if (!this.touchState[shortKey]) {
                    this.touchState[shortKey] = true;
                    if (this.p1) this.p1.recordInput(keyCode);
                }
                sound.init();
            };

            const release = (e) => {
                if (e.cancelable) e.preventDefault();
                this.touchState[shortKey] = false;
            };

            btn.addEventListener('touchstart', press, { passive: false });
            btn.addEventListener('touchend', release, { passive: false });
            btn.addEventListener('touchcancel', release, { passive: false });
            btn.addEventListener('mousedown', press);
            btn.addEventListener('mouseup', release);
            btn.addEventListener('mouseleave', release);
        };

        bindTouch('btn-up', 'W', 'KeyW');
        bindTouch('btn-down', 'S', 'KeyS');
        bindTouch('btn-left', 'A', 'KeyA');
        bindTouch('btn-right', 'D', 'KeyD');
        bindTouch('btn-light', 'J', 'KeyJ');
        bindTouch('btn-heavy', 'K', 'KeyK');
        bindTouch('btn-special', 'L', 'KeyL');
        bindTouch('btn-super', 'U', 'KeyU');
    }

    startBattle() {
        clearInterval(this.timerInterval);
        this.timerInterval = null;

        this.p1 = new Fighter(this, 1, 350, this.p1Char);
        this.p2 = new Fighter(this, 2, 930, this.p2Char);

        this.projectiles = [];
        this.particles = [];
        this.hitSlashes = [];
        this.muzzleFlashes = [];
        this.items = [];
        this.itemSpawnTimer = 300; 

        this.hitstop = 0;
        this.screenShake = 0;
        this.cutinState.active = false;
        this.timer = 99;
        
        this.stage = this.selectedStage;
        if (this.selectedStage === 'WARASHIBE') {
            this.warashibaItem = {
                x: 640,
                y: -50,
                vy: 2.2,
                spawnTimer: 1200, 
                active: false,
                used: false
            };
        } else {
            this.warashibaItem = null;
        }
        if (this.selectedStage === 'SAINO_KAWARA') {
            this.firePillars = [];
            this.firePillarTimer = 200;
        }

        if (this.mode !== 'PRACTICE') {
            this.startTimer();
        }

        if (this.selectedStage === 'RAIJIN_CLOUD') {
            this.platforms = [
                { x: 260, y: 440, w: 220 },
                { x: 800, y: 440, w: 220 },
                { x: 530, y: 310, w: 220 }
            ];
        } else if (this.selectedStage === 'TANUKI_YASHIKI') {
            this.platforms = [
                { x: 250, y: 430, w: 210, type: 'TATAMI' },
                { x: 820, y: 430, w: 210, type: 'TATAMI' },
                { x: 530, y: 300, w: 220, type: 'KAMOIS' }
            ];
        } else {
            this.platforms = [];
        }

        this.gameState = 'FIGHT';
        document.getElementById('hud').classList.remove('hidden');
        if (this.isTouchDevice) document.getElementById('touch-controls').classList.remove('hidden');
        document.getElementById('pause-btn').classList.remove('hidden');
        document.getElementById('main-menu').classList.add('hidden');
        document.getElementById('difficulty-modal').classList.add('hidden');
        document.getElementById('char-select').classList.add('hidden');
        document.getElementById('stage-select').classList.add('hidden');
        document.getElementById('story-stage-select').classList.add('hidden');
        document.getElementById('movelist-screen').classList.add('hidden');

        document.getElementById('p1-name').innerText = CHARACTER_DATA[this.p1Char].name;
        document.getElementById('p2-name').innerText = CHARACTER_DATA[this.p2Char].name;
        document.getElementById('game-mode-tag').innerText = this.mode === 'CPU' ? `VS CPU (${this.difficulty})` : this.mode;

        this.updateRoundIcons();
        this.showAnnouncement(this.p1Rounds + this.p2Rounds === 0 ? "勝負 開始！" : "いざ尋常に！", 1200, () => {
            this.showAnnouncement("勝負！", 800);
        });
        const isEnmaStory = (this.mode === 'STORY' && this.p2Char === 'ENMA');
        sound.playBattleBGM(isEnmaStory, true);
    }

    startTimer() {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        if (this.mode === 'PRACTICE') return;
        this.timerInterval = setInterval(() => {
            if (this.gameState !== 'FIGHT' || this.cutinState.active) return;
            if (this.timer > 0) {
                this.timer--;
                const timerEl = document.getElementById('timer');
                if (timerEl) timerEl.innerText = this.timer;
                if (this.timer === 0) {
                    this.checkRoundWinner(true);
                }
            }
        }, 1000);
    }

    updateRoundIcons() {
        const p1Box = document.getElementById('p1-rounds');
        const p2Box = document.getElementById('p2-rounds');
        p1Box.innerHTML = '';
        p2Box.innerHTML = '';
        for (let i = 0; i < 2; i++) {
            p1Box.innerHTML += `<div class="w-3 h-3 rounded-full ${i < this.p1Rounds ? 'bg-yellow-400 glow-text-yellow' : 'bg-gray-700'}"></div>`;
            p2Box.innerHTML += `<div class="w-3 h-3 rounded-full ${i < this.p2Rounds ? 'bg-yellow-400 glow-text-yellow' : 'bg-gray-700'}"></div>`;
        }
    }

    clearAnnouncements() {
        if (this.announcementTimer) {
            clearTimeout(this.announcementTimer);
            this.announcementTimer = null;
        }
        const overlay = document.getElementById('announcement-overlay');
        if (overlay) overlay.classList.add('hidden');
    }

    showAnnouncement(text, duration = 1000, callback = null) {
        if (this.announcementTimer) {
            clearTimeout(this.announcementTimer);
            this.announcementTimer = null;
        }
        const overlay = document.getElementById('announcement-overlay');
        const el = document.getElementById('announcement-text');
        el.innerText = text;
        overlay.classList.remove('hidden');
        this.announcementTimer = setTimeout(() => {
            overlay.classList.add('hidden');
            this.announcementTimer = null;
            if (callback) callback();
        }, duration);
    }

    checkRoundWinner(timeOver = false) {
        if (this.gameState !== 'FIGHT') return;
        let winner = null;
        if (timeOver) {
            if (this.p1.hp > this.p2.hp) winner = 1;
            else if (this.p2.hp > this.p1.hp) winner = 2;
        } else {
            if (this.p1.hp <= 0) winner = 2;
            else if (this.p2.hp <= 0) winner = 1;
        }
        this.gameState = 'ROUND_END';
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        sound.playKO();
        if (winner === 1) {
            this.p1Rounds++;
            this.showAnnouncement(timeOver ? '時間切れ 1P一本！' : '一本！ 1P勝利！', 1800, () => this.nextRound());
        } else if (winner === 2) {
            this.p2Rounds++;
            this.showAnnouncement(timeOver ? '時間切れ 2P一本！' : '一本！ 2P勝利！', 1800, () => this.nextRound());
        } else {
            this.showAnnouncement(timeOver ? '時間切れ 引き分け' : '相打ち！', 1800, () => this.nextRound());
        }
        this.updateRoundIcons();
    }

    nextRound() {
        if (this.p1Rounds >= 2 || this.p2Rounds >= 2) {
            const isP1Win = this.p1Rounds >= 2;
            const champ = isP1Win ? "1P 勝者なり！" : "2P 勝者なり！";

            this.showAnnouncement(champ, 2000, () => {
                this.p1Rounds = 0;
                this.p2Rounds = 0;

                if (this.mode === 'STORY') {
                    if (isP1Win) {
                        const data = STORY_DATA[currentStoryStep];

                        playDialogSequence(data.postDialog, () => {
                            if (data.unlockOnClear) {
                                unlockCharacter(data.unlockOnClear);
                                const charName = CHARACTER_DATA[data.unlockOnClear].name;
                            }
                            if (this.p2Char === 'ENMA') {
                                sound.unlockEnmaBGM();
                            }
                            updateStoryProgress(data.stageNum);

                            if (currentStoryStep < STORY_DATA.length - 1) {
                                showStoryStageSelect();
                            } else {
                                startEndingRoll();
                            }
                        });
                    } else {
                        alert("敗北してしまった…再挑戦しよう！");
                        loadStoryStage();
                    }
                } else {
                    showMainMenu();
                }
            });
        } else {
            this.startBattle();
        }
    }

    triggerCutin(fighter, moveName) {
        this.cutinState.active = true;
        this.cutinState.timer = this.cutinState.maxTimer;
        this.cutinState.fighter = fighter;
        this.cutinState.moveName = moveName;
        this.cutinState.charName = CHARACTER_DATA[fighter.charKey].name;
        sound.playCutin();
        this.screenShake = 20;
    }

    triggerDanzai(attacker, target) {
        this.danzaiCutin.active = true;
        this.danzaiCutin.timer = this.danzaiCutin.maxTimer;
        this.danzaiCutin.attacker = attacker;
        this.danzaiCutin.target = target;
        this.screenShake = 30;
        sound.playKO();
    }

    spawnHitImpact(x, y, color, isHeavy = false) {
        const angle = (Math.random() - 0.5) * 0.8 + (Math.random() > 0.5 ? 0.6 : -0.6);
        this.hitSlashes.push({
            x: x,
            y: y,
            angle: angle,
            length: isHeavy ? 140 : 80,
            color: color,
            life: isHeavy ? 12 : 8,
            maxLife: isHeavy ? 12 : 8
        });
        const particleCount = isHeavy ? 28 : 16;
        for (let i = 0; i < particleCount; i++) {
            const pAngle = Math.random() * Math.PI * 2;
            const spd = Math.random() * (isHeavy ? 18 : 10) + 2;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(pAngle) * spd,
                vy: Math.sin(pAngle) * spd,
                size: Math.random() * (isHeavy ? 7 : 4) + 2,
                color: i % 2 === 0 ? '#ffffff' : color,
                life: Math.floor(Math.random() * 15) + 10,
                maxLife: 25,
                type: 'spark'
            });
        }
    }

    spawnMuzzleFlash(x, y, color, secColor, isSuper = false) {
        this.muzzleFlashes.push({
            x: x,
            y: y,
            color: color,
            secColor: secColor,
            radius: 10,
            maxRadius: isSuper ? 90 : 45,
            life: isSuper ? 14 : 9,
            maxLife: isSuper ? 14 : 9
        });
        const sparkCount = isSuper ? 20 : 10;
        for (let i = 0; i < sparkCount; i++) {
            const pAngle = Math.random() * Math.PI * 2;
            const spd = Math.random() * 12 + 4;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(pAngle) * spd,
                vy: Math.sin(pAngle) * spd,
                size: Math.random() * 5 + 2,
                color: secColor,
                life: 12,
                maxLife: 12,
                type: 'spark'
            });
        }
    }

    update() {
        // バトル中（FIGHT）以外はタッチパッドを確実に隠す
        const tc = document.getElementById('touch-controls');
        if (tc) {
            if (this.gameState === 'FIGHT' && this.isTouchDevice) {
                tc.classList.remove('hidden');
            } else {
                tc.classList.add('hidden');
            }
        }
        if (this.gameState !== 'FIGHT' && this.gameState !== 'ROUND_END') return;

        if (this.danzaiCutin.active) {
            this.danzaiCutin.timer--;
            if (this.screenShake > 0) this.screenShake--;

            if (this.danzaiCutin.target) {
                this.danzaiCutin.target.state = 'HIT';
                this.danzaiCutin.target.vx = 0;
            }
            if (this.danzaiCutin.timer <= 0) {
                this.danzaiCutin.active = false;
                const target = this.danzaiCutin.target;
                const attacker = this.danzaiCutin.attacker;
                if (target && attacker) {
                    target.takeDamage(230 * attacker.power, attacker, 22, 35);
                    this.spawnHitImpact(target.x, target.y - 60, '#ef4444', true);
                    this.screenShake = 25;
                    for (let i = 0; i < 50; i++) {
                        this.particles.push({
                            x: target.x + (Math.random() - 0.5) * 100,
                            y: target.y - 60 + (Math.random() - 0.5) * 100,
                            vx: (Math.random() - 0.5) * 16,
                            vy: (Math.random() - 0.5) * 16,
                            size: Math.random() * 12 + 6,
                            color: Math.random() > 0.3 ? '#ef4444' : '#8b5cf6',
                            life: 25, maxLife: 25, type: 'fire'
                        });
                    }
                }
            }
            return;
        }

        if (this.stage === 'GOJO_OHASHI' && this.gameState === 'FIGHT' && !this.cutinState.active) {
            if (!this.windActive) {
                this.windTimer--;
                if (this.windTimer <= 0) {
                    this.windActive = true;
                    this.windDir = Math.random() > 0.5 ? 1 : -1;
                    this.windDuration = 200;
                    this.windTimer = 400 + Math.floor(Math.random() * 200);
                }
            } else {
                this.windDuration--;
                const baseWind = this.windDir * 2.8;

                const applyWind = (fighter) => {
                    if (!fighter || fighter.state === 'DOWN') return;
                    const airMult = fighter.isGrounded ? 1.0 : 1.5;
                    fighter.x += baseWind * airMult;
                };
                applyWind(this.p1);
                applyWind(this.p2);
                for (let k = 0; k < 2; k++) {
                    if (Math.random() > 0.05) {
                        this.particles.push({
                            x: this.windDir === 1 ? -30 : 1310,
                            y: Math.random() * 580,
                            vx: this.windDir * (Math.random() * 22 + 14),
                            vy: (Math.random() - 0.5) * 6 + 1,
                            size: Math.random() * 9 + 4,
                            color: Math.random() > 0.3 ? '#f472b6' : '#fbcfe8',
                            life: 70,
                            maxLife: 70,
                            type: 'spark'
                        });
                    }
                }

                if (this.windDuration <= 0) {
                    this.windActive = false;
                }
            }
        }

        if (this.stage === 'WARASHIBE' && this.gameState === 'FIGHT' && !this.cutinState.active && this.warashibaItem) {
            const item = this.warashibaItem;

            if (!item.active && !item.used) {
                item.spawnTimer--;
                if (item.spawnTimer <= 0) {
                    item.active = true;
                    sound.playFireball();
                }
            }

            if (item.active && !item.used) {
                if (item.y < 540) {
                    item.y += item.vy;
                } else {
                    item.y = 540;
                }

                const players = [this.p1, this.p2];
                for (let p of players) {
                    if (!p) continue;
                    if (Math.abs(item.x - p.x) < 55 && Math.abs(item.y - (p.y - 40)) < 60) {
                        const tempHp = this.p1.hp;
                        this.p1.hp = this.p2.hp;
                        this.p2.hp = tempHp;

                        item.active = false;
                        item.used = true;

                        sound.playSuper();
                        this.screenShake = 25;
                        this.showAnnouncement("運命の物々交換！", 1500);

                        for (let k = 0; k < 45; k++) {
                            this.particles.push({
                                x: 640 + (Math.random() - 0.5) * 500,
                                y: 300 + (Math.random() - 0.5) * 300,
                                vx: (Math.random() - 0.5) * 14,
                                vy: (Math.random() - 0.5) * 14,
                                size: Math.random() * 10 + 4,
                                color: Math.random() > 0.4 ? '#facc15' : '#ffffff',
                                life: 25,
                                maxLife: 25,
                                type: 'spark'
                            });
                        }
                        break;
                    }
                }
            }
        }

        if (this.stage === 'SAINO_KAWARA' && this.gameState === 'FIGHT' && !this.cutinState.active) {
            this.firePillarTimer--;
            if (this.firePillarTimer <= 0) {
                this.firePillarTimer = 350 + Math.floor(Math.random() * 150);
                const count = Math.random() > 0.4 ? 3 : 2;
                for (let c = 0; c < count; c++) {
                    const pillarX = 160 + Math.random() * 960;
                    this.firePillars.push({
                        x: pillarX,
                        w: 90,
                        state: 'WARNING',
                        timer: 90
                    });
                }
            }

            for (let i = this.firePillars.length - 1; i >= 0; i--) {
                const fp = this.firePillars[i];
                fp.timer--;

                if (fp.state === 'WARNING') {
                    if (fp.timer <= 0) {
                        fp.state = 'ACTIVE';
                        fp.timer = 70;
                        sound.playFireball();
                        this.screenShake = 14;
                    }
                } else if (fp.state === 'ACTIVE') {
                    for (let k = 0; k < 3; k++) {
                        this.particles.push({
                            x: fp.x + (Math.random() - 0.5) * fp.w,
                            y: 580 - Math.random() * 320,
                            vx: (Math.random() - 0.5) * 4,
                            vy: -Math.random() * 12 - 4,
                            size: Math.random() * 14 + 6,
                            color: Math.random() > 0.3 ? '#ef4444' : (Math.random() > 0.5 ? '#a855f7' : '#facc15'),
                            life: 16,
                            maxLife: 16,
                            type: 'fire'
                        });
                    }

                    const checkHit = (fighter) => {
                        if (!fighter || fighter.state === 'DOWN') return;
                        if (Math.abs(fighter.x - fp.x) < (fp.w / 2 + 20) && fighter.y > 280) {
                            if (fp.timer % 12 === 0) {
                                fighter.takeDamage(45, fighter, 4, 10, 'FIRE_PILLAR');
                                fighter.vy = -13;
                                this.spawnHitImpact(fighter.x, fighter.y - 50, '#ef4444', true);
                                this.screenShake = 10;
                            }
                        }
                    };
                    checkHit(this.p1);
                    checkHit(this.p2);

                    if (fp.timer <= 0) {
                        this.firePillars.splice(i, 1);
                    }
                }
            }
        }

        if (this.stage === 'RYUGU_JO' && this.gameState === 'FIGHT' && !this.cutinState.active) {
            if (!this.turtleActive) {
                this.turtleTimer--;
                if (this.turtleTimer <= 120 && this.turtleTimer > 0) {
                    this.turtleWarning = this.turtleTimer;
                }
                if (this.turtleTimer <= 0) {
                    this.turtleActive = true;
                    this.turtleDir = Math.random() > 0.5 ? 1 : -1;
                    this.turtleX = this.turtleDir === 1 ? -200 : 1480;
                    this.turtleHitP1 = false;
                    this.turtleHitP2 = false;
                    this.turtleWarning = 0;
                }
            } else {
                this.turtleX += this.turtleDir * 9;

                const checkTurtleHit = (fighter, hitFlagKey) => {
                    if (!this[hitFlagKey] && Math.abs(this.turtleX - fighter.x) < 90 && fighter.y > 500) {
                        fighter.takeDamage(120 * fighter.power, fighter, 20, 25);
                        this.screenShake = 18;
                        sound.playHit(true);
                        this.spawnHitImpact(fighter.x, fighter.y - 60, '#2dd4bf', true);
                        this[hitFlagKey] = true;
                    }
                };

                if (this.p1) checkTurtleHit(this.p1, 'turtleHitP1');
                if (this.p2) checkTurtleHit(this.p2, 'turtleHitP2');

                if (Math.random() > 0.2) {
                    this.particles.push({
                        x: this.turtleX + (Math.random() - 0.5) * 120,
                        y: 580 - Math.random() * 70,
                        vx: -this.turtleDir * (Math.random() * 6 + 2),
                        vy: -Math.random() * 5 - 2,
                        size: Math.random() * 8 + 4,
                        color: Math.random() > 0.4 ? '#2dd4bf' : '#ffffff',
                        life: 16,
                        maxLife: 16,
                        type: 'spark'
                    });
                }

                if ((this.turtleDir === 1 && this.turtleX > 1500) || (this.turtleDir === -1 && this.turtleX < -220)) {
                    this.turtleActive = false;
                    this.turtleTimer = 900 + Math.floor(Math.random() * 300);
                }
            }
        }

        if (this.stage === 'OMUSUBI_YAMA' && this.gameState === 'FIGHT' && !this.cutinState.active) {
            this.itemSpawnTimer--;
            if (this.itemSpawnTimer <= 0) {
                this.itemSpawnTimer = 360 + Math.floor(Math.random() * 240);
                
                const rand = Math.random();
                let itemType = 'RICE_BALL';
                let icon = '🍙';
                if (rand > 0.8) {
                    itemType = 'BOMB';
                    icon = '💣';
                } else if (rand > 0.5) {
                    itemType = 'GOURD';
                    icon = '🍶';
                }

                this.items.push({
                    x: 120 + Math.random() * 1040,
                    y: -40,
                    vy: 2.5 + Math.random() * 1.5,
                    type: itemType,
                    icon: icon,
                    life: 600
                });
            }

            for (let i = this.items.length - 1; i >= 0; i--) {
                const item = this.items[i];
                if (item.y < 550) {
                    item.y += item.vy;
                } else {
                    item.y = 550;
                    item.life--;
                }

                const players = [this.p1, this.p2];
                for (let p of players) {
                    if (!p) continue;
                    if (Math.abs(item.x - p.x) < 50 && Math.abs(item.y - (p.y - 50)) < 60) {
                        if (item.type === 'RICE_BALL') {
                            p.hp = Math.min(p.maxHp, p.hp + 180);
                            this.spawnMuzzleFlash(p.x, p.y - 50, '#34d399', '#ffffff', false);
                        } else if (item.type === 'GOURD') {
                            p.sp = Math.min(100, p.sp + 35);
                            this.spawnMuzzleFlash(p.x, p.y - 50, '#facc15', '#ffffff', false);
                        } else if (item.type === 'BOMB') {
                            p.takeDamage(110, p, 10, 15);
                            this.spawnHitImpact(p.x, p.y - 50, '#ef4444', true);
                            this.screenShake = 14;
                        }
                        this.items.splice(i, 1);
                        break;
                    }
                }

                if (item && item.life <= 0) {
                    this.items.splice(i, 1);
                }
            }
        }

        if (this.cutinState.active) {
            this.cutinState.timer--;
            if (this.screenShake > 0) this.screenShake--;

            if (this.cutinState.timer <= 0) {
                this.cutinState.active = false;
                if (this.cutinState.fighter) {
                    this.cutinState.fighter.executeSuperAfterCutin(this.cutinState.fighter.num === 1 ? this.p2 : this.p1);
                }
            }
            return;
        }

        if (this.hitstop > 0) {
            this.hitstop--;
            return;
        }

        this.p1.update(this.p2);
        this.p2.update(this.p1);

        const minDistance = 60;
        const diffX = this.p2.x - this.p1.x;
        const dist = Math.abs(diffX);
        const diffY = Math.abs(this.p2.y - this.p1.y);

        if (dist < minDistance && diffY < 60) {
            const overlap = minDistance - dist;
            const sign = diffX >= 0 ? 1 : -1;

            this.p1.x -= (overlap / 2) * sign;
            this.p2.x += (overlap / 2) * sign;

            if (this.p1.x < 50) {
                this.p1.x = 50;
                this.p2.x = 50 + minDistance;
            } else if (this.p1.x > 1230) {
                this.p1.x = 1230;
                this.p2.x = 1230 - minDistance;
            }

            if (this.p2.x < 50) {
                this.p2.x = 50;
                this.p1.x = 50 + minDistance;
            } else if (this.p2.x > 1230) {
                this.p2.x = 1230;
                this.p1.x = 1230 - minDistance;
            }
        }

        if (this.p1.state !== 'DOWN' && this.p2.state !== 'DOWN') {
            if (this.p1.x < this.p2.x) {
                this.p1.facingRight = true;
                this.p2.facingRight = false;
            } else {
                this.p1.facingRight = false;
                this.p2.facingRight = true;
            }
        }

        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            if (p.platform) {
                if (p.x < p.platform.x || p.x > p.platform.x + p.platform.w) {
                    for (let k = 0; k < 8; k++) {
                        this.particles.push({
                            x: p.x,
                            y: p.platform.y,
                            vx: (Math.random() - 0.5) * 6,
                            vy: -Math.random() * 4 - 1,
                            size: Math.random() * 6 + 2,
                            color: p.color || '#64748b',
                            life: 12,
                            maxLife: 12,
                            type: 'spark'
                        });
                    }
                    this.projectiles.splice(i, 1);
                    continue;
                }
            }

            if (p.type === 'SAKURA_TREE') {
                p.life--;
                for (let k = 0; k < 4; k++) {
                    const px = p.x + (Math.random() - 0.5) * 120;
                    const py = p.y - 100 - Math.random() * 120;
                    this.particles.push({
                        x: px,
                        y: py,
                        vx: (Math.random() - 0.5) * 6 + p.dir * 2,
                        vy: (Math.random() - 0.5) * 4 - 1,
                        size: Math.random() * 6 + 3,
                        color: Math.random() > 0.3 ? '#f472b6' : '#ffffff',
                        life: 20,
                        maxLife: 20,
                        type: 'spark'
                    });
                }
                const target = p.owner === 1 ? this.p2 : this.p1;
                if (!p.hasHit && Math.abs(p.x - target.x) < 95 && target.y > 400) {
                    target.takeDamage(p.damage, p.owner === 1 ? this.p1 : this.p2, 14, 20);
                    this.spawnHitImpact(target.x, target.y - 60, '#f472b6', true);
                    this.screenShake = 16;
                    p.hasHit = true;
                }

                if (p.life <= 0) {
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            if (p.type === 'OTOHIME_TORNADO') {
                p.life--;
                p.x += p.vx;
                for (let k = 0; k < 6; k++) {
                    const px = p.x + (Math.random() - 0.5) * 120;
                    const py = 580 - Math.random() * 220;
                    this.particles.push({
                        x: px,
                        y: py,
                        vx: (Math.random() - 0.5) * 8 + p.dir * 2,
                        vy: -Math.random() * 8 - 2,
                        size: Math.random() * 18 + 10,
                        color: Math.random() > 0.3 ? (Math.random() > 0.5 ? '#14b8a6' : '#5eead4') : '#e2e8f0',
                        life: 20,
                        maxLife: 20,
                        type: 'fire'
                    });
                }
                const target = p.owner === 1 ? this.p2 : this.p1;
                if (Math.abs(p.x - target.x) < 110 && target.y > 350) {
                    if (p.hitCooldown <= 0) {
                        target.takeDamage(p.damage / 8, p.owner === 1 ? this.p1 : this.p2, 3, 6, p.type);
                        target.poisonTimer = 300;
                        this.spawnHitImpact(target.x, target.y - 60, '#14b8a6', true);
                        p.hitCooldown = 5;
                    }
                }
                if (p.hitCooldown > 0) p.hitCooldown--;

                if (p.life <= 0) {
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            if (p.type === 'ICE_SPIKE_WAVE') {
                p.life--;
                const target = p.owner === 1 ? this.p2 : this.p1;
                const hitWidth = 50 * p.scale;
                const hitHeight = 110 * p.scale;

                if (!p.hasHit && Math.abs(p.x - target.x) < hitWidth && target.y > (580 - hitHeight)) {
                    target.takeDamage(p.damage, p.owner === 1 ? this.p1 : this.p2, 6 + p.scale * 3, 20, p.type);
                    target.vy = -9 - p.scale * 3;
                    this.spawnHitImpact(target.x, target.y - 60, '#38bdf8', true);
                    p.hasHit = true;
                }

                if (p.life <= 0) {
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            if (p.type === 'ICE_ICICLE' && p.y >= 570) {
                for (let k = 0; k < 14; k++) {
                    this.particles.push({
                        x: p.x + (Math.random() - 0.5) * 24,
                        y: 575,
                        vx: (Math.random() - 0.5) * 10,
                        vy: -Math.random() * 7 - 2,
                        size: Math.random() * 5 + 2,
                        color: Math.random() > 0.4 ? '#38bdf8' : '#ffffff',
                        life: 14,
                        maxLife: 14,
                        type: 'spark'
                    });
                }
                this.projectiles.splice(i, 1);
                continue;
            }

            if (p.type === 'KASA_JIZO_SUPER_JIZO') {
                p.x += p.vx;
                p.life--;
                if (Math.random() > 0.1) {
                    this.particles.push({
                        x: p.x - (p.vx >= 0 ? 50 : -50) + (Math.random() - 0.5) * 40,
                        y: 575,
                        vx: -p.vx * 0.25 + (Math.random() - 0.5) * 5,
                        vy: -Math.random() * 9 - 2,
                        size: Math.random() * 12 + 5,
                        color: Math.random() > 0.4 ? '#64748b' : '#fef08a',
                        life: 18,
                        maxLife: 18,
                        type: 'dust'
                    });
                }
                const target = p.owner === 1 ? this.p2 : this.p1;
                if (!p.hasHit && Math.abs(p.x - target.x) < 85 && Math.abs(p.y - (target.y - 60)) < 70) {
                    target.takeDamage(p.damage, p.owner === 1 ? this.p1 : this.p2, 18, 25, p.type);
                    this.spawnHitImpact(target.x, target.y - 60, '#fef08a', true);
                    this.screenShake = 18;
                    p.hasHit = true;
                }
                if (p.x < -200 || p.x > 1480 || p.life <= 0) {
                    this.projectiles.splice(i, 1);
                }
                continue;
            }

            if (p.type === 'TENGU_WIND_AIR' && p.y >= 565) {
                this.screenShake = 5;

                this.projectiles.push({
                    x: p.x,
                    y: 570,
                    vx: (p.vx >= 0 ? 1 : -1) * 9,
                    vy: 0,
                    damage: p.damage * 0.75,
                    owner: p.owner,
                    charKey: 'TENGU',
                    type: 'TENGU_WIND_GROUND',
                    color: '#10b981',
                    secColor: '#facc15',
                    life: 30,
                    trail: []
                });
                for (let k = 0; k < 14; k++) {
                    this.particles.push({
                        x: p.x + (Math.random() - 0.5) * 40,
                        y: 575,
                        vx: (Math.random() - 0.5) * 12,
                        vy: -Math.random() * 7 - 2,
                        size: Math.random() * 6 + 2,
                        color: Math.random() > 0.4 ? '#10b981' : '#facc15',
                        life: 14,
                        maxLife: 14,
                        type: 'spark'
                    });
                }

                this.projectiles.splice(i, 1);
                continue;
            }

            if (p.type === 'LASER') {
                p.life--;

                for (let k = 0; k < 3; k++) {
                    const lx = p.x + (p.dir === 1 ? Math.random() * 1250 : -Math.random() * 1250);
                    const ly = p.y + (Math.random() - 0.5) * p.height;
                    this.particles.push({
                        x: lx,
                        y: ly,
                        vx: (Math.random() - 0.5) * 8,
                        vy: (Math.random() - 0.5) * 8,
                        size: Math.random() * 6 + 3,
                        color: Math.random() > 0.4 ? '#ffffff' : p.secColor,
                        life: 10,
                        maxLife: 10,
                        type: 'spark'
                    });
                }

                const target = p.owner === 1 ? this.p2 : this.p1;
                const inX = p.dir === 1 ? (target.x >= p.x) : (target.x <= p.x);
                const inY = Math.abs((target.y - 60) - p.y) < (p.height / 2 + 35);

                if (inX && inY) {
                    if (p.hitCooldown <= 0) {
                        target.takeDamage(p.damage / 6, p.owner === 1 ? this.p1 : this.p2, 6, 8);
                        this.spawnHitImpact(target.x, target.y - 60, p.secColor, true);
                        p.hitCooldown = 4;
                    }
                }
                if (p.hitCooldown > 0) p.hitCooldown--;

                if (p.life <= 0) {
                    this.projectiles.splice(i, 1);
                }
                continue;
            }
            
            p.x += p.vx;
            if (p.charKey === 'OTOHIME' && p.type === 'FISH') {
                p.wavePhase += 0.18;
                p.y = p.baseY + Math.sin(p.wavePhase) * 35;
            }
            p.y += p.vy;
            p.life--;

            p.trail.unshift({ x: p.x, y: p.y });
            if (p.trail.length > (p.type === 'SUPER' ? 12 : 8)) {
                p.trail.pop();
            }

            if (p.charKey === 'MOMOTARO') {
                this.particles.push({
                    x: p.x - p.vx * 0.3 + (Math.random() - 0.5) * 16,
                    y: p.y + (Math.random() - 0.5) * 16,
                    vx: -p.vx * 0.2 + (Math.random() - 0.5) * 3,
                    vy: (Math.random() - 0.5) * 3 - 1,
                    size: Math.random() * 6 + 2,
                    color: Math.random() > 0.4 ? '#ff5533' : '#facc15',
                    life: 14,
                    maxLife: 14,
                    type: 'fire'
                });
            } else if (p.charKey === 'KAGUYA') {
                if (Math.random() > 0.2) {
                    this.particles.push({
                        x: p.x + (Math.random() - 0.5) * 20,
                        y: p.y + (Math.random() - 0.5) * 20,
                        vx: (Math.random() - 0.5) * 4,
                        vy: (Math.random() - 0.5) * 4,
                        size: Math.random() * 4 + 2,
                        color: '#38bdf8',
                        life: 10,
                        maxLife: 10,
                        type: 'spark'
                    });
                }
            } else if (p.charKey === 'KINTARO') {
                this.particles.push({
                    x: p.x,
                    y: p.platform ? p.platform.y - 5 : 575,
                    vx: (Math.random() - 0.5) * 4,
                    vy: -Math.random() * 6 - 2,
                    size: Math.random() * 6 + 3,
                    color: p.color,
                    life: 16,
                    maxLife: 16,
                    type: 'dust'
                });
            } else if (p.charKey === 'AKAONI') {
                this.particles.push({
                    x: p.x + (Math.random() - 0.5) * 25,
                    y: 580 - Math.random() * 40,
                    vx: (Math.random() - 0.5) * 3,
                    vy: -Math.random() * 5 - 2,
                    size: Math.random() * 8 + 3,
                    color: '#ef4444',
                    life: 15,
                    maxLife: 15,
                    type: 'fire'
                });
            } else if (p.type === 'KASA_JIZO_ROCK') {
                if (Math.random() > 0.2) {
                    this.particles.push({
                        x: p.x - (p.vx >= 0 ? 25 : -25) + (Math.random() - 0.5) * 20,
                        y: p.platform ? p.platform.y - 5 : 575,
                        vx: (Math.random() - 0.5) * 4 - p.vx * 0.3,
                        vy: -Math.random() * 5 - 1,
                        size: Math.random() * 8 + 4,
                        color: Math.random() > 0.4 ? '#64748b' : '#94a3b8',
                        life: 16,
                        maxLife: 16,
                        type: 'dust'
                    });
                }
            } else if (p.charKey === 'TENGU') {
                if (Math.random() > 0.15) {
                    this.particles.push({
                        x: p.x + (Math.random() - 0.5) * 20,
                        y: p.y + (Math.random() - 0.5) * 20,
                        vx: (Math.random() - 0.5) * 4 - p.vx * 0.2,
                        vy: (Math.random() - 0.5) * 4 - p.vy * 0.2,
                        size: Math.random() * 5 + 2,
                        color: Math.random() > 0.4 ? '#10b981' : '#facc15',
                        life: 10,
                        maxLife: 10,
                        type: 'spark'
                    });
                }
            }

            const target = p.owner === 1 ? this.p2 : this.p1;
            const hitRadius = p.type === 'SUPER' ? 65 : 40;
            if (Math.abs(p.x - target.x) < hitRadius && Math.abs(p.y - (target.y - 60)) < 60) {
                if (target.charKey === 'ENMA' && target.state === 'ATTACK' && target.attackType === 'HEAVY' && target.animFrame >= 3 && target.animFrame <= 18) {
                    p.owner = target.num;
                    p.vx = -p.vx * 1.3;
                    p.damage *= 1.3;
                    p.color = '#8b5cf6';
                    p.secColor = '#ef4444';
                    p.life = 100;

                    sound.playGuard();
                    this.screenShake = 14;
                    this.spawnMuzzleFlash(p.x, p.y, '#8b5cf6', '#ef4444', false);

                    target.state = 'IDLE';
                    target.attackType = null;

                    continue;
                }
                const isNoKnockback = (p.charKey === 'MOMOTARO' || p.charKey === 'KAGUYA' || p.type === 'ICE_SHARD');
                const pushForce = (p.type === 'ICE_SHARD') ? 0 : (isNoKnockback ? 0 : (p.type === 'SUPER' ? 18 : 10));
                const hitStun = (p.type === 'ICE_SHARD') ? 0 : 2;

                target.takeDamage(p.damage, p.owner === 1 ? this.p1 : this.p2, pushForce, hitStun, p.type);
                this.spawnHitImpact(p.x, p.y, p.color, p.type === 'SUPER');
                this.projectiles.splice(i, 1);
                continue;
            }
            if (p.life <= 0 || p.x < -100 || p.x > 1380) {
                this.projectiles.splice(i, 1);
            }
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const pt = this.particles[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.life--;
            if (pt.type === 'fire') pt.vy -= 0.1;
            if (pt.life <= 0) this.particles.splice(i, 1);
        }

        for (let i = this.hitSlashes.length - 1; i >= 0; i--) {
            const hs = this.hitSlashes[i];
            hs.life--;
            if (hs.life <= 0) this.hitSlashes.splice(i, 1);
        }

        for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
            const mf = this.muzzleFlashes[i];
            mf.radius += (mf.maxRadius - mf.radius) * 0.35;
            mf.life--;
            if (mf.life <= 0) this.muzzleFlashes.splice(i, 1);
        }

        if (this.screenShake > 0) this.screenShake--;

        this.updateUI();
    }

    updateUI() {
        if (!this.p1 || !this.p2) return;
        const u = this.uiCache;

        const p1HpPercent = Math.max(0, (this.p1.hp / this.p1.maxHp) * 100);
        const p2HpPercent = Math.max(0, (this.p2.hp / this.p2.maxHp) * 100);

        // HPバー更新（変化時のみDOM操作）
        if (p1HpPercent !== u.lastP1Hp) {
            if (p1HpPercent < u.lastP1Hp) u.p1RedDelay = 18; // 約0.3秒の遅延をフレーム管理
            if (u.p1Hp) u.p1Hp.style.width = p1HpPercent + '%';
            u.lastP1Hp = p1HpPercent;
        }
        if (u.p1RedHp > p1HpPercent) {
            if (u.p1RedDelay > 0) u.p1RedDelay--;
            else {
                u.p1RedHp = Math.max(p1HpPercent, u.p1RedHp - 2.5);
                if (u.p1HpRed) u.p1HpRed.style.width = u.p1RedHp + '%';
            }
        } else if (u.p1RedHp < p1HpPercent) {
            u.p1RedHp = p1HpPercent;
            if (u.p1HpRed) u.p1HpRed.style.width = u.p1RedHp + '%';
        }

        if (p2HpPercent !== u.lastP2Hp) {
            if (p2HpPercent < u.lastP2Hp) u.p2RedDelay = 18;
            if (u.p2Hp) u.p2Hp.style.width = p2HpPercent + '%';
            u.lastP2Hp = p2HpPercent;
        }
        if (u.p2RedHp > p2HpPercent) {
            if (u.p2RedDelay > 0) u.p2RedDelay--;
            else {
                u.p2RedHp = Math.max(p2HpPercent, u.p2RedHp - 2.5);
                if (u.p2HpRed) u.p2HpRed.style.width = u.p2RedHp + '%';
            }
        } else if (u.p2RedHp < p2HpPercent) {
            u.p2RedHp = p2HpPercent;
            if (u.p2HpRed) u.p2HpRed.style.width = u.p2RedHp + '%';
        }

        // SPゲージ更新（整数%が変わった時のみDOM操作）
        const p1SpFloor = Math.floor(this.p1.sp);
        if (p1SpFloor !== u.lastP1Sp) {
            if (u.p1Sp) u.p1Sp.style.width = this.p1.sp + '%';
            if (u.p1SpText) u.p1SpText.innerText = `SUPER ${p1SpFloor}%`;
            u.lastP1Sp = p1SpFloor;
        }

        const p2SpFloor = Math.floor(this.p2.sp);
        if (p2SpFloor !== u.lastP2Sp) {
            if (u.p2Sp) u.p2Sp.style.width = this.p2.sp + '%';
            if (u.p2SpText) u.p2SpText.innerText = `SUPER ${p2SpFloor}%`;
            u.lastP2Sp = p2SpFloor;
        }

        // コンボ表示更新（変化時のみDOM操作）
        if (this.p1.combo !== u.lastP1Combo) {
            if (u.p1Combo) {
                if (this.p1.combo > 1) {
                    u.p1Combo.innerText = `${this.p1.combo} COMBO!`;
                    u.p1Combo.classList.remove('opacity-0');
                } else {
                    u.p1Combo.classList.add('opacity-0');
                }
            }
            u.lastP1Combo = this.p1.combo;
        }

        if (this.p2.combo !== u.lastP2Combo) {
            if (u.p2Combo) {
                if (this.p2.combo > 1) {
                    u.p2Combo.innerText = `${this.p2.combo} COMBO!`;
                    u.p2Combo.classList.remove('opacity-0');
                } else {
                    u.p2Combo.classList.add('opacity-0');
                }
            }
            u.lastP2Combo = this.p2.combo;
        }
    }

    draw() {
        const ctx = this.ctx;
        if (this.gameState === 'MENU') {
            ctx.fillStyle = '#05050d';
            ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            return;
        }
        ctx.save();

        if (this.screenShake > 0) {
            const rx = (Math.random() - 0.5) * this.screenShake * 3.5;
            const ry = (Math.random() - 0.5) * this.screenShake * 3.5;
            ctx.translate(rx, ry);
        }

        const groundY = 580;
        const backgrounds = {
            ONIGASHIMA: { top: '#1a0505', bottom: '#400a0a', glow: '#ef4444', name: '鬼ヶ島・城門前' },
            BAMBOO_MOON: { top: '#05121e', bottom: '#0d2838', glow: '#38bdf8', name: '竹林月夜' },
            MOUNT_FUJI: { top: '#1e0529', bottom: '#4d1234', glow: '#f472b6', name: '霊峰富士・雲海' },
            RYUGU_JO: { top: '#021e2b', bottom: '#0a4f5c', glow: '#2dd4bf', name: '深海・竜宮城' },
            GOJO_OHASHI: { top: '#0a0a1a', bottom: '#2e1065', glow: '#c084fc', name: '五条大橋・鞍馬の宵' },
            TANUKI_YASHIKI: { top: '#1c1917', bottom: '#451a03', glow: '#f59e0b', name: '化け狸のからくり屋敷' },
            OMUSUBI_YAMA: { top: '#0284c7', bottom: '#bae6fd', glow: '#22c55e', name: 'おむすび山' },
            RAIJIN_CLOUD: { top: '#0f172a', bottom: '#1e1b4b', glow: '#facc15', name: '天空・雷神の雷雲' },
            WARASHIBE: { top: '#064e3b', bottom: '#14532d', glow: '#facc15', name: '逆転の野原' },
            SAINO_KAWARA: { top: '#130321', bottom: '#3b0764', glow: '#a855f7', name: '冥界・賽の河原' },
        };

        const stage = backgrounds[this.stage] || backgrounds.ONIGASHIMA;
       
        ctx.save();
        const bg = ctx.createLinearGradient(0, -50, 0, 770);
        bg.addColorStop(0, stage.top);
        bg.addColorStop(1, stage.bottom);
        ctx.fillStyle = bg;
        ctx.fillRect(-50, -50, 1380, 820);
        
        if (this.stage === 'BAMBOO_MOON' || this.stage === 'MOUNT_FUJI') {
            const moonGrad = ctx.createRadialGradient(950, 180, 20, 950, 180, 120);
            moonGrad.addColorStop(0, '#ffffff');
            moonGrad.addColorStop(0.3, '#fef08a');
            moonGrad.addColorStop(0.8, '#eab308');
            moonGrad.addColorStop(1, 'rgba(234, 179, 8, 0)');
            ctx.fillStyle = moonGrad;
            ctx.beginPath();
            ctx.arc(950, 180, 120, 0, Math.PI * 2);
            ctx.fill();
        }

        if (this.stage === 'MOUNT_FUJI') {
            // 遠景の山並み
            ctx.fillStyle = '#3b0d42';
            ctx.beginPath();
            ctx.moveTo(0, groundY); ctx.lineTo(0, 420); ctx.lineTo(260, 350); ctx.lineTo(520, 440);
            ctx.lineTo(800, 430); ctx.lineTo(1060, 340); ctx.lineTo(1280, 410); ctx.lineTo(1280, groundY);
            ctx.fill();

            // 霊峰富士の稜線（美しい裾野カーブ）
            ctx.fillStyle = '#25072b';
            ctx.beginPath();
            ctx.moveTo(220, groundY);
            ctx.quadraticCurveTo(490, 450, 605, 230);
            ctx.lineTo(675, 230);
            ctx.quadraticCurveTo(790, 450, 1060, groundY);
            ctx.closePath();
            ctx.fill();

            // 富士の雪化粧
            ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.beginPath();
            ctx.moveTo(605, 230);
            ctx.lineTo(675, 230);
            ctx.lineTo(715, 315);
            ctx.lineTo(685, 300);
            ctx.lineTo(660, 330);
            ctx.lineTo(640, 305);
            ctx.lineTo(615, 332);
            ctx.lineTo(590, 302);
            ctx.lineTo(565, 315);
            ctx.closePath();
            ctx.fill();

            // 雲海シルエット（固定位置で軽量描画）
            ctx.fillStyle = 'rgba(244, 114, 182, 0.16)';
            ctx.beginPath();
            ctx.arc(320, 500, 110, 0, Math.PI * 2);
            ctx.arc(480, 520, 130, 0, Math.PI * 2);
            ctx.arc(820, 515, 125, 0, Math.PI * 2);
            ctx.arc(980, 495, 105, 0, Math.PI * 2);
            ctx.fill();

            // 手前の朱色の鳥居（シルエット）
            ctx.fillStyle = '#4c0519';
            ctx.fillRect(110, 340, 18, groundY - 340);
            ctx.fillRect(230, 340, 18, groundY - 340);
            ctx.fillRect(85, 335, 190, 16);
            ctx.fillRect(98, 370, 164, 12);

        } else if (this.stage === 'ONIGASHIMA') {
            // 遠景のギザギザ岩山
            ctx.fillStyle = '#260606';
            ctx.beginPath();
            ctx.moveTo(0, groundY); ctx.lineTo(140, 230); ctx.lineTo(290, 420);
            ctx.lineTo(420, 290); ctx.lineTo(560, groundY);
            ctx.moveTo(740, groundY); ctx.lineTo(890, 270); ctx.lineTo(1030, 390);
            ctx.lineTo(1160, 200); ctx.lineTo(1280, groundY);
            ctx.fill();

            // 中央の巨大な鬼ヶ島・黒鉄城門
            ctx.fillStyle = '#170404';
            ctx.fillRect(450, 260, 380, groundY - 260);
            // 城門の反り屋根
            ctx.fillStyle = '#0f0202';
            ctx.beginPath();
            ctx.moveTo(400, 265);
            ctx.quadraticCurveTo(640, 220, 880, 265);
            ctx.lineTo(840, 230);
            ctx.lineTo(440, 230);
            ctx.closePath();
            ctx.fill();
            // 金の鬼瓦・角飾り
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.moveTo(435, 230); ctx.lineTo(420, 205); ctx.lineTo(450, 225);
            ctx.moveTo(845, 230); ctx.lineTo(860, 205); ctx.lineTo(830, 225);
            ctx.fill();
            // 城門の赤い大扉
            ctx.fillStyle = '#450a0a';
            ctx.fillRect(540, 330, 200, groundY - 330);
            ctx.strokeStyle = '#7f1d1d';
            ctx.lineWidth = 4;
            ctx.strokeRect(540, 330, 200, groundY - 330);
            ctx.beginPath(); ctx.moveTo(640, 330); ctx.lineTo(640, groundY); ctx.stroke();

            // 左右の篝火（かがりび）
            const fireFlicker = Math.sin(Date.now() * 0.02) * 5;
            for (let kx of [390, 890]) {
                ctx.fillStyle = '#1c1917';
                ctx.fillRect(kx - 14, 490, 28, groundY - 490);
                ctx.fillRect(kx - 22, 480, 44, 12);
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.moveTo(kx - 18, 480);
                ctx.quadraticCurveTo(kx, 420 + fireFlicker, kx + 18, 480);
                ctx.fill();
                ctx.fillStyle = '#facc15';
                ctx.beginPath();
                ctx.moveTo(kx - 10, 480);
                ctx.quadraticCurveTo(kx, 440 - fireFlicker, kx + 10, 480);
                ctx.fill();
            }

        } else if (this.stage === 'BAMBOO_MOON') {
            // 遠景の薄い竹林（奥行きレイヤー）
            ctx.fillStyle = '#072230';
            for (let b = 40; b < 1260; b += 110) {
                ctx.fillRect(b, 70, 12, groundY - 70);
            }

            // 手前の太い青竹と節・笹の葉
            for (let b = 80; b < 1240; b += 150) {
                ctx.fillStyle = '#0d3b49';
                ctx.fillRect(b, 50, 22, groundY - 50);
                ctx.fillStyle = '#155e75';
                ctx.fillRect(b + 4, 50, 4, groundY - 50);

                ctx.fillStyle = '#062833';
                for (let nod = 150; nod < groundY; nod += 120) {
                    ctx.fillRect(b - 3, nod, 28, 5);
                    if ((b + nod) % 2 === 0) {
                        ctx.fillStyle = '#0f4c5c';
                        ctx.beginPath();
                        ctx.ellipse(b + 28, nod - 6, 18, 4, -0.3, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.fillStyle = '#062833';
                    }
                }
            }

            // 石灯籠（いしどうろう）と温かい灯り
            ctx.fillStyle = '#0f2936';
            ctx.fillRect(240, 470, 24, groundY - 470);
            ctx.fillRect(228, 440, 48, 30);
            ctx.beginPath(); ctx.moveTo(215, 440); ctx.lineTo(252, 415); ctx.lineTo(289, 440); ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(244, 448, 16, 16);
        } else if (this.stage === 'RYUGU_JO') {
            // 海面から差し込む光の筋（ゴッドレイ）
            ctx.fillStyle = 'rgba(45, 212, 191, 0.07)';
            ctx.beginPath();
            ctx.moveTo(260, 0); ctx.lineTo(430, 0); ctx.lineTo(580, groundY); ctx.lineTo(320, groundY);
            ctx.moveTo(720, 0); ctx.lineTo(890, 0); ctx.lineTo(1080, groundY); ctx.lineTo(810, groundY);
            ctx.fill();

            // 竜宮城の本殿（二重の反り屋根）
            ctx.fillStyle = '#064e3b';
            ctx.fillRect(460, 270, 360, groundY - 270);
            ctx.fillStyle = '#042f2e';
            ctx.beginPath();
            ctx.moveTo(410, 275); ctx.quadraticCurveTo(640, 235, 870, 275);
            ctx.lineTo(820, 230); ctx.lineTo(460, 230); ctx.closePath(); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(480, 220); ctx.quadraticCurveTo(640, 190, 800, 220);
            ctx.lineTo(760, 185); ctx.lineTo(520, 185); ctx.closePath(); ctx.fill();

            // 金の鯱鉾（しゃちほこ）風飾り
            ctx.fillStyle = '#facc15';
            ctx.fillRect(515, 170, 10, 18);
            ctx.fillRect(755, 170, 10, 18);

            // 左右の珊瑚（サンゴ）
            ctx.fillStyle = '#be185d';
            ctx.beginPath();
            ctx.arc(65, groundY, 42, Math.PI, 0);
            ctx.arc(1215, groundY, 50, Math.PI, 0);
            ctx.fill();

            // ゆらゆら揺れる海藻
            const kelpWave = Math.sin(Date.now() * 0.003) * 12;
            ctx.strokeStyle = '#0d9488';
            ctx.lineWidth = 8;
            ctx.lineCap = 'round';
            for (let kx of [80, 120, 1160, 1200]) {
                ctx.beginPath();
                ctx.moveTo(kx, groundY);
                ctx.quadraticCurveTo(kx + kelpWave, 460, kx - kelpWave * 0.5, 360);
                ctx.stroke();
            }

            // 上昇する気泡（10個だけに絞って軽量化）
            ctx.strokeStyle = 'rgba(153, 246, 228, 0.35)';
            ctx.lineWidth = 1.5;
            for (let b = 0; b < 10; b++) {
                const bx = (b * 173 + 90) % 1280;
                const by = groundY - ((Date.now() * 0.04 + b * 65) % 580);
                ctx.beginPath();
                ctx.arc(bx + Math.sin(by * 0.03) * 8, by, 3 + (b % 4), 0, Math.PI * 2);
                ctx.stroke();
            }
        } else if (this.stage === 'GOJO_OHASHI') {
            const moonGrad = ctx.createRadialGradient(640, 160, 20, 640, 160, 140);
            moonGrad.addColorStop(0, '#ffffff');
            moonGrad.addColorStop(0.3, '#fef08a');
            moonGrad.addColorStop(0.7, '#c084fc');
            moonGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
            ctx.fillStyle = moonGrad;
            ctx.beginPath();
            ctx.arc(640, 160, 140, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#1e1b4b';
            ctx.beginPath();
            ctx.moveTo(0, groundY);
            ctx.lineTo(0, 480);
            ctx.lineTo(200, 480); ctx.lineTo(240, 440); ctx.lineTo(280, 480);
            ctx.lineTo(600, 480); ctx.lineTo(640, 420); ctx.lineTo(680, 480);
            ctx.lineTo(1000, 480); ctx.lineTo(1040, 430); ctx.lineTo(1080, 480);
            ctx.lineTo(1280, 480); ctx.lineTo(1280, groundY);
            ctx.fill();

            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(0, 490, 1280, 22);

            for (let bx = 80; bx < 1280; bx += 220) {
                ctx.fillStyle = '#991b1b';
                ctx.fillRect(bx - 12, 430, 24, 60);

                ctx.fillStyle = '#facc15';
                ctx.shadowColor = '#facc15';
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.arc(bx, 422, 14, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            }

            if (this.windActive) {
                ctx.save();
                ctx.font = 'bold 22px "Yuji Syuku", serif';
                ctx.fillStyle = '#f472b6';
                ctx.shadowColor = '#ec4899';
                ctx.shadowBlur = 15;
                ctx.textAlign = 'center';
                const windText = this.windDir === 1 ? '🌸 鞍馬の疾風 発生中 (右吹) 🌸' : '🌸 鞍馬の疾風 発生中 (左吹) 🌸';
                ctx.fillText(windText, 640, 100);
                ctx.restore();
            }
        } else if (this.stage === 'WARASHIBE') {
            // 遠くのなだらかな丘陵
            ctx.fillStyle = '#166534';
            ctx.beginPath();
            ctx.arc(250, 580, 240, Math.PI, 0);
            ctx.arc(1030, 580, 280, Math.PI, 0);
            ctx.fill();

            // 左の丘の上にある小さな観音堂（物語の始まりの地）
            ctx.fillStyle = '#14532d';
            ctx.fillRect(210, 305, 80, 45);
            ctx.beginPath();
            ctx.moveTo(190, 308);
            ctx.quadraticCurveTo(250, 280, 310, 308);
            ctx.closePath();
            ctx.fill();

            // 黄金色に実った稲穂（風に揺れる田園の表現）
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 2.5;
            const swayTime = Date.now() * 0.002;
            for (let rx = 40; rx < 1260; rx += 40) {
                const sway = Math.sin(swayTime + rx) * 4;
                ctx.beginPath();
                ctx.moveTo(rx, groundY);
                ctx.quadraticCurveTo(rx + sway, 548, rx + 8 + sway, 538);
                ctx.stroke();
            }

            // 逆転の藁アイテム（既存ギミック）
            if (this.warashibaItem && this.warashibaItem.active && !this.warashibaItem.used) {
                const item = this.warashibaItem;
                ctx.save();
                ctx.translate(item.x, item.y);
                ctx.shadowColor = '#facc15';
                ctx.shadowBlur = 25;

                const floatY = item.y === 540 ? Math.sin(Date.now() * 0.006) * 6 : 0;

                ctx.font = '52px "Noto Sans JP", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('🌾', 0, floatY);

                ctx.font = 'bold 16px "Yuji Syuku", serif';
                ctx.fillStyle = '#fef08a';
                ctx.fillText('逆転の藁', 0, floatY - 38);

                ctx.restore();
            }
        } else if (this.stage === 'TANUKI_YASHIKI') {
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(80, 120, 1120, 360);
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2;
            for (let sx = 80; sx <= 1200; sx += 80) {
                ctx.beginPath(); ctx.moveTo(sx, 120); ctx.lineTo(sx, 480); ctx.stroke();
            }
            for (let sy = 120; sy <= 480; sy += 60) {
                ctx.beginPath(); ctx.moveTo(80, sy); ctx.lineTo(1200, sy); ctx.stroke();
            }
            ctx.fillStyle = '#451a03';
            ctx.fillRect(0, 200, 50, 380);
            ctx.fillRect(1230, 200, 50, 380);

            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 4;
            ctx.strokeRect(5, 210, 40, 360);
            ctx.strokeRect(1235, 210, 40, 360);
            ctx.save();
            ctx.translate(640, 530);
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = 15;
            ctx.fillStyle = '#27272a';
            ctx.beginPath(); ctx.arc(0, 0, 45, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#71717a';
            ctx.fillRect(-35, -45, 70, 12);
            ctx.fillStyle = 'rgba(245, 158, 11, 0.4)';
            ctx.beginPath(); ctx.arc(40, -10, 14, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            for (let plat of this.platforms) {
                ctx.save();
                ctx.translate(plat.x, plat.y);

                if (plat.type === 'TATAMI') {
                    ctx.fillStyle = '#65a30d';
                    ctx.fillRect(0, 0, plat.w, 14);
                    ctx.fillStyle = '#15803d';
                    ctx.fillRect(0, 0, plat.w, 3);
                    ctx.fillRect(0, 11, plat.w, 3);
                } else {
                    ctx.fillStyle = '#78350f';
                    ctx.fillRect(0, 0, plat.w, 16);
                    ctx.fillStyle = '#facc15';
                    ctx.fillRect(plat.w / 2 - 20, 4, 40, 8);
                }

                ctx.restore();
            }
        } else if (this.stage === 'SAINO_KAWARA') {
            const riverGrad = ctx.createLinearGradient(0, 420, 0, groundY);
            riverGrad.addColorStop(0, 'rgba(88, 28, 135, 0.4)');
            riverGrad.addColorStop(1, 'rgba(220, 38, 38, 0.6)');
            ctx.fillStyle = riverGrad;
            ctx.fillRect(0, 420, 1280, 160);
            ctx.fillStyle = '#1e0529';
            for (let tx = 100; tx < 1200; tx += 260) {
                ctx.fillRect(tx - 15, 460, 30, 120);
                ctx.fillRect(tx - 25, 490, 50, 15);
                ctx.fillRect(tx - 20, 435, 40, 25);
                ctx.beginPath();
                ctx.arc(tx, 425, 12, 0, Math.PI * 2);
                ctx.fill();
            }
            for (let fp of this.firePillars) {
                ctx.save();
                if (fp.state === 'WARNING') {
                    const pulse = (Math.sin(Date.now() * 0.02) + 1) / 2;
                    const warnGrad = ctx.createRadialGradient(fp.x, groundY, 10, fp.x, groundY, fp.w);
                    warnGrad.addColorStop(0, `rgba(239, 68, 68, ${0.5 + pulse * 0.4})`);
                    warnGrad.addColorStop(0.7, `rgba(168, 85, 247, ${0.3 + pulse * 0.3})`);
                    warnGrad.addColorStop(1, 'rgba(0,0,0,0)');
                    ctx.fillStyle = warnGrad;
                    ctx.beginPath();
                    ctx.ellipse(fp.x, groundY, fp.w, 25, 0, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.fillStyle = '#ef4444';
                    ctx.font = 'bold 16px "Yuji Syuku", serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('⚠️ 業火発動', fp.x, groundY - 15);
                } else if (fp.state === 'ACTIVE') {
                    ctx.shadowColor = '#ef4444';
                    ctx.shadowBlur = 35;

                    const pillarGrad = ctx.createLinearGradient(fp.x, groundY, fp.x, 150);
                    pillarGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
                    pillarGrad.addColorStop(0.3, 'rgba(239, 68, 68, 0.85)');
                    pillarGrad.addColorStop(0.7, 'rgba(168, 85, 247, 0.7)');
                    pillarGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');

                    ctx.fillStyle = pillarGrad;
                    ctx.beginPath();
                    ctx.moveTo(fp.x - fp.w / 2, groundY);
                    ctx.lineTo(fp.x - fp.w / 3, 150);
                    ctx.lineTo(fp.x + fp.w / 3, 150);
                    ctx.lineTo(fp.x + fp.w / 2, groundY);
                    ctx.closePath();
                    ctx.fill();
                }
                ctx.restore();
            }
        } else if (this.stage === 'RAIJIN_CLOUD') {
            if (Math.random() < 0.03) {
                ctx.fillStyle = 'rgba(254, 240, 138, 0.15)';
                ctx.fillRect(0, 0, 1280, 580);
            }
            ctx.fillStyle = '#1e1b4b';
            ctx.beginPath();
            ctx.arc(200, 560, 180, 0, Math.PI * 2);
            ctx.arc(600, 580, 220, 0, Math.PI * 2);
            ctx.arc(1040, 550, 200, 0, Math.PI * 2);
            ctx.fill();
            for (let plat of this.platforms) {
                ctx.save();
                ctx.translate(plat.x + plat.w / 2, plat.y);
                ctx.shadowColor = '#eab308';
                ctx.shadowBlur = 18;
                ctx.fillStyle = '#312e81';
                ctx.beginPath();
                ctx.arc(-70, 15, 30, 0, Math.PI * 2);
                ctx.arc(-35, 5, 38, 0, Math.PI * 2);
                ctx.arc(0, -5, 42, 0, Math.PI * 2);
                ctx.arc(35, 5, 38, 0, Math.PI * 2);
                ctx.arc(70, 15, 30, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#818cf8';
                ctx.beginPath();
                ctx.arc(0, -6, 38, Math.PI * 1.1, Math.PI * 1.9);
                ctx.arc(-40, 2, 32, Math.PI * 1.1, Math.PI * 1.9);
                ctx.arc(40, 2, 32, Math.PI * 1.1, Math.PI * 1.9);
                ctx.fill();
                ctx.restore();
            }
        } else if (this.stage === 'OMUSUBI_YAMA') {
            // 温かい太陽
            const sunGrad = ctx.createRadialGradient(200, 130, 10, 200, 130, 80);
            sunGrad.addColorStop(0, '#ffffff');
            sunGrad.addColorStop(0.3, '#fef08a');
            sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
            ctx.fillStyle = sunGrad;
            ctx.beginPath();
            ctx.arc(200, 130, 80, 0, Math.PI * 2);
            ctx.fill();

            // ふわふわの白い雲
            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.beginPath();
            ctx.arc(380, 120, 25, 0, Math.PI * 2);
            ctx.arc(410, 110, 35, 0, Math.PI * 2);
            ctx.arc(450, 120, 25, 0, Math.PI * 2);
            ctx.arc(880, 150, 20, 0, Math.PI * 2);
            ctx.arc(910, 140, 30, 0, Math.PI * 2);
            ctx.arc(940, 150, 20, 0, Math.PI * 2);
            ctx.fill();

            // 遠景の左右の山々
            ctx.fillStyle = '#166534';
            ctx.beginPath();
            ctx.moveTo(60, groundY);
            ctx.quadraticCurveTo(320, 240, 580, groundY);
            ctx.moveTo(700, groundY);
            ctx.quadraticCurveTo(960, 210, 1220, groundY);
            ctx.fill();

            // 中央の主峰「おむすび山」（丸みのある三角おにぎりシルエット）
            ctx.fillStyle = '#15803d';
            ctx.beginPath();
            ctx.moveTo(370, groundY);
            ctx.quadraticCurveTo(610, 190, 640, 190);
            ctx.quadraticCurveTo(670, 190, 910, groundY);
            ctx.closePath();
            ctx.fill();

            // おむすびの「海苔（のり）」に見立てた麓の濃い森シルエット
            ctx.fillStyle = '#052e16';
            ctx.beginPath();
            ctx.moveTo(560, groundY);
            ctx.lineTo(580, 470);
            ctx.lineTo(700, 470);
            ctx.lineTo(720, groundY);
            ctx.closePath();
            ctx.fill();

            // 手前の里山の木々（左右のシルエット）
            ctx.fillStyle = '#14532d';
            for (let tx of [90, 160, 1120, 1190]) {
                ctx.fillRect(tx - 6, 480, 12, groundY - 480);
                ctx.beginPath();
                ctx.arc(tx, 465, 32, 0, Math.PI * 2);
                ctx.arc(tx - 20, 480, 24, 0, Math.PI * 2);
                ctx.arc(tx + 20, 480, 24, 0, Math.PI * 2);
                ctx.fill();
            }
        }    
        ctx.restore();

        const grad = ctx.createLinearGradient(0, groundY, 0, 720);
        grad.addColorStop(0, stage.glow);
        grad.addColorStop(0.12, '#151528');
        grad.addColorStop(1, '#080810');
        ctx.fillStyle = grad;
        ctx.fillRect(0, groundY, 1280, 140);

        ctx.strokeStyle = stage.glow;
        ctx.lineWidth = 4;
        ctx.shadowColor = stage.glow;
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(1280, groundY);
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.save();
        ctx.font = 'bold 20px "Yuji Syuku", serif';
        ctx.fillStyle = stage.glow;
        ctx.globalAlpha = 0.85;
        ctx.fillText(stage.name, 24, 38);
        ctx.restore();

        for (let mf of this.muzzleFlashes) {
            ctx.save();
            const alpha = mf.life / mf.maxLife;
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = mf.color;
            ctx.lineWidth = 6;
            ctx.shadowColor = mf.secColor;
            ctx.shadowBlur = 20;

            ctx.beginPath();
            ctx.arc(mf.x, mf.y, mf.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        for (let p of this.projectiles) {
            ctx.save();
            if (p.type === 'SAKURA_TREE') {
                const progress = (p.maxLife - p.life) / p.maxLife;
                let treeScaleY = Math.min(1.0, progress * 4);
                let alpha = p.life < 8 ? p.life / 8 : 1.0;

                ctx.globalAlpha = alpha;
                ctx.translate(p.x, p.y);
                ctx.scale(1, treeScaleY);
                ctx.fillStyle = '#5c3d2e';
                ctx.beginPath();
                ctx.moveTo(-15, 0);
                ctx.lineTo(-8, -140);
                ctx.lineTo(8, -140);
                ctx.lineTo(15, 0);
                ctx.closePath();
                ctx.fill();
                ctx.shadowColor = '#f472b6';
                ctx.shadowBlur = 25;

                const blooms = [
                    { x: 0, y: -160, r: 55, c: '#f472b6' },
                    { x: -35, y: -140, r: 42, c: '#fb7185' },
                    { x: 35, y: -140, r: 42, c: '#f472b6' },
                    { x: -20, y: -185, r: 38, c: '#fbcfe8' },
                    { x: 20, y: -185, r: 38, c: '#ffffff' },
                ];

                for (let b of blooms) {
                    ctx.fillStyle = b.c;
                    ctx.beginPath();
                    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
                    ctx.fill();
                }

                ctx.restore();
                continue;
            }
            
            if (p.type === 'OTOHIME_TORNADO') {
                const alpha = Math.min(1.0, p.life / 10);
                ctx.globalAlpha = alpha;
                ctx.save();
                ctx.translate(p.x, 580);

                ctx.shadowColor = '#14b8a6';
                ctx.shadowBlur = 35;
                const layers = [
                    { rX: 75, rY: 130, y: -110, color: 'rgba(20, 184, 166, 0.45)' },
                    { rX: 58, rY: 110, y: -100, color: 'rgba(94, 234, 212, 0.65)' },
                    { rX: 38, rY: 85,  y: -90,  color: 'rgba(255, 255, 255, 0.85)' },
                ];

                const rotAngle = (p.maxLife - p.life) * 0.15;
                for (let layer of layers) {
                    ctx.fillStyle = layer.color;
                    ctx.beginPath();
                    ctx.ellipse(0, layer.y, layer.rX + Math.sin(rotAngle) * 12, layer.rY, rotAngle, 0, Math.PI * 2);
                    ctx.fill();
                }

                ctx.restore();
                ctx.restore();
                continue;
            }

            if (p.type === 'LASER') {
                const alpha = Math.min(1.0, p.life / 6);
                ctx.globalAlpha = alpha;
                const laserLength = 1300;
                const startX = p.x;
                const endX = p.x + p.dir * laserLength;
                ctx.shadowColor = p.color;
                ctx.shadowBlur = 40;
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.height;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(startX, p.y);
                ctx.lineTo(endX, p.y);
                ctx.stroke();
                ctx.strokeStyle = p.secColor;
                ctx.lineWidth = p.height * 0.6;
                ctx.shadowColor = p.secColor;
                ctx.shadowBlur = 20;
                ctx.beginPath();
                ctx.moveTo(startX, p.y);
                ctx.lineTo(endX, p.y);
                ctx.stroke();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = p.height * 0.28;
                ctx.shadowColor = '#ffffff';
                ctx.shadowBlur = 15;
                ctx.beginPath();
                ctx.moveTo(startX, p.y);
                ctx.lineTo(endX, p.y);
                ctx.stroke();

                ctx.restore();
                continue;
            }

            if (p.trail.length > 1) {
                ctx.beginPath();
                ctx.moveTo(p.trail[0].x, p.trail[0].y);
                for (let t = 1; t < p.trail.length; t++) {
                    ctx.lineTo(p.trail[t].x, p.trail[t].y);
                }
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.type === 'SUPER' ? 22 : 10;
                ctx.lineCap = 'round';
                ctx.globalAlpha = 0.35;
                ctx.stroke();
            }

            ctx.globalAlpha = 1.0;

            if (p.charKey === 'MOMOTARO') {
                ctx.shadowColor = p.color;
                ctx.shadowBlur = 25;
                const radGrad = ctx.createRadialGradient(p.x, p.y, 5, p.x, p.y, p.type === 'SUPER' ? 55 : 30);
                radGrad.addColorStop(0, '#ffffff');
                radGrad.addColorStop(0.4, p.secColor);
                radGrad.addColorStop(0.8, p.color);
                radGrad.addColorStop(1, 'rgba(255, 85, 51, 0)');

                ctx.fillStyle = radGrad;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.type === 'SUPER' ? 55 : 30, 0, Math.PI * 2);
                ctx.fill();
            } else if (p.charKey === 'KAGUYA') {
                ctx.shadowColor = p.color;
                ctx.shadowBlur = 25;
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.type === 'SUPER' ? 45 : 22, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = p.color;
                ctx.lineWidth = 6;
                ctx.stroke();
            } else if (p.charKey === 'KINTARO') {
                ctx.shadowColor = p.color;
                ctx.shadowBlur = 20;
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                const baseY = p.platform ? p.platform.y : 580;

                for (let k = -1; k <= 1; k++) {
                    const spikeH = (p.type === 'SUPER' ? 70 : 45) - Math.abs(k) * 12;
                    const offsetX = k * 20;
                    ctx.beginPath();
                    ctx.moveTo(p.x + offsetX - 12, baseY);
                    ctx.lineTo(p.x + offsetX, baseY - spikeH);
                    ctx.lineTo(p.x + offsetX + 12, baseY);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                }
            } else if (p.charKey === 'AKAONI') {
                ctx.shadowColor = p.color;
                ctx.shadowBlur = 30;
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.type === 'SUPER' ? 60 : 32, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#facc15';
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.type === 'SUPER' ? 35 : 18, 0, Math.PI * 2);
                ctx.fill();
            } else if (p.type === 'KASA_JIZO_SUPER_JIZO') {
                ctx.save();
                ctx.translate(p.x, p.y);
                const dirScale = p.vx >= 0 ? 1 : -1;
                ctx.scale(dirScale * 2.0, 2.0);
                ctx.shadowColor = '#fef08a';
                ctx.shadowBlur = 30;
                ctx.fillStyle = 'rgba(254, 240, 138, 0.3)';
                ctx.beginPath();
                ctx.arc(0, -40, 55, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#475569';
                ctx.fillRect(-18, -40, 36, 45);
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.moveTo(-14, -40); ctx.lineTo(14, -40);
                ctx.lineTo(16, -10); ctx.lineTo(-16, -10);
                ctx.closePath(); ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.5; ctx.stroke();
                ctx.fillStyle = '#94a3b8';
                ctx.beginPath(); ctx.arc(0, -55, 16, 0, Math.PI * 2); ctx.fill();

                ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(-5, -56, 3, 0.2, Math.PI - 0.2); ctx.stroke();
                ctx.beginPath(); ctx.arc(5, -56, 3, 0.2, Math.PI - 0.2); ctx.stroke();
                ctx.fillStyle = '#d97706';
                ctx.beginPath();
                ctx.moveTo(-28, -60); ctx.lineTo(0, -80); ctx.lineTo(28, -60);
                ctx.closePath(); ctx.fill();

                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(-20, -65); ctx.quadraticCurveTo(0, -84, 20, -65);
                ctx.quadraticCurveTo(0, -74, -20, -65);
                ctx.fill();
                ctx.fillStyle = '#94a3b8';
                ctx.beginPath(); ctx.arc(0, -28, 6, 0, Math.PI * 2); ctx.fill();

                ctx.restore();
            } else if (p.type === 'KASA_JIZO_ROCK') {
                ctx.save();
                ctx.translate(p.x, p.y);
                p.rotation = (p.rotation || 0) + (p.vx >= 0 ? 0.05 : -0.05);
                ctx.rotate(p.rotation);
                ctx.shadowColor = '#334155';
                ctx.shadowBlur = 18;
                ctx.fillStyle = '#64748b';
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.arc(0, 0, 38, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(-22, -10); ctx.lineTo(-6, 6); ctx.lineTo(16, -14);
                ctx.moveTo(-12, 16); ctx.lineTo(8, 22); ctx.lineTo(26, 6);
                ctx.stroke();
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.arc(-16, -18, 7, 0, Math.PI * 2);
                ctx.fill();

                ctx.restore();
            } else if (p.type === 'TENGU_WIND_GROUND') {
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.scale(p.vx >= 0 ? 1 : -1, 1);
                ctx.shadowColor = '#10b981';
                ctx.shadowBlur = 22;

                ctx.fillStyle = '#10b981';
                ctx.beginPath();
                ctx.arc(0, 0, 42, -Math.PI * 0.4, Math.PI * 0.4);
                ctx.arc(-18, 0, 42, Math.PI * 0.3, -Math.PI * 0.3, true);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = '#facc15';
                ctx.beginPath();
                ctx.arc(5, 0, 26, -Math.PI * 0.35, Math.PI * 0.35);
                ctx.arc(-10, 0, 26, Math.PI * 0.25, -Math.PI * 0.25, true);
                ctx.closePath();
                ctx.fill();

                ctx.restore();
            } else if (p.type === 'TENGU_WIND_AIR') {
                ctx.save();
                ctx.translate(p.x, p.y);
                const angle = Math.atan2(p.vy, p.vx);
                ctx.rotate(angle);
                ctx.shadowColor = '#10b981';
                ctx.shadowBlur = 18;

                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#10b981';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(30, 0);
                ctx.lineTo(-20, -16);
                ctx.lineTo(-8, 0);
                ctx.lineTo(-20, 16);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.restore();
            } else if (p.type === 'TENGU_SUPER_LEAF') {
                ctx.save();
                ctx.translate(p.x, p.y);
                const angle = Math.atan2(p.vy, p.vx);
                ctx.rotate(angle);
                // shadowBlurを外し、白い縁取りで発光感を維持しつつ高速化
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(24, 0);
                ctx.quadraticCurveTo(0, -14, -20, -5);
                ctx.lineTo(-10, 0);
                ctx.lineTo(-20, 5);
                ctx.quadraticCurveTo(0, 14, 24, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.restore();
            } else if (p.type === 'ICE_SHARD') {
                ctx.save();
                ctx.shadowColor = '#38bdf8';
                ctx.shadowBlur = 12;
                ctx.translate(p.x, p.y);
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(0, -9);
                ctx.lineTo(6, 0);
                ctx.lineTo(0, 9);
                ctx.lineTo(-6, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.restore();
                if (Math.random() > 0.3) {
                    this.particles.push({
                        x: p.x - p.vx * 0.2 + (Math.random() - 0.5) * 8,
                        y: p.y + (Math.random() - 0.5) * 8,
                        vx: (Math.random() - 0.5) * 2,
                        vy: (Math.random() - 0.5) * 2,
                        size: Math.random() * 3 + 1,
                        color: Math.random() > 0.5 ? '#ffffff' : '#7dd3fc',
                        life: 10,
                        maxLife: 10,
                        type: 'spark'
                    });
                }
            } else if (p.type === 'ICE_ICICLE') {
                ctx.save();
                ctx.shadowColor = '#38bdf8';
                ctx.shadowBlur = 22;
                ctx.translate(p.x, p.y);
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(0, -38);
                ctx.lineTo(18, -24);
                ctx.lineTo(12, 8);
                ctx.lineTo(0, 36);
                ctx.lineTo(-12, 8);
                ctx.lineTo(-18, -24);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.moveTo(0, -38);
                ctx.lineTo(18, -24);
                ctx.lineTo(12, 8);
                ctx.lineTo(0, 36);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#bae6fd';
                ctx.beginPath();
                ctx.moveTo(-6, -20);
                ctx.lineTo(6, -20);
                ctx.lineTo(0, 22);
                ctx.closePath();
                ctx.fill();

                ctx.restore();

                if (Math.random() > 0.2) {
                    this.particles.push({
                        x: p.x + (Math.random() - 0.5) * 36,
                        y: p.y + (Math.random() - 0.5) * 20,
                        vx: (Math.random() - 0.5) * 5,
                        vy: (Math.random() - 0.5) * 2,
                        size: Math.random() * 4 + 2,
                        color: Math.random() > 0.4 ? '#ffffff' : '#a5f3fc',
                        life: 10,
                        maxLife: 10,
                        type: 'spark'
                    });
                }
            } else if (p.type === 'ICE_SPIKE_WAVE') {
                ctx.save();
                ctx.shadowColor = '#38bdf8';
                ctx.shadowBlur = 25 * p.scale;
                ctx.translate(p.x, 580);
                ctx.scale(p.scale, p.scale);
                const progress = (p.maxLife - p.life) / p.maxLife;
                const animY = progress < 0.15 ? (progress / 0.15) : (p.life < 6 ? p.life / 6 : 1.0);
                ctx.scale(1, animY);
                ctx.fillStyle = '#e0f2fe';
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(-28, 0);
                ctx.lineTo(0, -115);
                ctx.lineTo(28, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#0284c7';
                ctx.beginPath();
                ctx.moveTo(0, -115);
                ctx.lineTo(28, 0);
                ctx.lineTo(0, 0);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(-12, -20);
                ctx.lineTo(0, -115);
                ctx.stroke();
                ctx.restore();
            } else if (p.charKey === 'OTOHIME') {
                ctx.save();
                ctx.translate(p.x, p.y);
                const dir = p.vx >= 0 ? 1 : -1;
                ctx.scale(dir, 1);
                ctx.shadowColor = p.color;
                ctx.shadowBlur = 15;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(-16, 0);
                ctx.lineTo(-28, -10);
                ctx.lineTo(-28, 10);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = p.secColor;
                ctx.beginPath();
                ctx.arc(0, -10, 8, Math.PI, 0);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(10, -3, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#000000';
                ctx.beginPath();
                ctx.arc(11, -3, 2, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            ctx.restore();
        }

        if (this.stage === 'OMUSUBI_YAMA') {
            for (let item of this.items) {
                ctx.save();
                ctx.font = '36px "Noto Sans JP", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                if (item.life < 120 && Math.floor(item.life / 10) % 2 === 0) {
                    ctx.globalAlpha = 0.4;
                }
                const floatY = item.y === 550 ? Math.sin(Date.now() * 0.005) * 4 : 0;
                ctx.fillText(item.icon, item.x, item.y + floatY);
                ctx.restore();
            }
        }

        if (this.p1) this.p1.draw(ctx);
        if (this.p2) this.p2.draw(ctx);

        for (let hs of this.hitSlashes) {
            ctx.save();
            ctx.translate(hs.x, hs.y);
            ctx.rotate(hs.angle);
            const alpha = hs.life / hs.maxLife;
            ctx.globalAlpha = alpha;
            ctx.shadowColor = hs.color;
            ctx.shadowBlur = 20;
            ctx.strokeStyle = hs.color;
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.moveTo(-hs.length / 2, 0);
            ctx.lineTo(hs.length / 2, 0);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(-hs.length / 2 + 10, 0);
            ctx.lineTo(hs.length / 2 - 10, 0);
            ctx.stroke();
            ctx.restore();
        }

        for (let pt of this.particles) {
            ctx.save();
            const alpha = pt.life / pt.maxLife;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = pt.color;
            ctx.shadowColor = pt.color;
            ctx.shadowBlur = 10;
            if (pt.type === 'spark') {
                ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
            } else if (pt.type === 'fire') {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
            }
            ctx.restore();
        }

        if (this.cutinState.active) {
            this.drawCutinOverlay(ctx);
        }
        if (this.danzaiCutin.active) {
            this.drawDanzaiOverlay(ctx);
        }

        if (this.stage === 'RYUGU_JO') {
            if (this.turtleWarning > 0 && Math.floor(this.turtleWarning / 10) % 2 === 0) {
                ctx.save();
                ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
                ctx.fillRect(0, 260, 1280, 80);
                ctx.font = '900 36px "Yuji Syuku", serif';
                ctx.fillStyle = '#fef08a';
                ctx.shadowColor = '#ef4444';
                ctx.shadowBlur = 20;
                ctx.textAlign = 'center';
                ctx.fillText('⚠️ 警 告 : 巨 大 主 接近中 ⚠️', 640, 312);
                ctx.restore();
            }
            if (this.turtleActive) {
                ctx.save();
                ctx.translate(this.turtleX, 520);
                const turtleScale = 0.7;
                ctx.scale(this.turtleDir * turtleScale, turtleScale);

                ctx.shadowColor = '#2dd4bf';
                ctx.shadowBlur = 25;
                ctx.fillStyle = '#065f46';
                ctx.beginPath();
                ctx.ellipse(0, 0, 90, 60, 0, Math.PI, 0);
                ctx.fill();
                ctx.strokeStyle = '#facc15';
                ctx.lineWidth = 4;
                ctx.stroke();
                ctx.fillStyle = '#0d9488';
                ctx.beginPath();
                ctx.arc(85, 10, 28, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.arc(98, 2, 6, 0, Math.PI * 2);
                ctx.fill();
                const flipperAngle = Math.sin(Date.now() * 0.02) * 0.4;
                ctx.fillStyle = '#0f766e';
                ctx.save();
                ctx.translate(40, 25);
                ctx.rotate(flipperAngle);
                ctx.fillRect(-15, 0, 50, 22);
                ctx.restore();
                ctx.save();
                ctx.translate(-50, 25);
                ctx.rotate(-flipperAngle);
                ctx.fillRect(-15, 0, 40, 18);
                ctx.restore();
                ctx.restore();
            }
        }
        ctx.restore();
    }

    drawCutinOverlay(ctx) {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
        ctx.fillRect(0, 0, 1280, 720);
        const bandY = 220;
        const bandH = 280;
        ctx.fillStyle = 'rgba(10, 10, 15, 0.95)';
        ctx.fillRect(0, bandY, 1280, bandH);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 6;
        ctx.shadowColor = '#eab308';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.moveTo(0, bandY);
        ctx.lineTo(1280, bandY);
        ctx.moveTo(0, bandY + bandH);
        ctx.lineTo(1280, bandY + bandH);
        ctx.stroke();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, bandY + 8);
        ctx.lineTo(1280, bandY + 8);
        ctx.moveTo(0, bandY + bandH - 8);
        ctx.lineTo(1280, bandY + bandH - 8);
        ctx.stroke();
        ctx.font = 'bold 32px "Yuji Syuku", serif';
        ctx.fillStyle = '#fef08a';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 15;
        ctx.textAlign = 'left';
        ctx.fillText(`【 ${this.cutinState.charName} 】`, 60, bandY + 60);
        ctx.save();
        const progress = (this.cutinState.maxTimer - this.cutinState.timer) / this.cutinState.maxTimer;
        const scale = Math.max(1.0, 1.4 - progress * 0.4);
        ctx.translate(640, bandY + 175);
        ctx.scale(scale, scale);
        ctx.font = '900 108px "Yuji Syuku", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 35;
        ctx.fillStyle = '#000000';
        ctx.fillText(this.cutinState.moveName, -4, 4);
        ctx.fillText(this.cutinState.moveName, 4, -4);
        const textGrad = ctx.createLinearGradient(0, -50, 0, 50);
        textGrad.addColorStop(0, '#ffffff');
        textGrad.addColorStop(0.3, '#fef08a');
        textGrad.addColorStop(0.7, '#f59e0b');
        textGrad.addColorStop(1, '#dc2626');
        ctx.fillStyle = textGrad;
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 20;
        ctx.fillText(this.cutinState.moveName, 0, 0);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.strokeText(this.cutinState.moveName, 0, 0);
        ctx.restore();
        ctx.restore();
    }

    drawDanzaiOverlay(ctx) {
        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 1280, 720);
        const progress = (this.danzaiCutin.maxTimer - this.danzaiCutin.timer) / this.danzaiCutin.maxTimer;
        const scale = Math.max(1.0, 1.9 - progress * 0.9);
        ctx.translate(640, 360);
        ctx.scale(scale, scale);
        ctx.font = '900 170px "Yuji Syuku", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 45;
        ctx.fillStyle = '#450a0a';
        ctx.fillText('断 罪', -8, 8);
        ctx.fillText('断 罪', 8, -8);
        const textGrad = ctx.createLinearGradient(0, -90, 0, 90);
        textGrad.addColorStop(0, '#ffffff');
        textGrad.addColorStop(0.2, '#fca5a5');
        textGrad.addColorStop(0.6, '#ef4444');
        textGrad.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = textGrad;
        ctx.fillText('断 罪', 0, 0);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.strokeText('断 罪', 0, 0);
        ctx.restore();
    }

    gameLoop() {
        this.update();
        this.draw();
        requestAnimationFrame(this.gameLoop);
    }
}