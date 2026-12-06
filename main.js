let game = null;
window.onload = () => {
    game = new FightingGame();
    sound.playMenuBGM();
};

function selectGameMode(mode) {
    if (!game) return;
    game.mode = mode;
    if (mode === 'STORY') {
        showStoryStageSelect();
    } else if (mode === 'CPU') {
        document.getElementById('main-menu').classList.add('hidden');
        document.getElementById('difficulty-modal').classList.remove('hidden');
    } else {
        showCharSelect();
    }
}

function startGameWithDifficulty(diff) {
    if (!game) return;
    game.difficulty = diff;
    document.getElementById('difficulty-modal').classList.add('hidden');
    showCharSelect();
}

function showCharSelect() {
    if (!game) return;
    updateCharSelectUI();
    game.charSelectStep = 1;
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('difficulty-modal').classList.add('hidden');
    document.getElementById('stage-select').classList.add('hidden');
    document.getElementById('char-select').classList.remove('hidden');
    document.getElementById('story-stage-select').classList.add('hidden');
    document.getElementById('char-select-title').innerText = "1P 英傑選択";
    document.getElementById('char-select-subtitle').innerText = "1Pが操作する英傑を選んでください";
}

function backFromCharSelect() {
    if (!game) return;
    if (game.mode === 'STORY') {
        document.getElementById('char-select').classList.add('hidden');
        document.getElementById('story-stage-select').classList.remove('hidden');
        return;
    }
    if (game.charSelectStep === 2) {
        showCharSelect();
    } else {
        if (game.mode === 'CPU') {
            document.getElementById('char-select').classList.add('hidden');
            document.getElementById('difficulty-modal').classList.remove('hidden');
        } else {
            showMainMenu();
        }
    }
}

function chooseFighter(charKey) {
    if (!game) return;
    const unlocked = getUnlockedCharacters();
    if (!unlocked.includes(charKey)) return;
    if (game.mode === 'STORY') {
        game.p1Char = charKey;
        document.getElementById('char-select').classList.add('hidden');
        loadStoryStage();
        return;
    }
    if (game.charSelectStep === 1) {
        game.p1Char = charKey;
        game.charSelectStep = 2; 
        const titleEl = document.getElementById('char-select-title');
        const subTitleEl = document.getElementById('char-select-subtitle');
        if (game.mode === '2P') {
            titleEl.innerText = "2P 英傑選択";
            subTitleEl.innerText = "2Pが操作する英傑を選んでください";
        } else {
            titleEl.innerText = "対戦相手 (CPU) 英傑選択";
            subTitleEl.innerText = "対戦相手となる英傑を選んでください";
        }
    } else {
        game.p2Char = charKey;
        showStageSelect(); 
    }
}

function showStageSelect() {
    
    if (!game) return;
    const btn = document.getElementById('battle-bgm-btn');
    if (btn) btn.innerText = `🎵 対戦BGM: ${sound.getBGMDisplayName(sound.selectedBattleBGM)}`;
    document.getElementById('char-select').classList.add('hidden');
    document.getElementById('stage-select').classList.remove('hidden');
}

function chooseStage(stageKey) {
    if (!game) return;
    game.selectedStage = stageKey;
    game.p1Rounds = 0;
    game.p2Rounds = 0;
    game.startBattle();
}

function showMainMenu() {
    const tc = document.getElementById('touch-controls');
    if (tc) tc.classList.add('hidden');
    if (!game) return;
    if (game.timerInterval) clearInterval(game.timerInterval);
    game.clearAnnouncements();
    game.gameState = 'MENU';
    sound.playMenuBGM();
    game.p1 = null;
    game.p2 = null;
    game.projectiles = [];
    game.particles = [];
    game.items = [];
    game.hitSlashes = [];
    game.muzzleFlashes = [];
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('touch-controls').classList.add('hidden');
    document.getElementById('pause-btn').classList.add('hidden');
    document.getElementById('pause-menu').classList.add('hidden');
    document.getElementById('difficulty-modal').classList.add('hidden');
    document.getElementById('char-select').classList.add('hidden');
    document.getElementById('stage-select').classList.add('hidden');
    document.getElementById('story-stage-select').classList.add('hidden');
    document.getElementById('movelist-screen').classList.add('hidden');
    document.getElementById('main-menu').classList.remove('hidden');
}

function openMoveList(fromState) {
    if (!game) return;
    game.previousStateBeforeMoveList = fromState;
    if (fromState === 'PAUSE') {
        document.getElementById('pause-menu').classList.add('hidden');
    } else {
        document.getElementById('main-menu').classList.add('hidden');
    }
    document.getElementById('movelist-screen').classList.remove('hidden');
}

function closeMoveList() {
    if (!game) return;
    document.getElementById('movelist-screen').classList.add('hidden');
    if (game.previousStateBeforeMoveList === 'PAUSE') {
        document.getElementById('pause-menu').classList.remove('hidden');
    } else {
        document.getElementById('main-menu').classList.remove('hidden');
    }
}
document.getElementById('fullscreen-btn').addEventListener('click', () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
    } else {
        document.exitFullscreen().catch(() => {});
    }
});

document.getElementById('sound-btn').addEventListener('click', () => {
    sound.init();
    sound.enabled = !sound.enabled;
    document.getElementById('sound-icon').innerText = sound.enabled ? '🔊' : '🔇';
    if (!sound.enabled) sound.stopBGM();
    else sound.startBGM();
});

document.getElementById('pause-btn').addEventListener('click', () => {
    if (!game || game.gameState !== 'FIGHT') return;
    game.gameState = 'PAUSED';
    document.getElementById('pause-menu').classList.remove('hidden');
});

document.getElementById('resume-btn').addEventListener('click', () => {
    if (!game) return;
    game.gameState = 'FIGHT';
    document.getElementById('pause-menu').classList.add('hidden');
});

function showStoryStageSelect() {
    const tc = document.getElementById('touch-controls');
    if (tc) tc.classList.add('hidden');
    if (!game) return;
    game.mode = 'STORY';

    const clearedStage = getClearedStoryStage();
    const container = document.getElementById('story-stage-list');
    container.innerHTML = '';

    STORY_DATA.forEach((data, index) => {
        const isUnlocked = data.stageNum <= clearedStage;
        const enemyData = CHARACTER_DATA[data.enemy];

        const card = document.createElement('div');
        card.className = `p-4 rounded-xl border-2 flex flex-col items-center transition relative ${
            isUnlocked 
            ? 'bg-gray-900/80 border-amber-500/50 hover:border-amber-400 cursor-pointer group' 
            : 'bg-gray-950/90 border-gray-800 opacity-40 pointer-events-none'
        }`;

        card.onclick = () => {
            currentStoryStep = index;
            document.getElementById('story-stage-select').classList.add('hidden');
            showCharSelect();
        };

        card.innerHTML = `
            <div class="text-xs text-amber-400 font-bold mb-1">第 ${data.stageNum} 章</div>
            <div class="font-yuji font-bold text-lg text-white mb-1">VS ${enemyData.name}</div>
            <div class="text-[10px] ${isUnlocked ? 'text-green-400 font-bold' : 'text-gray-500'}">
                ${isUnlocked ? '🔓 挑戦可能' : '🔒 未解放'}
            </div>
        `;
        container.appendChild(card);
    });
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('story-stage-select').classList.remove('hidden');
}

let currentStoryStep = 0;
let currentDialogList = [];
let currentDialogIndex = 0;
let onDialogComplete = null;

function playDialogSequence(dialogList, callback) {
    currentDialogList = dialogList;
    currentDialogIndex = 0;
    onDialogComplete = callback;
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('pause-btn').classList.add('hidden');
    document.getElementById('story-dialog').classList.remove('hidden');
    showNextDialogLine();
}

function showNextDialogLine() {
    if (currentDialogIndex >= currentDialogList.length) {
        document.getElementById('story-dialog').classList.add('hidden');
        if (onDialogComplete) onDialogComplete();
        return;
    }

    const line = currentDialogList[currentDialogIndex];
    document.getElementById('dialog-speaker').innerText = line.speaker;
    document.getElementById('dialog-text').innerText = line.text;
    document.getElementById('dialog-icon').innerText = CHAR_ICONS[line.speaker] || '💬';

    currentDialogIndex++;
}

let prologueLines = [];
let prologueIndex = 0;

function startPrologue(callback) {
    prologueLines = [
        "――かつて、昔話の世界は平穏と調和に満ちあふれていた。",
        "しかしある日、冥府の絶対審判者『閻魔大王』が突如として暴走！",
        "強大な冥府の邪気により、桃太郎の仲間たちや各地の英傑たちの心が次々と侵されていく……",
        "世界に混沌が広がる中、正気を取り戻した桃太郎が今、世界を救う旅に出る――！"
    ];
    prologueIndex = 0;

    const prologueEl = document.getElementById('story-prologue');
    prologueEl.classList.remove('hidden');

    showNextPrologueLine(callback);

    prologueEl.onclick = () => {
        showNextPrologueLine(callback);
    };
}

function showNextPrologueLine(callback) {
    if (prologueIndex >= prologueLines.length) {
        const prologueEl = document.getElementById('story-prologue');
        prologueEl.onclick = null;
        prologueEl.classList.add('hidden');
        if (callback) callback();
        return;
    }

    const textEl = document.getElementById('prologue-text');
    textEl.style.opacity = '0';
    setTimeout(() => {
        textEl.innerText = prologueLines[prologueIndex];
        textEl.style.transition = 'opacity 0.6s ease-in-out';
        textEl.style.opacity = '1';
        prologueIndex++;
    }, 150);
}

function loadStoryStage() {
    const data = STORY_DATA[currentStoryStep];
    if (!data) return;
    game.p2Char = data.enemy;
    game.selectedStage = data.stage;
    game.p1Rounds = 0;
    game.p2Rounds = 0;
    document.getElementById('main-menu').classList.add('hidden');

    if (data.stageNum === 1) {
        startPrologue(() => {
            playDialogSequence(data.preDialog, () => {
                game.startBattle();
            });
        });
    } else {
        playDialogSequence(data.preDialog, () => {
            game.startBattle();
        });
    }
}
let endingTimer = null;

let endingAnimId = null;

function startEndingRoll() {
    const endingEl = document.getElementById('story-ending');
    const rollEl = document.getElementById('ending-roll-content');
    if (!endingEl || !rollEl) {
        showMainMenu();
        return;
    }

    // 会話画面・HUD・ポーズボタンを確実にすべて隠す
    const dialogEl = document.getElementById('story-dialog');
    if (dialogEl) dialogEl.classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('pause-btn').classList.add('hidden');
    const tc = document.getElementById('touch-controls');
    if (tc) tc.classList.add('hidden');

    // エンディングBGM再生
    sound._playFile('burning heart.mp3', 0.45);

    endingEl.classList.remove('hidden');

    // 画面の真下（コンテナの高さ分）からスタート
    const containerHeight = endingEl.clientHeight || 720;
    let currentY = containerHeight;
    rollEl.style.transform = `translate(-50%, ${currentY}px)`;

    // ★ここで流れるスピードを調整（小さいほどゆっくり：1.0〜1.5くらいがおすすめ）
    const scrollSpeed = 0.4;
    const lastBlock = rollEl.lastElementChild || rollEl;

    if (endingAnimId) cancelAnimationFrame(endingAnimId);

    const step = () => {
        currentY -= scrollSpeed;
        rollEl.style.transform = `translate(-50%, ${currentY}px)`;

        // 一番最後の文字ブロックの下端（bottom）が画面の一番上（top）を通り過ぎた瞬間に即終了！
        const endingRect = endingEl.getBoundingClientRect();
        const lastRect = lastBlock.getBoundingClientRect();

        if (lastRect.bottom < endingRect.top) {
            finishEndingRoll();
            return;
        }
        endingAnimId = requestAnimationFrame(step);
    };
    endingAnimId = requestAnimationFrame(step);
}

function finishEndingRoll() {
    if (endingAnimId) {
        cancelAnimationFrame(endingAnimId);
        endingAnimId = null;
    }
    const endingEl = document.getElementById('story-ending');
    if (endingEl) endingEl.classList.add('hidden');

    showMainMenu();
}
// メニューBGM切り替えボタン用
function toggleMenuBGM() {
    sound.init();
    const label = sound.cycleMenuBGM();
    const btn = document.getElementById('menu-bgm-btn');
    if (btn) btn.innerText = `🎵 メニューBGM: ${label}`;
}

// ステージ選択画面の対戦BGM切り替えボタン用
function toggleBattleBGM() {
    sound.init();
    const label = sound.cycleBattleBGM();
    const btn = document.getElementById('battle-bgm-btn');
    if (btn) btn.innerText = `🎵 対戦BGM: ${label}`;
}

// 画面のどこかを最初にタップ・クリックしたらメニューBGMを自動開始
window.addEventListener('pointerdown', () => {
    sound.init();
}, { once: true });

document.getElementById('story-dialog').addEventListener('click', () => {
    showNextDialogLine();
});
// メニュー画面で「R」キーを押すと閻魔大王の解禁状態をリセット（確認ダイアログ付き）
window.addEventListener('keydown', (e) => {
    if (game && game.gameState === 'MENU' && e.code === 'KeyR') {
        if (confirm('閻魔大王と「魔法大戦」の解禁状態をリセットしますか？')) {
            localStorage.removeItem('enma_bgm_unlocked');
            localStorage.setItem('cleared_story_stage', '9');
            const chars = JSON.parse(localStorage.getItem('unlocked_characters') || '[]').filter(c => c !== 'ENMA');
            localStorage.setItem('unlocked_characters', JSON.stringify(chars));
            alert('リセットしました！');
            location.reload();
        }
    }
});
// デバッグ用：メニュー画面で「E」キーを押すとエンドロールを即テスト再生
window.addEventListener('keydown', (e) => {
    if (game && game.gameState === 'MENU' && e.code === 'KeyE') {
        document.getElementById('main-menu').classList.add('hidden');
        startEndingRoll();
    }
});