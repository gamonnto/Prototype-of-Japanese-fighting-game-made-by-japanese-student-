/* --- ファイター（プレイヤー＆CPU）クラス --- */
class Fighter {
    constructor(game, playerNum, x, charKey) {
        this.game = game;
        this.num = playerNum;
        this.x = x;
        this.y = 580;
        this.vx = 0;
        this.vy = 0;
        const data = CHARACTER_DATA[charKey];
        this.charKey = charKey;
        this.name = data.name;
        this.color = data.color;
        this.secColor = data.secColor;
        this.maxHp = data.hp;
        this.hp = data.hp;
        this.speed = data.speed;
        this.power = data.power;
        this.sp = 0;
        this.facingRight = playerNum === 1;
        this.state = 'IDLE'; 
        this.attackType = null; 
        this.animFrame = 0;
        this.isGrounded = true;
        this.maxAirJumps = (charKey === 'TENGU') ? 4 : 1;
        this.airJumpsLeft = this.maxAirJumps;
        this.prevUpKey = false;
        this.combo = 0;
        this.comboTimer = 0;
        this.aiDecisionTimer = 0;
        this.specialCooldown = 0;
        this.superCooldown = 0;
        this.counterCooldown = 0;
        this.poisonTimer = 0;
        this.dogTimer = 0;
        this.inputBuffer = [];
        this.invincibleTimer = 0;
        this.comboDamageCount = 0;
        this.lastHitTime = 0;
    }

    spawnWarpSmoke() {
        sound.playGuard();
        for (let i = 0; i < 15; i++) {
            this.game.particles.push({
                x: this.x + (Math.random() - 0.5) * 40,
                y: this.y - 40 + (Math.random() - 0.5) * 60,
                vx: (Math.random() - 0.5) * 6,
                vy: (Math.random() - 0.5) * 6,
                size: Math.random() * 10 + 5,
                color: Math.random() > 0.4 ? '#d97706' : '#fef08a',
                life: 14,
                maxLife: 14,
                type: 'dust'
            });
        }
    }

    recordInput(code) {
        const now = Date.now();
        this.inputBuffer = this.inputBuffer.filter(item => now - item.time < 800);
        this.inputBuffer.push({ key: code, time: now });
    }

    checkSpecialCommand() {
        const history = this.inputBuffer.map(item => item.key);
        const len = history.length;
        if (len < 3) return null;
        const is1P = (this.num === 1);
        const last1 = history[len - 1];
        const last2 = history[len - 2];
        const last3 = history[len - 3];
        const last4 = len >= 4 ? history[len - 4] : null;
        const isLight = is1P ? (last1 === 'KeyF' || last1 === 'KeyJ') : (last1 === 'KeyI' || last1 === 'KeyN' || last1 === 'Numpad1');
        const isHeavy = is1P ? (last1 === 'KeyG' || last1 === 'KeyK') : (last1 === 'KeyO' || last1 === 'KeyM' || last1 === 'Numpad2');
        const isSpecial = is1P ? (last1 === 'KeyH' || last1 === 'KeyL') : (last1 === 'KeyP' || last1 === 'Comma' || last1 === 'Numpad3');
        const DOWN = is1P ? 'KeyS' : 'ArrowDown';
        const LEFT = is1P ? 'KeyA' : 'ArrowLeft';
        const RIGHT = is1P ? 'KeyD' : 'ArrowRight';
        const FORWARD = this.facingRight ? RIGHT : LEFT;
        const BACK = this.facingRight ? LEFT : RIGHT;

        if (this.charKey === 'MOMOTARO' && len >= 5) {
            const last5 = history[len - 5];
            const isMomoLight = is1P ? (last1 === 'KeyJ') : (last1 === 'KeyN' || last1 === 'Numpad1');

            if (isMomoLight && last2 === FORWARD && last3 === DOWN && last4 === FORWARD && last5 === DOWN) {
                this.inputBuffer = [];
                return { type: 'MOMOTARO_COMMAND' };
            }
        }
        if (this.charKey === 'KAGUYA' && len >= 4) {
            const isKaguyaHeavy = is1P ? (last1 === 'KeyK') : (last1 === 'KeyM' || last1 === 'Numpad2');

            if (isKaguyaHeavy && last2 === FORWARD && last3 === DOWN && last4 === BACK) {
                this.inputBuffer = [];
                return { type: 'KAGUYA_COMMAND' };
            }
        }
        if (this.charKey === 'KINTARO') {
            if (isHeavy && last2 === DOWN && last3 === DOWN) {
                this.inputBuffer = [];
                return { type: 'SPECIAL' };
            }
        }
        if (this.charKey === 'AKAONI') {
            if (isHeavy && last2 === FORWARD && last3 === BACK) {
                this.inputBuffer = [];
                return { type: 'SPECIAL' };
            }
        }
        if (this.charKey === 'HANASAKA' && len >= 4) {
            const isHanaHeavy = is1P ? (last1 === 'KeyK') : (last1 === 'KeyM' || last1 === 'Numpad2');

            if (isHanaHeavy && last2 === FORWARD && last3 === DOWN && last4 === FORWARD) {
                this.inputBuffer = [];
                return { type: 'HANASAKA_COMMAND' };
            }
        }
        return null;
    }

    update(opponent) {
        this.animFrame++;

        if (this.specialCooldown > 0) this.specialCooldown--;
        if (this.superCooldown > 0) this.superCooldown--;
        if (this.counterCooldown > 0) this.counterCooldown--;
        if (this.dogTimer > 0) this.dogTimer--;
        if (this.invincibleTimer > 0) this.invincibleTimer--;

        if (this.charKey === 'HANASAKA' && this.dogTimer > 0) {
            if (Math.abs(this.x - opponent.x) < 80 && Math.abs(this.y - opponent.y) < 80) {
                if (this.animFrame % 8 === 0) {
                    opponent.takeDamage(200 * this.power, this, 8, 8);
                    this.game.spawnHitImpact(opponent.x, opponent.y - 60, '#f472b6', true);
                }
            }
        } 

        if (this.poisonTimer > 0) {
            this.poisonTimer--;
            if (this.animFrame % 15 === 0) {
                this.hp = Math.max(1, this.hp - 8);
                this.game.particles.push({
                    x: this.x + (Math.random() - 0.5) * 30,
                    y: this.y - 40 - Math.random() * 40,
                    vx: 0, vy: -2, size: 4,
                    color: '#8b5cf6', life: 12, maxLife: 12, type: 'spark'
                });
            }
        }

        const debuffSpeed = (this.poisonTimer > 0) ? 0.7 : 1.0;
        const currentSpeed = (this.dogTimer > 0) ? 12 : (this.speed * debuffSpeed);

        if (this.comboTimer > 0) {
            this.comboTimer--;
            if (this.comboTimer === 0) this.combo = 0;
        }

        const gravity = (this.game.stage === 'RYUGU_JO') ? 0.6 : 0.8;
        this.vy += gravity;
        this.x += this.vx;
        this.y += this.vy;

        if (this.charKey === 'KAGUYA' && !this.isGrounded && this.state !== 'HIT' && this.state !== 'DOWN') {
            const upPressed = this.num === 1 ? (this.game.keys['KeyW'] || this.game.touchState['W']) : this.game.keys['ArrowUp'];
            if (upPressed && this.vy > -2) {
                this.vy = 0;
                this.game.particles.push({
                    x: this.x + (Math.random() - 0.5) * 20,
                    y: this.y,
                    vx: 0, vy: 2,
                    size: Math.random() * 4 + 2,
                    color: '#38bdf8',
                    life: 10, maxLife: 10, type: 'spark'
                });
            }
        }

        const isDownPressed = this.num === 1 
            ? (this.game.keys['KeyS'] || this.game.touchState['S']) 
            : this.game.keys['ArrowDown'];

        let landedOnPlatform = false;
        if (this.vy >= 0 && !isDownPressed) {
            const prevY = this.y - this.vy;
            for (let plat of this.game.platforms) {
                if (this.x >= plat.x - 25 && this.x <= plat.x + plat.w + 25) {
                    if (prevY <= plat.y && this.y >= plat.y - 4) {
                        this.y = plat.y;
                        this.vy = 0;
                        this.isGrounded = true;
                        this.airJumpsLeft = this.maxAirJumps;
                        landedOnPlatform = true;
                        if (Math.random() > 0.4) {
                            this.game.particles.push({
                                x: this.x + (Math.random() - 0.5) * 30,
                                y: plat.y,
                                vx: (Math.random() - 0.5) * 4,
                                vy: -Math.random() * 3 - 1,
                                size: Math.random() * 4 + 2,
                                color: Math.random() > 0.3 ? '#fef08a' : '#38bdf8',
                                life: 10,
                                maxLife: 10,
                                type: 'spark'
                            });
                        }
                        break;
                    }
                }
            }
        }

        if (this.y >= 580) {
            this.y = 580;
            this.vy = 0;
            this.isGrounded = true;
            this.airJumpsLeft = this.maxAirJumps;
            if (this.state === 'JUMP') this.state = 'IDLE';
        } else if (landedOnPlatform) {
            if (this.state === 'JUMP') this.state = 'IDLE';
        } else {
            this.isGrounded = false;
        }

        if (this.game.stage === 'TANUKI_YASHIKI') {
            if (this.x < 35) {
                this.x = 1245;
                this.spawnWarpSmoke();
            } else if (this.x > 1245) {
                this.x = 35;
                this.spawnWarpSmoke();
            }
        } else {
            this.x = Math.max(50, Math.min(1230, this.x));
        }

        if (this.hp <= 0 || this.game.gameState !== 'FIGHT') {
            if (this.hp <= 0 && this.state !== 'DOWN') {
                this.state = 'DOWN';
                this.animFrame = 0;
            }
            if (this.state === 'DOWN') {
                this.vx = 0;
            }
            return; 
        }

        if (this.state !== 'HIT' && this.state !== 'DOWN' && this.state !== 'ATTACK') {
            this.handleInput(opponent);
        } else if (this.state === 'ATTACK') {
            this.handleAttackProgress(opponent);
        } else if (this.state === 'HIT') {
            const maxStun = this.hitStunDuration || 15;
            if (this.animFrame > maxStun) this.state = 'IDLE';
        }
    }

    handleInput(opponent) {
        const isP1 = this.num === 1;
        const keys = this.game.keys;
        const touch = this.game.touchState;
        let left = isP1 ? (keys['KeyA'] || touch['A']) : (this.game.mode === '2P' ? keys['ArrowLeft'] : false);
        let right = isP1 ? (keys['KeyD'] || touch['D']) : (this.game.mode === '2P' ? keys['ArrowRight'] : false);
        let up = isP1 ? (keys['KeyW'] || touch['W']) : (this.game.mode === '2P' ? keys['ArrowUp'] : false);
        let down = isP1 ? (keys['KeyS'] || touch['S']) : (this.game.mode === '2P' ? keys['ArrowDown'] : false);
        let btnLight = isP1 ? (keys['KeyF'] || keys['KeyJ'] || touch['J']) : (this.game.mode === '2P' ? (keys['KeyI'] || keys['KeyN'] || keys['Numpad1']) : false);
        let btnHeavy = isP1 ? (keys['KeyG'] || keys['KeyK'] || touch['K']) : (this.game.mode === '2P' ? (keys['KeyO'] || keys['KeyM'] || keys['Numpad2']) : false);
        let btnSpecial = isP1 ? (keys['KeyH'] || keys['KeyL'] || touch['L']) : (this.game.mode === '2P' ? (keys['KeyP'] || keys['Comma'] || keys['Numpad3']) : false);
        let btnSuper = isP1 ? (keys['KeyT'] || keys['KeyU'] || touch['U']) : (this.game.mode === '2P' ? (keys['BracketLeft'] || keys['Period'] || keys['Numpad0']) : false);

        if (this.num === 2 && (this.game.mode === 'CPU' || this.game.mode === 'STORY')) {
            const ai = this.getAIInputs(opponent);
            left = ai.left; right = ai.right; up = ai.up; down = ai.down;
            btnLight = ai.btnLight; btnHeavy = ai.btnHeavy; btnSpecial = ai.btnSpecial; btnSuper = ai.btnSuper;
        }

        const cmd = this.checkSpecialCommand();
        if (cmd) {
            this.startAttack(cmd.type, opponent);
            return;
        }
        if (btnSuper && this.sp >= 100 && this.superCooldown <= 0) {
            this.startAttack('SUPER', opponent);
            this.sp = 0;
            return;
        }
        if (btnSpecial && this.specialCooldown <= 0) {
            this.startAttack('SPECIAL', opponent);
            return;
        }
        if (btnHeavy) {
            if (this.charKey === 'ENMA' && this.counterCooldown > 0) {
                return;
            }
            this.startAttack('HEAVY', opponent);
            return;
        }
        if (btnLight) {
            this.startAttack('LIGHT', opponent);
            return;
        }

        const debuffSpeed = (this.poisonTimer > 0) ? 0.7 : 1.0;
        const currentSpeed = (this.dogTimer > 0) ? 12 : (this.speed * debuffSpeed);

        if (down) {
            this.state = 'CROUCH';
            this.vx = 0;
        } else if (left) {
            this.vx = -currentSpeed;
            if (this.isGrounded) this.state = 'WALK';
        } else if (right) {
            this.vx = currentSpeed;
            if (this.isGrounded) this.state = 'WALK';
        } else {
            this.vx = 0;
            if (this.isGrounded) this.state = 'IDLE';
        }

        const isUpJustPressed = up && !this.prevUpKey;
        this.prevUpKey = up;

        if (isUpJustPressed) {
            if (this.isGrounded) {
                this.vy = -16;
                this.state = 'JUMP';
                this.isGrounded = false;
            } else if (this.airJumpsLeft > 0) {
                this.vy = (this.charKey === 'TENGU') ? -14 : -13;
                this.airJumpsLeft--;
                sound.playFireball();
                const effectColor = (this.charKey === 'TENGU') 
                    ? (Math.random() > 0.4 ? '#10b981' : '#facc15') 
                    : this.color;

                for (let i = 0; i < 12; i++) {
                    this.game.particles.push({
                        x: this.x + (Math.random() - 0.5) * 32,
                        y: this.y + 10,
                        vx: (Math.random() - 0.5) * 8,
                        vy: Math.random() * 4 + 2,
                        size: Math.random() * 5 + 2,
                        color: effectColor,
                        life: 12,
                        maxLife: 12,
                        type: 'spark'
                    });
                }
            }
        }
    }

    getAIInputs(opponent) {
        this.aiDecisionTimer++;
        let inputs = { left: false, right: false, up: false, down: false, btnLight: false, btnHeavy: false, btnSpecial: false, btnSuper: false };

        const dist = Math.abs(this.x - opponent.x);
        const isTargetOnRight = this.x < opponent.x;
        const forward = isTargetOnRight ? 'right' : 'left';
        const back = isTargetOnRight ? 'left' : 'right';

        if (this.game.difficulty === 'HARD') {
            if (this.game.stage === 'RYUGU_JO' && this.game.turtleActive) {
                if (Math.abs(this.game.turtleX - this.x) < 220 && this.isGrounded) {
                    inputs.up = true;
                    inputs[forward] = true;
                    return inputs;
                }
            }
            if (this.game.stage === 'OMUSUBI_YAMA') {
                for (let item of this.game.items) {
                    if (item.type !== 'BOMB' && Math.abs(item.x - this.x) < 250) {
                        inputs[item.x > this.x ? 'right' : 'left'] = true;
                    }
                }
            }
            for (let p of this.game.projectiles) {
                if (p.owner !== this.num) {
                    const pDist = Math.abs(p.x - this.x);
                    if (pDist < 300) {
                        if (this.isGrounded && Math.random() < 0.7) {
                            inputs.up = true;
                            inputs[forward] = true;
                        } else {
                            inputs[back] = true;
                            inputs.down = true;
                        }
                        return inputs;
                    }
                }
            }
            const p1Keys = this.game.keys;
            const isPlayerAttacking = opponent.state === 'ATTACK' || 
                (this.num === 2 && (p1Keys['KeyJ'] || p1Keys['KeyK'] || p1Keys['KeyL'] || p1Keys['KeyU']));
            if (isPlayerAttacking) {
                if (this.charKey === 'ENMA' && this.counterCooldown <= 0 && dist < 150) {
                    inputs.btnHeavy = true;
                    return inputs;
                }
                inputs[back] = true;
                if (opponent.state === 'CROUCH' || Math.random() < 0.5) inputs.down = true;
                return inputs;
            }
            if (this.sp >= 100 && this.superCooldown <= 0) {
                const superRange = (this.charKey === 'KAGUYA' || this.charKey === 'MOMOTARO' || this.charKey === 'OTOHIME') ? 600 : 220;
                if (dist < superRange) {
                    inputs.btnSuper = true;
                    return inputs;
                }
            }
            if (dist < 95) {
                if (this.specialCooldown <= 0) inputs.btnSpecial = true;
                else if (Math.random() < 0.6) inputs.btnHeavy = true;
                else inputs.btnLight = true;
            } else if (dist < 320) {
                inputs[forward] = true;
                if (this.specialCooldown <= 0 && Math.random() < 0.6) {
                    inputs.btnSpecial = true;
                }
            } else {
                inputs[forward] = true;
            }

            return inputs;
        }

        const delay = this.game.difficulty === 'NORMAL' ? 6 : 18;
        if (this.aiDecisionTimer % delay !== 0) return inputs;

        if (dist > 120) inputs[forward] = true;
        else inputs.btnLight = true;

        return inputs;
    }

    startAttack(type, opponent) {
        this.state = 'ATTACK';
        this.attackType = type;
        this.animFrame = 0;
        this.vx = 0;
        if (this.charKey === 'ENMA' && type === 'HEAVY') {
            this.counterCooldown = 120;
        }
        if (type === 'SPECIAL') {
            this.specialCooldown = 80;
        }
        if (type === 'SUPER') {
            this.superCooldown = 150;
            this.game.triggerCutin(this, CHARACTER_DATA[this.charKey].superName);
        }
    }

    executeSuperAfterCutin(opponent) {
        sound.playSuper();
        this.game.screenShake = 22;
        const dir = this.facingRight ? 1 : -1;
        const launchX = this.x + dir * 55;
        const launchY = this.y - 60;
        this.game.spawnMuzzleFlash(launchX, launchY, this.color, '#ffffff', true);

        if (this.charKey === 'MOMOTARO') {
            this.game.projectiles.push({
                x: launchX, y: launchY, vx: dir * 14, vy: 0,
                damage: 160 * this.power, owner: this.num, charKey: 'MOMOTARO', type: 'SUPER',
                color: '#ff5533', secColor: '#facc15', life: 100, trail: []
            });
        } else if (this.charKey === 'KAGUYA') {
            this.game.projectiles.push({
                x: launchX, y: launchY, vx: dir * 18, vy: 0,
                damage: 150 * this.power, owner: this.num, charKey: 'KAGUYA', type: 'SUPER',
                color: '#ec4899', secColor: '#38bdf8', life: 80, trail: []
            });
        } else if (this.charKey === 'KINTARO') {
            this.game.projectiles.push({
                x: launchX, y: 550, vx: dir * 11, vy: 0,
                damage: 190 * this.power, owner: this.num, charKey: 'KINTARO', type: 'SUPER',
                color: '#f59e0b', secColor: '#10b981', life: 90, trail: []
            });
        } else if (this.charKey === 'AKAONI') {
            this.game.projectiles.push({
                x: launchX, y: launchY, vx: dir * 13, vy: 0,
                damage: 175 * this.power, owner: this.num, charKey: 'AKAONI', type: 'SUPER',
                color: '#ef4444', secColor: '#facc15', life: 100, trail: []
            });
        } else if (this.charKey === 'HANASAKA') {
            this.dogTimer = 120;
        } else if (this.charKey === 'OTOHIME') {
            this.game.projectiles.push({
                x: launchX + dir * 60,
                y: 580,
                dir: dir,
                vx: dir * 2.2,
                vy: 0,
                damage: 200 * this.power,
                owner: this.num,
                charKey: 'OTOHIME',
                type: 'OTOHIME_TORNADO',
                color: '#14b8a6',
                secColor: '#5eead4',
                life: 90,
                maxLife: 90,
                hitCooldown: 0,
                trail: []
            });
        } else if (this.charKey === 'YUKIONNA') {
            const count = 5;
            for (let i = 0; i < count; i++) {
                setTimeout(() => {
                    if (!this.game || this.game.gameState !== 'FIGHT') return;

                    const scale = 0.85 + i * 0.45;
                    const spikeX = launchX + dir * (70 + i * 75);
                    const finalX = Math.max(50, Math.min(1230, spikeX));

                    sound.playFireball();
                    this.game.screenShake = 8 + i * 4;
                    this.game.projectiles.push({
                        x: finalX,
                        y: 580,
                        dir: dir,
                        scale: scale,
                        damage: (70 + i * 25) * this.power,
                        owner: this.num,
                        charKey: 'YUKIONNA',
                        type: 'ICE_SPIKE_WAVE',
                        life: 22,
                        maxLife: 22,
                        hasHit: false,
                        trail: []
                    });
                    for (let p = 0; p < 12 * scale; p++) {
                        this.game.particles.push({
                            x: finalX + (Math.random() - 0.5) * (40 * scale),
                            y: 580 - Math.random() * (30 * scale),
                            vx: (Math.random() - 0.5) * (8 * scale),
                            vy: -Math.random() * 12 - 3,
                            size: Math.random() * 6 + 2,
                            color: Math.random() > 0.3 ? '#38bdf8' : '#ffffff',
                            life: 18,
                            maxLife: 18,
                            type: 'spark'
                        });
                    }

                }, i * 110);
            }
        } else if (this.charKey === 'TENGU') {
            this.y = 120;
            this.vy = 0;
            this.vx = 0;
            this.isGrounded = false;

            // 弾数を40→16に最適化し、1発あたりの威力を2.5倍(80→200)にして見た目と総火力を維持
            const totalShots = 20;
            for (let i = 0; i < totalShots; i++) {
                setTimeout(() => {
                    if (!this.game || this.game.gameState !== 'FIGHT') return;
                    this.y = 120;
                    this.vy = 0;
                    this.vx = 0;

                    if (i % 2 === 0) sound.playFireball();
                    this.game.screenShake = 6;

                    const spawnX = this.x + (Math.random() - 0.5) * 80;
                    const spawnY = this.y + 20;
                    const spreadProgress = (i / totalShots);
                    const baseAngle = Math.PI * 0.15 + spreadProgress * Math.PI * 0.7;
                    const angle = baseAngle + (Math.random() - 0.5) * 0.35;

                    const speed = 14 + Math.random() * 6;
                    const vx = Math.cos(angle) * speed;
                    const vy = Math.sin(angle) * speed;
                    this.game.projectiles.push({
                        x: Math.max(40, Math.min(1240, spawnX)),
                        y: spawnY,
                        vx: vx,
                        vy: Math.max(6, vy),
                        damage: 400 * this.power,
                        owner: this.num,
                        charKey: 'TENGU',
                        type: 'TENGU_SUPER_LEAF',
                        color: Math.random() > 0.4 ? '#10b981' : '#facc15',
                        secColor: '#ffffff',
                        life: 75,
                        trail: []
                    });
                    for (let p = 0; p < 2; p++) {
                        this.game.particles.push({
                            x: spawnX,
                            y: spawnY,
                            vx: (Math.random() - 0.5) * 14,
                            vy: (Math.random() - 0.5) * 14,
                            size: Math.random() * 6 + 2,
                            color: Math.random() > 0.3 ? '#10b981' : '#fef08a',
                            life: 12,
                            maxLife: 12,
                            type: 'spark'
                        });
                    }

                }, i * 75);
            }
        } else if (this.charKey === 'KASA_JIZO') {
            const totalJizo = 6;
            for (let j = 0; j < totalJizo; j++) {
                setTimeout(() => {
                    if (!this.game || this.game.gameState !== 'FIGHT') return;

                    sound.playFireball();
                    this.game.screenShake = 15;
                    const startX = dir === 1 ? -150 : 1430;
                    this.game.projectiles.push({
                        x: startX,
                        y: 530,
                        vx: dir * 19,
                        vy: 0,
                        damage: 80 * this.power,
                        owner: this.num,
                        charKey: 'KASA_JIZO',
                        type: 'KASA_JIZO_SUPER_JIZO',
                        color: '#94a3b8',
                        secColor: '#fef08a',
                        life: 90,
                        hasHit: false,
                        trail: []
                    });

                }, j * 120);
            }
        } else if (this.charKey === 'ENMA') {
            const hitX = this.x + dir * 140;
            if (Math.abs(hitX - opponent.x) < 180 && Math.abs(this.y - opponent.y) < 120) {
                this.game.triggerDanzai(this, opponent);
            }
        }
        
        this.state = 'IDLE';
        this.attackType = null;
    }

    handleAttackProgress(opponent) {
        const type = this.attackType;
        if (type === 'SUPER') return;

        const currentPlat = (this.y < 580) 
            ? this.game.platforms.find(plat => this.x >= plat.x - 30 && this.x <= plat.x + plat.w + 30 && Math.abs(this.y - plat.y) < 15)
            : null;

        const hitFrame = { LIGHT: 4, HEAVY: 8, SPECIAL: 10, MOMOTARO_COMMAND: 5, KAGUYA_COMMAND: 6 }[type] ?? 4;
        const totalFrames = (this.charKey === 'ENMA' && type === 'HEAVY') 
            ? 35 
            : ({ LIGHT: 18, HEAVY: 22, SPECIAL: 30, MOMOTARO_COMMAND: 35, KAGUYA_COMMAND: 40 }[type] ?? 14);

        const dir = this.facingRight ? 1 : -1;
        const launchX = this.x + dir * 55;
        const launchY = this.y - 60;

        if (type === 'SPECIAL' && this.charKey === 'HANASAKA') {
            const hitX = this.x + dir * 100;

            if (this.animFrame >= 4 && this.animFrame <= 14) {
                for (let p = 0; p < 100; p++) {
                    const vx = dir * (Math.random() * 12 + 10);
                    const vy = (Math.random() - 0.5) * 10 - 1;
                    this.game.particles.push({
                        x: hitX + (Math.random() - 0.5) * 20,
                        y: this.y - 60 + (Math.random() - 0.5) * 30,
                        vx: vx,
                        vy: vy,
                        size: Math.random() * 7 + 3,
                        color: Math.random() > 0.2 ? (Math.random() > 0.5 ? '#f472b6' : '#fb7185') : '#ffffff',
                        life: Math.floor(Math.random() * 5) + 8,
                        maxLife: 35,
                        type: 'spark'
                    });
                }
            }

            if (this.animFrame === 12) {
                if (Math.abs(hitX - opponent.x) < 180 && Math.abs(this.y - opponent.y) < 100) {
                    opponent.takeDamage(80 * this.power, this, 6, 8);
                }
            }
        }

        if (type === 'HEAVY' && this.charKey === 'OTOHIME') {
            const hitX = this.x + dir * 90;

            if (this.animFrame >= 4 && this.animFrame <= 14) {
                for (let p = 0; p < 8; p++) {
                    const vx = dir * (Math.random() * 10 + 6);
                    const vy = (Math.random() - 0.5) * 6 - 1;
                    this.game.particles.push({
                        x: hitX + (Math.random() - 0.5) * 20,
                        y: this.y - 50 + (Math.random() - 0.5) * 30,
                        vx: vx,
                        vy: vy,
                        size: Math.random() * 14 + 8,
                        color: Math.random() > 0.3 ? (Math.random() > 0.5 ? '#14b8a6' : '#5eead4') : '#e2e8f0',
                        life: Math.floor(Math.random() * 8) + 12,
                        maxLife: 25,
                        type: 'fire'
                    });
                }
            }

            if (this.animFrame === 10) {
                if (Math.abs(hitX - opponent.x) < 160 && Math.abs(this.y - opponent.y) < 100) {
                    opponent.takeDamage(90 * this.power, this, 8, 14);
                    this.game.spawnHitImpact(opponent.x, opponent.y - 60, '#14b8a6', true);
                }
            }
        }

        if (type === 'HEAVY' && this.charKey === 'YUKIONNA') {
            const hitX = this.x + dir * 95;
            if (this.animFrame >= 4 && this.animFrame <= 14) {
                for (let p = 0; p < 10; p++) {
                    const vx = dir * (Math.random() * 12 + 7);
                    const vy = (Math.random() - 0.5) * 7 - 1;
                    this.game.particles.push({
                        x: hitX + (Math.random() - 0.5) * 25,
                        y: this.y - 55 + (Math.random() - 0.5) * 35,
                        vx: vx,
                        vy: vy,
                        size: Math.random() * 12 + 6,
                        color: Math.random() > 0.3 ? (Math.random() > 0.5 ? '#38bdf8' : '#7dd3fc') : '#ffffff',
                        life: Math.floor(Math.random() * 8) + 10,
                        maxLife: 24,
                        type: 'fire'
                    });
                }
            }

            if (this.animFrame === 10) {
                if (Math.abs(hitX - opponent.x) < 165 && Math.abs(this.y - opponent.y) < 110) {
                    opponent.takeDamage(95 * this.power, this, 10, 16);
                    this.game.spawnHitImpact(opponent.x, opponent.y - 60, '#38bdf8', true);
                }
            }
        }

        if (this.animFrame === hitFrame) {
            if (type === 'HANASAKA_COMMAND') {
                sound.playSuper();
                this.game.screenShake = 16;

                const treeX = this.x + dir * 110;
                this.game.projectiles.push({
                    x: treeX,
                    y: 580,
                    dir: dir,
                    damage: 190 * this.power,
                    owner: this.num,
                    charKey: 'HANASAKA',
                    type: 'SAKURA_TREE',
                    life: 30,
                    maxLife: 30,
                    hasHit: false,
                    trail: []
                });
            }

            if (type === 'MOMOTARO_COMMAND') {
                sound.playSuper();
                this.game.screenShake = 18;
                this.vx = dir * 20;
                this.game.spawnMuzzleFlash(launchX, launchY, '#ff5533', '#facc15', true);

                const hitX = this.x + dir * 120;
                if (Math.abs(hitX - opponent.x) < 130 && Math.abs(this.y - opponent.y) < 90) {
                    opponent.takeDamage(220 * this.power, this, 16, 25);
                    this.game.spawnHitImpact(opponent.x, opponent.y - 60, '#facc15', true);
                }
            }

            if (type === 'KAGUYA_COMMAND') {
                sound.playSuper();
                this.game.screenShake = 22;

                const laserLaunchX = this.x + dir * 60;
                const laserLaunchY = this.y - 65;
                this.vx = -dir * 5;
                this.game.spawnMuzzleFlash(laserLaunchX, laserLaunchY, '#ec4899', '#38bdf8', true);
                this.game.projectiles.push({
                    x: laserLaunchX,
                    y: laserLaunchY,
                    dir: dir,
                    damage: 200 * this.power,
                    owner: this.num,
                    charKey: 'KAGUYA',
                    type: 'LASER',
                    color: '#ec4899',
                    secColor: '#38bdf8',
                    height: 75,
                    life: 32,
                    hitCooldown: 0,
                    trail: []
                });
            }

            if (type === 'SPECIAL' && this.charKey !== 'HANASAKA') {
                sound.playFireball();
                this.game.spawnMuzzleFlash(launchX, launchY, this.color, this.secColor, false);

                if (this.charKey === 'MOMOTARO') {
                    this.game.projectiles.push({
                        x: launchX, y: launchY, vx: dir * 9, vy: 0,
                        damage: 55 * this.power, owner: this.num, charKey: 'MOMOTARO', type: 'SPECIAL',
                        color: '#ff5533', secColor: '#facc15', life: 100, trail: []
                    });
                } else if (this.charKey === 'KAGUYA') {
                    this.game.projectiles.push({
                        x: launchX, y: launchY, vx: dir * 13, vy: 0,
                        damage: 45 * this.power, owner: this.num, charKey: 'KAGUYA', type: 'SPECIAL',
                        color: '#ec4899', secColor: '#38bdf8', life: 70, trail: []
                    });
                } else if (this.charKey === 'KINTARO') {
                    this.game.screenShake = 12;
                    const baseY = currentPlat ? currentPlat.y - 20 : 560;
                    this.game.projectiles.push({
                        x: launchX, y: baseY, vx: dir * 8, vy: 0,
                        damage: 70 * this.power, owner: this.num, charKey: 'KINTARO', type: 'SPECIAL',
                        color: '#f59e0b', secColor: '#10b981', life: 80, 
                        platform: currentPlat,
                        trail: []
                    });
                } else if (this.charKey === 'AKAONI') {
                    this.vx = dir * 18;
                    const hitX = this.x + dir * 110;
                    if (Math.abs(hitX - opponent.x) < 110 && Math.abs(this.y - opponent.y) < 90) {
                        opponent.takeDamage(75 * this.power, this);
                    }
                } else if (this.charKey === 'YUKIONNA') {
                    sound.playFireball();
                    this.game.screenShake = 10;
                    const dropX = this.x + dir * 100 + (Math.random() - 0.5) * 20;
                    this.game.projectiles.push({
                        x: Math.max(50, Math.min(1230, dropX)),
                        y: -50,
                        vx: 0,
                        vy: 17,
                        damage: 75 * this.power,
                        owner: this.num,
                        charKey: 'YUKIONNA',
                        type: 'ICE_ICICLE',
                        color: '#38bdf8',
                        secColor: '#ffffff',
                        life: 80,
                        trail: []
                    });
                } else if (this.charKey === 'TENGU') {
                    sound.playFireball();
                    this.game.screenShake = 10;
                    if (this.isGrounded) {
                        this.game.projectiles.push({
                            x: launchX,
                            y: launchY + 10,
                            vx: dir * 12,
                            vy: 0,
                            damage: 65 * this.power,
                            owner: this.num,
                            charKey: 'TENGU',
                            type: 'TENGU_WIND_GROUND',
                            color: '#10b981',
                            secColor: '#facc15',
                            life: 70,
                            trail: []
                        });
                    } else {
                        this.game.projectiles.push({
                            x: launchX,
                            y: launchY + 15,
                            vx: dir * 13, 
                            vy: 8.5,
                            damage: 75 * this.power,
                            owner: this.num,
                            charKey: 'TENGU',
                            type: 'TENGU_WIND_AIR',
                            color: '#10b981',
                            secColor: '#ffffff',
                            life: 65,
                            trail: []
                        });
                    }
                } else if (this.charKey === 'KASA_JIZO') {
                    sound.playFireball();
                    this.game.screenShake = 12;
                    const baseY = currentPlat ? currentPlat.y - 40 : 540;
                    this.game.projectiles.push({
                        x: launchX + dir * 20,
                        y: baseY,
                        vx: dir * 3.5,
                        vy: 0,
                        rotation: 0,
                        damage: 150 * this.power,
                        owner: this.num,
                        charKey: 'KASA_JIZO',
                        type: 'KASA_JIZO_ROCK',
                        color: '#64748b',
                        secColor: '#94a3b8',
                        life: 180,
                        platform: currentPlat,
                        trail: []
                    });
                } else if (this.charKey === 'OTOHIME') {
                    sound.playFireball();
                    this.game.spawnMuzzleFlash(launchX, launchY, '#14b8a6', '#f43f5e', false);
                    this.game.projectiles.push({
                        x: launchX, y: launchY, baseY: launchY, vx: dir * 8.5, vy: 0,
                        damage: 32 * this.power, owner: this.num, charKey: 'OTOHIME', type: 'FISH',
                        color: '#f43f5e', secColor: '#fef08a', life: 85, wavePhase: 0, trail: []
                    });
                    this.game.projectiles.push({
                        x: launchX, y: launchY, baseY: launchY, vx: dir * 8.5, vy: 0,
                        damage: 32 * this.power, owner: this.num, charKey: 'OTOHIME', type: 'FISH',
                        color: '#14b8a6', secColor: '#ffffff', life: 85, wavePhase: Math.PI, trail: []
                    });
                } else if (this.charKey === 'ENMA') {
                    sound.playFireball();
                    this.game.screenShake = 14;
                    const pillarX = this.x + dir * 160;
                    for (let p = 0; p < 50; p++) {
                        this.game.particles.push({
                            x: pillarX + (Math.random() - 0.5) * 50,
                            y: 580 - Math.random() * 200,
                            vx: (Math.random() - 0.5) * 3,
                            vy: -Math.random() * 12 - 4,
                            size: Math.random() * 14 + 6,
                            color: Math.random() > 0.4 ? '#8b5cf6' : '#ef4444',
                            life: Math.floor(Math.random() * 10) + 15,
                            maxLife: 25,
                            type: 'fire'
                        });
                    }
                    if (Math.abs(pillarX - opponent.x) < 75 && opponent.y > 350) {
                        opponent.takeDamage(80 * this.power, this, 12, 18);
                        opponent.vy = -14;
                        this.game.spawnHitImpact(opponent.x, opponent.y - 60, '#ef4444', true);
                    }
                }
            }

            if (type === 'LIGHT' && this.charKey === 'YUKIONNA') {
                sound.playFireball();
                this.game.spawnMuzzleFlash(launchX, launchY, '#38bdf8', '#ffffff', false);
                
                this.game.projectiles.push({
                    x: launchX,
                    y: launchY + (Math.random() - 0.5) * 10,
                    vx: dir * 13,
                    vy: (Math.random() - 0.5) * 1.2,
                    damage: 35 * this.power,
                    owner: this.num,
                    charKey: 'YUKIONNA',
                    type: 'ICE_SHARD',
                    color: '#38bdf8',
                    secColor: '#ffffff',
                    life: 60,
                    trail: []
                });
                return;
            }

            if (type === 'LIGHT' || type === 'HEAVY') {
                if (!((this.charKey === 'ENMA' || this.charKey === 'OTOHIME' || this.charKey === 'YUKIONNA') && type === 'HEAVY')) {
                    const reach = type === 'LIGHT' ? 85 : 115;
                    const damage = type === 'LIGHT' ? 45 : 90;
                    const hitX = this.x + dir * reach;
                    if (Math.abs(hitX - opponent.x) < 65 && Math.abs(this.y - opponent.y) < 70) {
                        opponent.takeDamage(damage * this.power, this);
                        if (this.charKey === 'ENMA' && type === 'LIGHT') {
                            opponent.poisonTimer = 180;
                        }
                    }
                }
            }
        }

        if (this.animFrame >= totalFrames) {
            this.state = 'IDLE';
            this.attackType = null;
        }
    }

    takeDamage(amount, attacker, pushForce = null, hitStun = null, moveType = null) {
        // ★壁ハメ脱出後の無敵時間中はダメージ無効
        if (this.invincibleTimer > 0) return;

        const isP1 = this.num === 1;
        if (this.charKey === 'ENMA' && this.state === 'ATTACK' && this.attackType === 'HEAVY' && this.animFrame >= 3 && this.animFrame <= 18) {
            sound.playGuard();
            this.game.screenShake = 16;
            this.game.spawnMuzzleFlash(this.x, this.y - 60, '#8b5cf6', '#ef4444', false);
            attacker.takeDamage(130 * this.power, this, 20, 25);
            this.state = 'IDLE';
            this.attackType = null;
            return;
        }

        const isGuarding = (this.state === 'CROUCH') || 
            (this.facingRight && (this.game.keys['KeyA'] || (isP1 && this.game.touchState['A']) || (!isP1 && this.game.keys['ArrowLeft']))) ||
            (!this.facingRight && (this.game.keys['KeyD'] || (isP1 && this.game.touchState['D']) || (!isP1 && this.game.keys['ArrowRight'])));

        const comboScale = Math.max(0.2, 1.0 - (attacker.combo * 0.2));
        const scaledAmount = amount * comboScale;

        // ★壁ハメ対策1：自分が画面端（x <= 90 または x >= 1190）にいるとき、攻撃した側を大きく後ろへ押し戻す
        const isAtWall = (this.game.stage !== 'TANUKI_YASHIKI') && (this.x <= 90 || this.x >= 1190);
        if (isAtWall && attacker) {
            const pushBack = isGuarding ? 14 : 18;
            attacker.vx = (attacker.x < this.x) ? -pushBack : pushBack;
        }

        if (isGuarding && this.state !== 'DOWN') {
            sound.playGuard();
            this.hp -= amount * 0.15;
            this.vx = this.facingRight ? -6 : 6;
            this.sp = Math.min(100, this.sp + 5);
            return;
        }

        const isHeavy = amount > 60;
        sound.playHit(isHeavy);
        this.hp -= scaledAmount;

        if (attacker.charKey === 'OTOHIME') {
            this.poisonTimer = 200;
        }
        const type = moveType || attacker.attackType || '';
        const isNormalAttack = (type === 'LIGHT' || type === 'HEAVY');
        if (isNormalAttack) {
            attacker.sp = Math.min(100, attacker.sp + 15);
        }
        this.sp = Math.min(100, this.sp + 10);
        attacker.combo++;
        attacker.comboTimer = 90;

        // ★壁ハメ対策2：1.5秒以内に4回連続で被弾したら強制的に吹き飛ばして無敵脱出！
        const now = Date.now();
        if (now - this.lastHitTime < 1500) {
            this.comboDamageCount++;
        } else {
            this.comboDamageCount = 1;
        }
        this.lastHitTime = now;

        if (this.hp > 0 && this.comboDamageCount >= 4) {
            this.comboDamageCount = 0;
            this.invincibleTimer = 45; // 45フレーム（約0.75秒）無敵
            this.state = 'JUMP';
            this.isGrounded = false;
            this.vy = -12;
            // 画面中央に向かって大きく脱出ジャンプ
            this.vx = (this.x < 640) ? 16 : -16;
            this.game.spawnHitImpact(this.x, this.y - 60, '#ffffff', true);
            return;
        }

        if (moveType === 'ICE_SHARD') {
            this.game.hitstop = 0;
            this.game.spawnHitImpact(this.x, this.y - 60, attacker.color, false);
            if (this.hp <= 0) {
                this.hp = 0;
                this.state = 'DOWN';
                this.animFrame = 0;
                this.vy = -12;
                this.vx = this.facingRight ? -8 : 8;
                this.game.checkRoundWinner();
            }
            return;
        }

        this.game.hitstop = isHeavy ? 8 : 4;
        this.game.screenShake = isHeavy ? 12 : 5;
        this.game.spawnHitImpact(this.x, this.y - 60, attacker.color, isHeavy);

        if (this.hp <= 0) {
            this.hp = 0;
            this.state = 'DOWN';
            this.animFrame = 0;
            this.vy = -12;
            this.vx = this.facingRight ? -8 : 8;
            this.game.checkRoundWinner();
        } else {
            this.state = 'HIT';
            this.animFrame = 0;
            this.hitStunDuration = (hitStun !== null) ? hitStun : 15;
            const defaultPush = isHeavy ? 10 : 6;
            const finalPush = (pushForce !== null) ? pushForce : defaultPush;
            this.vx = this.facingRight ? -finalPush : finalPush;
        }
    }

    draw(ctx) {
        ctx.save();
        if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer / 3) % 2 === 0) {
            ctx.globalAlpha = 0.45;
        }
        ctx.translate(this.x, this.y);
        if (!this.facingRight) ctx.scale(-1, 1);

        if (this.sp >= 100) {
            ctx.save();
            ctx.shadowColor = '#eab308';
            ctx.shadowBlur = 25;
            ctx.strokeStyle = 'rgba(234, 179, 8, 0.6)';
            ctx.lineWidth = 3;
            const auraY = Math.sin(Date.now() * 0.01) * 5;
            ctx.beginPath();
            ctx.ellipse(0, -50 + auraY, 42, 60, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        let headY = -100, torsoRot = 0;
        if (this.state === 'IDLE') {
            headY += Math.sin(this.animFrame * 0.1) * 3;
        }
        let armL = 0.2, armR = -0.2;
        let legL = 0.1, legR = -0.1;
        let bodyOffsetX = 0;

        if (this.state === 'WALK') {
            legL = Math.sin(this.animFrame * 0.3) * 0.6;
            legR = -legL;
            armL = -legL;
            armR = legL;
        } else if (this.state === 'CROUCH') {
            headY = -70;
            torsoRot = 0.35;
            legL = 0.8; legR = 0.8;
        } else if (this.state === 'ATTACK') {
            if (this.attackType === 'LIGHT') {
                torsoRot = 0.25;
                bodyOffsetX = 15;
                armR = 2.2;
                legL = -0.2; legR = 0.5;
            } else if (this.attackType === 'HEAVY') {
                torsoRot = -0.1;
                bodyOffsetX = 25;
                legR = 2.1;
                armL = -1.2; armR = -0.5;
            } else if (this.attackType === 'SPECIAL' || this.attackType === 'SUPER') {
                torsoRot = 0.4;
                bodyOffsetX = 35;
                armR = 2.5; armL = 1.8;
                legL = 0.4; legR = -0.3;
            }
        } else if (this.state === 'HIT') {
            torsoRot = -0.4;
            headY = -90;
            armL = -0.8; armR = -0.5;
        } else if (this.state === 'DOWN') {
            ctx.rotate(-Math.PI / 2);
            headY = -35;
        }

        ctx.translate(bodyOffsetX, 0);
        ctx.rotate(torsoRot);

        if (this.charKey === 'MOMOTARO') {
            ctx.save();

            // 1. なびく白ハチマキの後ろ紐
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            const bandWave = Math.sin(this.animFrame * 0.2) * 5;
            ctx.beginPath();
            ctx.moveTo(-14, headY - 3);
            ctx.quadraticCurveTo(-28, headY - 8 + bandWave, -36, headY + 4 - bandWave);
            ctx.moveTo(-14, headY - 2);
            ctx.quadraticCurveTo(-25, headY + 2 - bandWave, -32, headY + 12 + bandWave);
            ctx.stroke();

            // 2. 藍色の袴（はかま）と足袋
            ctx.fillStyle = '#1e3a8a';
            ctx.beginPath();
            ctx.moveTo(-14, -42);
            ctx.lineTo(Math.sin(legL) * 35 - 11, -4);
            ctx.lineTo(Math.sin(legL) * 35 + 11, -4);
            ctx.lineTo(0, -42);
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(0, -42);
            ctx.lineTo(Math.sin(legR) * 35 - 11, -4);
            ctx.lineTo(Math.sin(legR) * 35 + 11, -4);
            ctx.lineTo(14, -42);
            ctx.fill();

            // 白足袋（たび）
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(Math.sin(legL) * 35 - 8, -4, 16, 4);
            ctx.fillRect(Math.sin(legR) * 35 - 8, -4, 16, 4);

            // 3. 赤い陣羽織（金の縁取り付き）
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.moveTo(-20, headY + 20);
            ctx.lineTo(20, headY + 20);
            ctx.lineTo(23, -40);
            ctx.lineTo(-23, -40);
            ctx.closePath();
            ctx.fill();

            // 陣羽織の金の縁取り＆襟（えり）
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-8, headY + 20);
            ctx.lineTo(4, headY + 42);
            ctx.lineTo(12, headY + 20);
            ctx.stroke();

            // 金の帯（おび）と腰の刀の鞘（さや）
            ctx.fillStyle = '#facc15';
            ctx.fillRect(-21, -46, 42, 9);
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(-28, -32);
            ctx.lineTo(14, -48);
            ctx.stroke();

            // 4. 頭・逆立った黒髪・桃マークの白ハチマキ
            ctx.fillStyle = '#171717';
            ctx.beginPath();
            ctx.arc(0, headY - 2, 19, 0, Math.PI * 2);
            ctx.fill();
            // ツンツンした後ろ髪
            ctx.beginPath();
            ctx.moveTo(-16, headY - 8); ctx.lineTo(-24, headY - 14); ctx.lineTo(-14, headY - 15);
            ctx.moveTo(-12, headY - 15); ctx.lineTo(-16, headY - 24); ctx.lineTo(-6, headY - 18);
            ctx.fill();

            // 顔
            ctx.fillStyle = '#ffedd5';
            ctx.beginPath();
            ctx.arc(2, headY + 2, 14, 0, Math.PI * 2);
            ctx.fill();

            // 白ハチマキ＋金の桃紋章
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-16, headY - 7, 34, 7);
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(6, headY - 3.5, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ec4899';
            ctx.beginPath();
            ctx.arc(6, headY - 3.5, 3, 0, Math.PI * 2);
            ctx.fill();

            // 5. 腕と日本刀（反りのある刀身＋金の鍔）
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(2, headY + 25);
            ctx.lineTo(Math.cos(armR) * 42, headY + 25 + Math.sin(armR) * 42);
            ctx.stroke();

            const handX = Math.cos(armR) * 42;
            const handY = headY + 25 + Math.sin(armR) * 42;

            ctx.save();
            ctx.translate(handX, handY);
            ctx.rotate(-0.55);

            // 柄（つか）
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(-14, 0);
            ctx.lineTo(0, 0);
            ctx.stroke();

            // 刀身（少し反りのある銀の刃）
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(32, -3, 64, -9);
            ctx.stroke();

            // 金の鍔（つば）
            ctx.fillStyle = '#facc15';
            ctx.fillRect(-2, -7, 5, 14);
            
            ctx.restore();
            ctx.restore();
        } else if (this.charKey === 'KAGUYA') {
            ctx.save();

            // 1. 背中まで長く流れる黒髪（おすべらかし）
            const hairWave = Math.sin(this.animFrame * 0.12) * 4;
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.moveTo(-14, headY + 4);
            ctx.quadraticCurveTo(-28, headY + 45, -24 + hairWave, -8);
            ctx.lineTo(-4 + hairWave, -8);
            ctx.quadraticCurveTo(-6, headY + 40, 2, headY + 8);
            ctx.closePath();
            ctx.fill();

            // 2. 十二単（じゅうにひとえ）風の雅な着物
            // 一番下の裾（深い紫の袴・下襲）
            ctx.fillStyle = '#6b21a8';
            ctx.beginPath();
            ctx.moveTo(-30, 0);
            ctx.lineTo(30, 0);
            ctx.lineTo(17, headY + 22);
            ctx.lineTo(-17, headY + 22);
            ctx.closePath();
            ctx.fill();

            // メインの桜色の打ち掛け（裾に金の縁取り）
            ctx.fillStyle = '#db2777';
            ctx.beginPath();
            ctx.moveTo(-26, -6);
            ctx.lineTo(26, -6);
            ctx.lineTo(16, headY + 20);
            ctx.lineTo(-16, headY + 20);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-26, -6);
            ctx.lineTo(26, -6);
            ctx.stroke();

            // 重ね襟（白・水色・桜色のグラデーション襟元）
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-6, headY + 20);
            ctx.lineTo(4, headY + 38);
            ctx.lineTo(11, headY + 20);
            ctx.stroke();

            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-4, headY + 20);
            ctx.lineTo(4, headY + 34);
            ctx.lineTo(9, headY + 20);
            ctx.stroke();

            // 豪華な金と水色の帯（おび）
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(-16, headY + 42, 32, 12);
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.strokeRect(-16, headY + 42, 32, 12);
            // 帯締め（金の紐）
            ctx.beginPath();
            ctx.moveTo(-16, headY + 48);
            ctx.lineTo(16, headY + 48);
            ctx.stroke();

            // 3. 頭部・姫カットの黒髪・月の髪飾り
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(-2, headY + 4, 18, 0, Math.PI * 2);
            ctx.fill();

            // 顔
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.arc(2, headY + 1, 13.5, 0, Math.PI * 2);
            ctx.fill();

            // 姫カットの横髪（頬のライン）
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-8, headY - 4, 6, 22);
            // 前髪
            ctx.beginPath();
            ctx.arc(2, headY - 3, 14, Math.PI * 1.1, Math.PI * 1.9);
            ctx.fill();

            // 金の額当てと三日月飾り
            ctx.fillStyle = '#facc15';
            ctx.fillRect(-14, headY - 9, 30, 3.5);
            ctx.beginPath();
            ctx.arc(6, headY - 12, 5, 0.4, Math.PI * 1.6);
            ctx.fill();

            // 4. 優雅な振り袖と青竹の杖
            const handX = Math.cos(armR) * 38;
            const handY = headY + 22 + Math.sin(armR) * 38;

            // 垂れ下がる振り袖（たもと）
            ctx.fillStyle = '#ec4899';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(0, headY + 20);
            ctx.lineTo(handX, handY);
            ctx.lineTo(handX - 6, handY + 26);
            ctx.lineTo(-4, headY + 44);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 節（ふし）と笹の葉がついた青竹の杖
            ctx.save();
            ctx.translate(handX, handY);
            ctx.rotate(-0.55);

            // 竹の幹
            ctx.strokeStyle = '#22c55e';
            ctx.lineWidth = 6.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-32, 0);
            ctx.lineTo(48, 0);
            ctx.stroke();

            // 竹の節（ふし）
            ctx.strokeStyle = '#15803d';
            ctx.lineWidth = 2.5;
            for (let f = -16; f <= 32; f += 24) {
                ctx.beginPath();
                ctx.moveTo(f, -4);
                ctx.lineTo(f, 4);
                ctx.stroke();
            }

            // 先端の笹の葉（2枚）
            ctx.fillStyle = '#4ade80';
            ctx.beginPath();
            ctx.ellipse(44, -6, 11, 3.5, -0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(38, 6, 9, 3, 0.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
            ctx.restore();
        } else if (this.charKey === 'KINTARO') {
            ctx.save();
            // パワーキャラらしい大柄な体格（少しだけ大きく）
            ctx.scale(1.08, 1.05);

            // 1. 太く力強い脚と草履（ぞうり）
            ctx.strokeStyle = '#fed7aa';
            ctx.lineWidth = 15;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-11, -32);
            ctx.lineTo(Math.sin(legL) * 32 - 8, -3);
            ctx.moveTo(11, -32);
            ctx.lineTo(Math.sin(legR) * 32 + 8, -3);
            ctx.stroke();

            // 草履（ぞうり）
            ctx.fillStyle = '#92400e';
            ctx.fillRect(Math.sin(legL) * 32 - 17, -4, 18, 4);
            ctx.fillRect(Math.sin(legR) * 32 - 1, -4, 18, 4);

            // 2. マッチョな上半身（肌）と筋肉ライン
            ctx.fillStyle = '#ffedd5';
            ctx.beginPath();
            ctx.moveTo(-25, headY + 18);
            ctx.lineTo(25, headY + 18);
            ctx.lineTo(19, -35);
            ctx.lineTo(-19, -35);
            ctx.closePath();
            ctx.fill();

            // 胸筋と肩のライン
            ctx.strokeStyle = '#fdba74';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-16, headY + 34); ctx.lineTo(0, headY + 38); ctx.lineTo(16, headY + 34);
            ctx.stroke();

            // 3. 白い締め込み（ふんどし）と太い縄の帯
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(-19, -36);
            ctx.lineTo(19, -36);
            ctx.lineTo(9, -12);
            ctx.lineTo(-9, -12);
            ctx.closePath();
            ctx.fill();

            // 腰の太い縄帯（ねじり模様）
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(-20, -36);
            ctx.lineTo(20, -36);
            ctx.stroke();
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2;
            for (let rx = -14; rx <= 14; rx += 7) {
                ctx.beginPath();
                ctx.moveTo(rx, -40);
                ctx.lineTo(rx + 4, -32);
                ctx.stroke();
            }

            // 4. 金縁の赤い腹掛け（はらがけ）＆「金」の文字
            ctx.fillStyle = '#dc2626';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-14, headY + 24);
            ctx.lineTo(14, headY + 24);
            ctx.lineTo(20, -34);
            ctx.lineTo(-20, -34);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 肩紐
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(-12, headY + 24); ctx.lineTo(-16, headY + 16);
            ctx.moveTo(12, headY + 24); ctx.lineTo(16, headY + 16);
            ctx.stroke();

            // 黄金の「金」文字
            ctx.fillStyle = '#facc15';
            ctx.font = 'bold 18px "Yuji Syuku", serif';
            ctx.textAlign = 'center';
            ctx.fillText('金', 0, -45);

            // 5. おかっぱ頭＋白いハチマキ
            ctx.fillStyle = '#171717';
            ctx.beginPath();
            ctx.arc(-1, headY - 1, 20, 0, Math.PI * 2);
            ctx.fill();
            // おかっぱの裾（襟足）
            ctx.fillRect(-20, headY - 2, 16, 13);

            // 顔
            ctx.fillStyle = '#ffedd5';
            ctx.beginPath();
            ctx.arc(2, headY + 3, 14.5, 0, Math.PI * 2);
            ctx.fill();

            // ぱっつん前髪
            ctx.fillStyle = '#171717';
            ctx.beginPath();
            ctx.arc(2, headY - 2, 15, Math.PI * 1.05, Math.PI * 1.95);
            ctx.fill();

            // 白いハチマキ
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-17, headY - 7, 36, 5);

            // 6. 太い腕と巨大な「まさかり（大斧）」
            ctx.strokeStyle = '#ffedd5';
            ctx.lineWidth = 14;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(2, headY + 24);
            ctx.lineTo(Math.cos(armR) * 44, headY + 24 + Math.sin(armR) * 44);
            ctx.stroke();

            const handX = Math.cos(armR) * 44;
            const handY = headY + 24 + Math.sin(armR) * 44;

            ctx.save();
            ctx.translate(handX, handY);
            // 柄を斜め前に構える角度に調整
            ctx.rotate(-0.45);

            // 樫（かし）の木の太い柄
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 8.5;
            ctx.beginPath();
            ctx.moveTo(-25, 0);
            ctx.lineTo(68, 0);
            ctx.stroke();

            // 柄の金具（金の輪）
            ctx.fillStyle = '#facc15';
            ctx.fillRect(36, -5, 6, 10);
            ctx.fillRect(58, -5, 6, 10);

            // 巨大な斧の刃（敵側＝下・前方向に刃が向くように配置）
            ctx.fillStyle = '#475569';
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(40, 4);
            ctx.lineTo(58, 4);
            ctx.lineTo(66, 34);
            ctx.quadraticCurveTo(48, 40, 32, 32);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 鋭く光る銀の刃先（下・前方向）
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(66, 34);
            ctx.quadraticCurveTo(48, 40, 32, 32);
            ctx.stroke();

            ctx.restore();
            ctx.restore();
        } else if (this.charKey === 'AKAONI') {
            ctx.save();

            // 1. 太くて力強い脚
            ctx.strokeStyle = '#b91c1c';
            ctx.lineWidth = 14;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-12, -30);
            ctx.lineTo(Math.sin(legL) * 35 - 10, 0);
            ctx.moveTo(12, -30);
            ctx.lineTo(Math.sin(legR) * 35 + 10, 0);
            ctx.stroke();

            // 2. 虎柄の腰巻き（ギザギザ裾）
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.moveTo(-22, -48);
            ctx.lineTo(22, -48);
            ctx.lineTo(25, -18);
            ctx.lineTo(12, -24);
            ctx.lineTo(0, -16);
            ctx.lineTo(-12, -24);
            ctx.lineTo(-25, -18);
            ctx.closePath();
            ctx.fill();
            // 虎柄の黒縞
            ctx.fillStyle = '#171717';
            ctx.fillRect(-16, -42, 14, 5);
            ctx.fillRect(4, -34, 15, 5);
            ctx.fillRect(-12, -27, 12, 4);

            // 3. 逆三角形のマッチョな上半身
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.moveTo(-28, headY + 18);
            ctx.lineTo(28, headY + 18);
            ctx.lineTo(20, -45);
            ctx.lineTo(-20, -45);
            ctx.closePath();
            ctx.fill();

            // 胸筋と腹筋の影ライン
            ctx.strokeStyle = '#7f1d1d';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-18, headY + 34); ctx.lineTo(0, headY + 38); ctx.lineTo(18, headY + 34);
            ctx.moveTo(0, headY + 22); ctx.lineTo(0, -48);
            ctx.stroke();

            // 4. 頭とボサボサの黒髪
            ctx.fillStyle = '#171717';
            ctx.beginPath();
            ctx.arc(-4, headY - 4, 21, Math.PI * 0.6, Math.PI * 2.1);
            ctx.fill();

            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(0, headY, 17, 0, Math.PI * 2);
            ctx.fill();

            // 鋭く前方に突き出た鬼の角（直線的で短めに）
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#ca8a04';
            ctx.lineWidth = 1.5;
            // 奥の角（少し暗めの黄色で立体感を出す）
            ctx.fillStyle = '#eab308';
            ctx.beginPath();
            ctx.moveTo(0, headY - 14);
            ctx.lineTo(10, headY - 28);
            ctx.lineTo(8, headY - 12);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            // 手前の角
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.moveTo(4, headY - 12);
            ctx.lineTo(18, headY - 24);
            ctx.lineTo(12, headY - 8);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            // 口元から覗く白い牙（キバ）
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(8, headY + 9);
            ctx.lineTo(11, headY + 2);
            ctx.lineTo(14, headY + 9);
            ctx.closePath();
            ctx.fill();

            // 5. 太い腕と巨大鉄金棒
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 15;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(4, headY + 24);
            ctx.lineTo(Math.cos(armR) * 45, headY + 24 + Math.sin(armR) * 45);
            ctx.stroke();

            const handX = Math.cos(armR) * 45;
            const handY = headY + 24 + Math.sin(armR) * 45;

            // 金棒の本体
            ctx.save();
            ctx.translate(handX, handY);
            ctx.rotate(-0.75);
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-12, -5);
            ctx.lineTo(68, -11);
            ctx.lineTo(68, 11);
            ctx.lineTo(-12, 5);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            // 鉄のトゲ（鋲）
            ctx.fillStyle = '#e2e8f0';
            for (let s = 15; s <= 60; s += 15) {
                ctx.beginPath();
                ctx.moveTo(s - 3, -8); ctx.lineTo(s, -15); ctx.lineTo(s + 3, -8);
                ctx.moveTo(s - 3, 8); ctx.lineTo(s, 15); ctx.lineTo(s + 3, 8);
                ctx.fill();
            }
            ctx.restore();
            ctx.restore();
        } else if (this.charKey === 'HANASAKA') {
            if (this.dogTimer > 0) {
                ctx.scale(1.5, 1.5);
                ctx.save();
                ctx.shadowColor = '#f472b6';
                ctx.shadowBlur = 20;
                ctx.fillStyle = '#f8fafc';
                ctx.beginPath();
                ctx.ellipse(0, headY + 50, 40, 26, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(30, headY + 32, 20, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#d97706';
                ctx.beginPath();
                ctx.ellipse(22, headY + 18, 7, 12, -0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#0f172a';
                ctx.beginPath();
                ctx.arc(46, headY + 30, 4, 0, Math.PI * 2);
                ctx.arc(36, headY + 24, 3, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#f8fafc';
                ctx.lineWidth = 10;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(-35, headY + 45);
                ctx.quadraticCurveTo(-50, headY + 20, -45, headY + 15);
                ctx.stroke();

                ctx.strokeStyle = '#f8fafc';
                ctx.lineWidth = 10;
                ctx.beginPath();
                ctx.moveTo(-22, headY + 65); ctx.lineTo(-22, 0);
                ctx.moveTo(-6, headY + 65);  ctx.lineTo(-6, 0);
                ctx.moveTo(10, headY + 65);  ctx.lineTo(10, 0);
                ctx.moveTo(26, headY + 65);  ctx.lineTo(26, 0);
                ctx.stroke();

                ctx.restore();
            } else {
                ctx.save();
                ctx.scale(0.88, 0.88);

                // 1. 紺色の袴（はかま）と草履
                ctx.fillStyle = '#334155';
                ctx.beginPath();
                ctx.moveTo(-16, -35);
                ctx.lineTo(Math.sin(legL) * 25 - 9, -4);
                ctx.lineTo(Math.sin(legL) * 25 + 9, -4);
                ctx.lineTo(0, -35);
                ctx.fill();

                ctx.beginPath();
                ctx.moveTo(0, -35);
                ctx.lineTo(Math.sin(legR) * 25 - 9, -4);
                ctx.lineTo(Math.sin(legR) * 25 + 9, -4);
                ctx.lineTo(16, -35);
                ctx.fill();

                // 白足袋と草履
                ctx.fillStyle = '#f8fafc';
                ctx.fillRect(Math.sin(legL) * 25 - 7, -4, 14, 4);
                ctx.fillRect(Math.sin(legR) * 25 - 7, -4, 14, 4);

                // 2. 桜色の着物＆ちゃんちゃんこ
                ctx.fillStyle = '#f472b6';
                ctx.beginPath();
                ctx.moveTo(-18, headY + 20);
                ctx.lineTo(18, headY + 20);
                ctx.lineTo(20, -36);
                ctx.lineTo(-20, -36);
                ctx.closePath();
                ctx.fill();

                // ちゃんちゃんこの白い襟（えり）と縁取り
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(-6, headY + 20);
                ctx.lineTo(4, headY + 42);
                ctx.lineTo(12, headY + 20);
                ctx.stroke();

                // 黄金の帯（おび）
                ctx.fillStyle = '#fef08a';
                ctx.fillRect(-19, -42, 38, 9);
                ctx.strokeStyle = '#eab308';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(-19, -42, 38, 9);

                // 3. 頭部・白髪のお団子・フサフサの白ひげ＆丸眼鏡
                // 肌色の顔
                ctx.fillStyle = '#ffedd5';
                ctx.beginPath();
                ctx.arc(0, headY, 14, 0, Math.PI * 2);
                ctx.fill();

                // 後ろの白髪とちょこんとしたお団子（髷）
                ctx.fillStyle = '#f8fafc';
                ctx.beginPath();
                ctx.arc(-2, headY - 3, 15.5, Math.PI * 0.75, Math.PI * 1.95);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(-15, headY - 8, 6, 0, Math.PI * 2);
                ctx.fill();

                // 立派な白い顎ひげ
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(-4, headY + 7);
                ctx.quadraticCurveTo(6, headY + 26, 13, headY + 18);
                ctx.quadraticCurveTo(10, headY + 8, 4, headY + 6);
                ctx.closePath();
                ctx.fill();

                // フサフサの白い眉毛
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3.5;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(2, headY - 6);
                ctx.lineTo(11, headY - 4);
                ctx.stroke();

                // 丸眼鏡（金縁）
                ctx.strokeStyle = '#eab308';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(6, headY, 4.5, 0, Math.PI * 2);
                ctx.stroke();

                // 4. 腕と「不思議な灰が入った竹ざる」
                ctx.strokeStyle = '#f472b6';
                ctx.lineWidth = 9;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(0, headY + 22);
                ctx.lineTo(Math.cos(armR) * 38, headY + 22 + Math.sin(armR) * 38);
                ctx.stroke();

                const handX = Math.cos(armR) * 38;
                const handY = headY + 22 + Math.sin(armR) * 38;

                ctx.save();
                ctx.translate(handX + 6, handY + 4);

                // 竹編みのざる（お椀型）
                ctx.fillStyle = '#b45309';
                ctx.strokeStyle = '#78350f';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, 0, 14, 0, Math.PI);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                // ざるの編み目ライン
                ctx.beginPath();
                ctx.moveTo(-12, 4); ctx.lineTo(12, 4);
                ctx.moveTo(-8, 9); ctx.lineTo(8, 9);
                ctx.stroke();

                // こんもり盛られた不思議な白い灰
                ctx.fillStyle = '#f1f5f9';
                ctx.beginPath();
                ctx.arc(0, 0, 12, Math.PI, Math.PI * 2);
                ctx.fill();

                // 灰の上に乗った桜の花びら
                ctx.fillStyle = '#f472b6';
                ctx.beginPath();
                ctx.arc(-3, -6, 2.5, 0, Math.PI * 2);
                ctx.arc(4, -5, 2.5, 0, Math.PI * 2);
                ctx.arc(1, -9, 2.5, 0, Math.PI * 2);
                ctx.fill();

                ctx.restore();
                ctx.restore();
            }
        } else if (this.charKey === 'ENMA') {
            ctx.save();
            ctx.shadowColor = '#8b5cf6';
            ctx.shadowBlur = 18;
            if (this.state === 'ATTACK' && this.attackType === 'HEAVY' && this.animFrame >= 3 && this.animFrame <= 18) {
                ctx.save();
                ctx.shadowColor = '#ef4444';
                ctx.shadowBlur = 25;
                ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.arc(0, headY + 25, 65, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
            ctx.fillStyle = '#2e1065';
            ctx.beginPath();
            ctx.moveTo(-18, -40);
            ctx.lineTo(Math.sin(legL) * 30 - 12, 0);
            ctx.lineTo(Math.sin(legL) * 30 + 12, 0);
            ctx.lineTo(0, -40);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(0, -40);
            ctx.lineTo(Math.sin(legR) * 30 - 12, 0);
            ctx.lineTo(Math.sin(legR) * 30 + 12, 0);
            ctx.lineTo(18, -40);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-22, headY + 18, 44, 56);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3;
            ctx.strokeRect(-22, headY + 18, 44, 56);
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(0, headY + 38, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#b91c1c';
            ctx.beginPath();
            ctx.arc(0, headY, 17, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#020617';
            ctx.beginPath();
            ctx.moveTo(-14, headY + 5);
            ctx.lineTo(0, headY + 32);
            ctx.lineTo(14, headY + 5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(-6, headY - 2, 3, 0, Math.PI * 2);
            ctx.arc(6, headY - 2, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(-16, headY - 32, 32, 16);
            ctx.fillStyle = '#000000';
            ctx.font = 'bold 11px "Yuji Syuku", serif';
            ctx.textAlign = 'center';
            ctx.fillText('王', 0, headY - 20);
            ctx.strokeStyle = '#2e1065';
            ctx.lineWidth = 14;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, headY + 22);
            ctx.lineTo(Math.cos(armR) * 45, headY + 22 + Math.sin(armR) * 45);
            ctx.stroke();
            const handX = Math.cos(armR) * 45;
            const handY = headY + 22 + Math.sin(armR) * 45;
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(handX - 5, handY + 30);
            ctx.lineTo(handX + 15, handY - 45);
            ctx.stroke();
            ctx.restore();
        } else if (this.charKey === 'YUKIONNA') {
            ctx.save();

            const sway = Math.sin(this.animFrame * 0.1) * 3;

            // 1. 奥側（後ろ）の長く垂れ下がる振り袖
            ctx.fillStyle = '#e0f2fe';
            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-8, headY + 20);
            ctx.quadraticCurveTo(-28, headY + 32, -30 + sway, headY + 62);
            ctx.quadraticCurveTo(-18, headY + 68, -10, headY + 42);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 2. スッと細身で、裾が地面で後ろへ優雅に流れる着物シルエット
            ctx.fillStyle = '#f8fafc';
            ctx.strokeStyle = '#93c5fd';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            // 首元〜細い胴体
            ctx.moveTo(-10, headY + 18);
            ctx.lineTo(10, headY + 18);
            // 前側のライン（腰から裾へ）
            ctx.quadraticCurveTo(11, -35, 16, -4);
            // 地面を後ろへ長く引く裾のカーブ（スケッチの左下へ流れるライン）
            ctx.quadraticCurveTo(22, 2, 0, 0);
            ctx.quadraticCurveTo(-24, 2, -38 + sway, -2);
            ctx.quadraticCurveTo(-20, -14, -12, -45);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 氷色の重ね襟（かさねえり）
            ctx.strokeStyle = '#0284c7';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-4, headY + 18);
            ctx.lineTo(3, headY + 34);
            ctx.lineTo(8, headY + 18);
            ctx.stroke();

            // 細身の腰を引き締める深い青の帯（おび）
            ctx.fillStyle = '#0369a1';
            ctx.fillRect(-11, headY + 36, 22, 10);
            ctx.strokeStyle = '#bae6fd';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(-11, headY + 36, 22, 10);

            // 3. 頭部（スケッチの丸みのある頭・黒髪シルエット＋雪女の白い顔）
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(-2, headY + 2, 16, 0, Math.PI * 2);
            ctx.fill();
            // 襟足（うなじ）に流れる後ろ髪
            ctx.beginPath();
            ctx.moveTo(-14, headY + 4);
            ctx.quadraticCurveTo(-18, headY + 18, -10, headY + 22);
            ctx.lineTo(-4, headY + 12);
            ctx.closePath();
            ctx.fill();

            // 雪のように白い顔
            ctx.fillStyle = '#f1f5f9';
            ctx.beginPath();
            ctx.arc(2, headY + 1, 12.5, 0, Math.PI * 2);
            ctx.fill();

            // 前髪と横髪
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-7, headY - 3, 5, 19);
            ctx.beginPath();
            ctx.arc(2, headY - 3, 13, Math.PI * 1.1, Math.PI * 1.9);
            ctx.fill();

            // 4. 手前側の大きく垂れ下がる振り袖（スケッチの右側の袖）
            const armOffsetX = this.state === 'ATTACK' ? 18 : 0;
            const armOffsetY = this.state === 'ATTACK' ? -12 : 0;
            ctx.fillStyle = '#f8fafc';
            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(2, headY + 20);
            ctx.quadraticCurveTo(22 + armOffsetX, headY + 26 + armOffsetY, 26 + armOffsetX - sway, headY + 58 + armOffsetY);
            ctx.quadraticCurveTo(12 + armOffsetX, headY + 64 + armOffsetY, 2, headY + 40);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 袖口の氷青ライン
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(2, headY + 20);
            ctx.quadraticCurveTo(22 + armOffsetX, headY + 26 + armOffsetY, 26 + armOffsetX - sway, headY + 58 + armOffsetY);
            ctx.stroke();

            ctx.restore();
        } else if (this.charKey === 'TENGU') {
            ctx.save();
            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = '#10b981';
            ctx.lineWidth = 2;
            ctx.shadowColor = '#10b981';
            ctx.shadowBlur = 12;
            const wingFlap = Math.sin(Date.now() * 0.008) * 0.15;
            ctx.beginPath();
            ctx.moveTo(-10, headY + 30);
            ctx.quadraticCurveTo(-60, headY - 30 + wingFlap * 20, -75, headY + 10);
            ctx.quadraticCurveTo(-50, headY + 40, -10, headY + 55);
            ctx.fill(); ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(10, headY + 30);
            ctx.quadraticCurveTo(60, headY - 30 - wingFlap * 20, 75, headY + 10);
            ctx.quadraticCurveTo(50, headY + 40, 10, headY + 55);
            ctx.fill(); ctx.stroke();
            ctx.restore();
            ctx.fillStyle = '#14532d';
            ctx.beginPath();
            ctx.moveTo(-16, -40); ctx.lineTo(Math.sin(legL) * 30 - 10, 0); ctx.lineTo(Math.sin(legL) * 30 + 10, 0); ctx.lineTo(0, -40); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(0, -40); ctx.lineTo(Math.sin(legR) * 30 - 10, 0); ctx.lineTo(Math.sin(legR) * 30 + 10, 0); ctx.lineTo(16, -40); ctx.fill();
            ctx.fillStyle = '#78350f';
            ctx.fillRect(Math.sin(legL) * 30 - 6, 0, 12, 6);
            ctx.fillRect(Math.sin(legL) * 30 - 2, 6, 4, 10);
            ctx.fillRect(Math.sin(legR) * 30 - 6, 0, 12, 6);
            ctx.fillRect(Math.sin(legR) * 30 - 2, 6, 4, 10);
            ctx.fillStyle = '#15803d';
            ctx.fillRect(-20, headY + 18, 40, 52);
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.strokeRect(-20, headY + 18, 40, 52);
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#ffffff';
            ctx.shadowBlur = 8;
            ctx.beginPath(); ctx.arc(-10, headY + 28, 6, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(10, headY + 28, 6, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(-10, headY + 50, 6, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(10, headY + 50, 6, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#b91c1c';
            ctx.beginPath(); ctx.arc(0, headY, 16, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.moveTo(8, headY - 5);
            ctx.lineTo(26, headY - 2);
            ctx.lineTo(26, headY + 4);
            ctx.lineTo(8, headY + 5);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(-4, headY - 2, 18, Math.PI * 0.7, Math.PI * 1.8);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.moveTo(-10, headY - 14);
            ctx.lineTo(0, headY - 26);
            ctx.lineTo(10, headY - 14);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath(); ctx.arc(4, headY - 3, 3, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#15803d';
            ctx.lineWidth = 12; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(0, headY + 22);
            ctx.lineTo(Math.cos(armR) * 44, headY + 22 + Math.sin(armR) * 44); ctx.stroke();

            const handX = Math.cos(armR) * 44;
            const handY = headY + 22 + Math.sin(armR) * 44;
            ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(handX - 5, handY + 15); ctx.lineTo(handX + 15, handY - 25); ctx.stroke();
            ctx.save();
            ctx.translate(handX + 15, handY - 25);
            ctx.fillStyle = '#10b981';
            ctx.shadowColor = '#facc15'; ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#facc15';
            ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        } else if (this.charKey === 'KASA_JIZO') {
            ctx.save();
            ctx.shadowColor = '#fef08a';
            ctx.shadowBlur = 20;
            ctx.fillStyle = 'rgba(254, 240, 138, 0.15)';
            ctx.beginPath();
            ctx.arc(0, headY + 20, 55, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            ctx.fillStyle = '#475569';
            ctx.beginPath();
            ctx.moveTo(-16, -40); ctx.lineTo(Math.sin(legL) * 20 - 8, 0); ctx.lineTo(Math.sin(legL) * 20 + 8, 0); ctx.lineTo(0, -40); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(0, -40); ctx.lineTo(Math.sin(legR) * 20 - 8, 0); ctx.lineTo(Math.sin(legR) * 20 + 8, 0); ctx.lineTo(16, -40); ctx.fill();
            ctx.fillStyle = '#64748b';
            ctx.fillRect(-20, headY + 18, 40, 54);
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.moveTo(-14, headY + 18);
            ctx.lineTo(14, headY + 18);
            ctx.lineTo(18, headY + 48);
            ctx.lineTo(-18, headY + 48);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = '#f59e0b';
            for (let n = -4; n <= 4; n++) {
                ctx.beginPath();
                ctx.arc(n * 4, headY + 20 + Math.abs(n) * 1.5, 3, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath(); ctx.arc(0, headY, 17, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(-6, headY - 1, 4, 0.2, Math.PI - 0.2); ctx.stroke();
            ctx.beginPath(); ctx.arc(6, headY - 1, 4, 0.2, Math.PI - 0.2); ctx.stroke();
            ctx.beginPath(); ctx.arc(0, headY + 5, 3, 0, Math.PI); ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(0, headY - 6, 2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#d97706';
            ctx.beginPath();
            ctx.moveTo(-32, headY - 4);
            ctx.lineTo(0, headY - 26);
            ctx.lineTo(32, headY - 4);
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#92400e';
            ctx.lineWidth = 2; ctx.stroke();
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-18, headY - 4); ctx.lineTo(0, headY + 12); ctx.lineTo(18, headY - 4); ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#ffffff';
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.moveTo(-22, headY - 11);
            ctx.quadraticCurveTo(0, headY - 32, 22, headY - 11);
            ctx.quadraticCurveTo(0, headY - 20, -22, headY - 11);
            ctx.fill();
            ctx.beginPath(); ctx.arc(-16, headY + 20, 5, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(16, headY + 20, 5, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.arc(0, headY + 34, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.5; ctx.stroke();
        } else if (this.charKey === 'OTOHIME') {
            ctx.save();

            // 1. 背中で優雅に舞う竜宮の羽衣（布）
            const robeWave = Math.sin(this.animFrame * 0.14) * 6;
            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-14, headY + 24);
            ctx.quadraticCurveTo(-46, headY - 8 + robeWave, -38, headY + 36);
            ctx.quadraticCurveTo(-30, headY + 66 - robeWave, -18, headY + 52);
            ctx.stroke();

            // 2. 翡翠（ひすい）色と深海の豪華な着物
            // 下襲（濃紺の裾）
            ctx.fillStyle = '#115e59';
            ctx.beginPath();
            ctx.moveTo(-26, 0);
            ctx.lineTo(26, 0);
            ctx.lineTo(17, headY + 22);
            ctx.lineTo(-17, headY + 22);
            ctx.closePath();
            ctx.fill();

            // メインの翡翠色の着物（金の裾縁取り）
            ctx.fillStyle = '#0d9488';
            ctx.beginPath();
            ctx.moveTo(-22, -5);
            ctx.lineTo(22, -5);
            ctx.lineTo(16, headY + 20);
            ctx.lineTo(-16, headY + 20);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-22, -5);
            ctx.lineTo(22, -5);
            ctx.stroke();

            // 白と水色の重ね襟（かさねえり）
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-5, headY + 20);
            ctx.lineTo(4, headY + 36);
            ctx.lineTo(10, headY + 20);
            ctx.stroke();

            // 珊瑚（サンゴ）色の帯と金の帯留め
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(-15, headY + 38, 30, 11);
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.strokeRect(-15, headY + 38, 30, 11);
            // 真珠の帯留め
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(4, headY + 43.5, 3, 0, Math.PI * 2);
            ctx.fill();

            // 3. 結い上げた日本髪＋金の宝冠・真珠飾り
            ctx.fillStyle = '#0f172a';
            // 後ろの結い髪（髷）
            ctx.beginPath();
            ctx.arc(-14, headY - 4, 12, 0, Math.PI * 2);
            ctx.fill();
            // 全体の髪
            ctx.beginPath();
            ctx.arc(-2, headY + 3, 18, 0, Math.PI * 2);
            ctx.fill();

            // 顔
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.arc(2, headY + 1, 13.5, 0, Math.PI * 2);
            ctx.fill();

            // 前髪
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(2, headY - 3, 14, Math.PI * 1.1, Math.PI * 1.9);
            ctx.fill();

            // 金の冠（かんむり）と真珠・珊瑚の髪飾り
            ctx.fillStyle = '#facc15';
            ctx.fillRect(-16, headY - 9, 34, 4);
            ctx.beginPath();
            ctx.moveTo(-4, headY - 9);
            ctx.lineTo(2, headY - 17);
            ctx.lineTo(8, headY - 9);
            ctx.closePath();
            ctx.fill();

            // 珊瑚と真珠の飾りの玉
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(-13, headY - 10, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(2, headY - 13, 2.5, 0, Math.PI * 2);
            ctx.fill();

            // 4. 優雅な振り袖と「玉手箱」
            const handX = Math.cos(armR) * 38;
            const handY = headY + 22 + Math.sin(armR) * 38;

            // 振り袖（たもと）
            ctx.fillStyle = '#14b8a6';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(0, headY + 20);
            ctx.lineTo(handX, handY);
            ctx.lineTo(handX - 5, handY + 22);
            ctx.lineTo(-3, headY + 40);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 豪華な玉手箱（蓋＋紫の結び紐＋金箔装飾）
            ctx.save();
            ctx.translate(handX + 4, handY);

            // 箱の本体（黒漆に金の縁取り）
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.fillRect(-8, -6, 20, 15);
            ctx.strokeRect(-8, -6, 20, 15);

            // 箱の蓋（少し大きめで立体的に）
            ctx.fillStyle = '#334155';
            ctx.fillRect(-10, -10, 24, 5);
            ctx.strokeRect(-10, -10, 24, 5);

            // 紫の太い結び紐（リボンの結び目）
            ctx.fillStyle = '#a855f7';
            ctx.fillRect(0, -11, 4, 21);
            ctx.beginPath();
            ctx.arc(2, -11, 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
            ctx.restore();
        }
        ctx.restore();
    }
}