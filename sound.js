/* --- Web Audio API & HTML5 Audio 音響エンジン --- */
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.currentAudio = null;
        this.activeAudios = []; // 生成した全Audioを管理（二重・全部再生の完全防止）
        this.currentType = 'MENU'; // 'MENU' | 'BATTLE'
        this.isEnmaBossFight = false;

        // 選択中のBGM ('random' または 'bgm1', 'bgm2', 'bgm3', 'bgm_enma')
        this.selectedMenuBGM = 'random';
        this.selectedBattleBGM = 'random';

        // 曲リスト定義
        this.tracks = [
            { id: 'bgm1', name: 'bravery heart', file: 'bravery heart.mp3', bossOnly: false },
            { id: 'bgm2', name: '戦術的構想', file: '戦術的構想.mp3', bossOnly: false },
            { id: 'bgm3', name: '駆け抜ける戦場の嵐', file: '駆け抜ける戦場の嵐.mp3', bossOnly: false },
            { id: 'bgm_enma', name: '魔法大戦', file: '魔法大戦.mp3', bossOnly: true }
        ];
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        // 初回操作時にBGMがまだ鳴っていなければ再生開始
        if (this.enabled && (!this.currentAudio || this.currentAudio.paused)) {
            if (this.currentType === 'BATTLE') {
                this.playBattleBGM(this.isEnmaBossFight);
            } else {
                this.playMenuBGM();
            }
        }
    }

    // 閻魔大王を倒したことがあるか判定
    isEnmaUnlocked() {
        if (localStorage.getItem('enma_bgm_unlocked') === 'true') return true;
        // すでにストーリー全章（第9章以上）クリア済みなら自動解禁
        const cleared = parseInt(localStorage.getItem('cleared_story_stage') || '1', 10);
        return cleared > 9;
    }

    unlockEnmaBGM() {
        localStorage.setItem('enma_bgm_unlocked', 'true');
    }

    // 現在選べる曲一覧を取得
    getAvailableTracks() {
        const unlocked = this.isEnmaUnlocked();
        return this.tracks.filter(t => !t.bossOnly || unlocked);
    }

    // メニューBGMの切り替え（ボタンクリック用）
    cycleMenuBGM() {
        const list = ['random', ...this.getAvailableTracks().map(t => t.id)];
        const idx = list.indexOf(this.selectedMenuBGM);
        this.selectedMenuBGM = list[(idx + 1) % list.length];
        this.playMenuBGM(true);
        return this.getBGMDisplayName(this.selectedMenuBGM);
    }

    // バトルBGMの切り替え（ステージ選択画面のボタン用）
    cycleBattleBGM() {
        const list = ['random', ...this.getAvailableTracks().map(t => t.id)];
        const idx = list.indexOf(this.selectedBattleBGM);
        this.selectedBattleBGM = list[(idx + 1) % list.length];
        // 選んだ曲をその場で試聴再生
        this.playBattleBGM(false, true);
        return this.getBGMDisplayName(this.selectedBattleBGM);
    }

    getBGMDisplayName(id) {
        if (id === 'random') return 'ランダム';
        const track = this.tracks.find(t => t.id === id);
        return track ? track.name : 'ランダム';
    }

    _playFile(filePath, volume = 0.45) {
        if (!this.enabled) return;

        // すでに同じ曲が正常に再生中なら途切れさせない
        if (this.currentAudio && this.currentAudio.dataset.file === filePath && !this.currentAudio.paused) {
            return;
        }

        // 新しい曲を鳴らす前に、鳴っているすべてのAudioを完全に止める
        this.stopBGM();

        const audio = new Audio(filePath);
        audio.dataset.file = filePath;
        audio.loop = true;
        audio.volume = volume;

        this.currentAudio = audio;
        this.activeAudios.push(audio);

        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(() => {
                // ブラウザの自動再生制限でブロックされた場合は掃除して次のクリックで鳴らす
                this._removeAudioInstance(audio);
                if (this.currentAudio === audio) {
                    this.currentAudio = null;
                }
            });
        }
    }

    _removeAudioInstance(targetAudio) {
        try {
            targetAudio.pause();
            targetAudio.src = '';
        } catch (e) {}
        this.activeAudios = this.activeAudios.filter(a => a !== targetAudio);
    }

    playMenuBGM(forceRestart = false) {
        this.currentType = 'MENU';
        this.isEnmaBossFight = false;
        if (!this.enabled) return;
        if (forceRestart) this.stopBGM();

        const available = this.getAvailableTracks();
        let track = null;
        if (this.selectedMenuBGM === 'random') {
            // メニューのランダム時はボス専用曲（魔法大戦）を除外した通常曲から選ぶ
            const normalTracks = available.filter(t => !t.bossOnly);
            const pool = normalTracks.length > 0 ? normalTracks : available;
            track = pool[Math.floor(Math.random() * pool.length)];
        } else {
            track = available.find(t => t.id === this.selectedMenuBGM) || available[0];
        }
        if (track) this._playFile(track.file, 0.4);
    }

    playBattleBGM(isEnmaBoss = false, forceRestart = false) {
        this.currentType = 'BATTLE';
        this.isEnmaBossFight = isEnmaBoss;
        if (!this.enabled) return;
        if (forceRestart) this.stopBGM();

        // ストーリーの閻魔大王戦だけは専用曲固定！
        if (isEnmaBoss) {
            this._playFile('魔法大戦.mp3', 0.5);
            return;
        }

        const available = this.getAvailableTracks();
        let track = null;
        if (this.selectedBattleBGM === 'random') {
            track = available[Math.floor(Math.random() * available.length)];
        } else {
            track = available.find(t => t.id === this.selectedBattleBGM) || available[0];
        }
        if (track) this._playFile(track.file, 0.45);
    }

    // 既存コードとの互換用（game.js等から呼ばれた場合）
    startBGM() {
        if (this.currentType === 'BATTLE') {
            this.playBattleBGM(this.isEnmaBossFight);
        } else {
            this.playMenuBGM();
        }
    }

    stopBGM() {
        // 管理しているすべてのAudioインスタンスを強制停止・破棄（複数同時再生防止）
        this.activeAudios.forEach(audio => {
            try {
                audio.pause();
                audio.currentTime = 0;
                audio.src = '';
            } catch (e) {}
        });
        this.activeAudios = [];
        this.currentAudio = null;
    }

    playHit(heavy = false) {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = heavy ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(heavy ? 120 : 220, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + (heavy ? 0.25 : 0.12));

        gain.gain.setValueAtTime(0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + (heavy ? 0.25 : 0.12));

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + (heavy ? 0.25 : 0.12));
    }

    playGuard() {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.setValueAtTime(800, now + 0.05);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.1);
    }

    playFireball() {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        const bufferSize = this.ctx.sampleRate * 0.3;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.linearRampToValueAtTime(200, now + 0.3);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start(now);
    }

    playCutin() {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        
        const osc1 = this.ctx.createOscillator();
        const gain1 = this.ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(180, now);
        osc1.frequency.exponentialRampToValueAtTime(30, now + 0.9);
        gain1.gain.setValueAtTime(0.8, now);
        gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.9);

        osc1.connect(gain1);
        gain1.connect(this.ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.9);

        const osc2 = this.ctx.createOscillator();
        const gain2 = this.ctx.createGain();
        osc2.type = 'sawtooth';
        osc2.frequency.setValueAtTime(440, now);
        osc2.frequency.exponentialRampToValueAtTime(880, now + 0.3);
        gain2.gain.setValueAtTime(0.4, now);
        gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

        osc2.connect(gain2);
        gain2.connect(this.ctx.destination);
        osc2.start(now);
        osc2.stop(now + 0.3);
    }

    playSuper() {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.5);

        gain.gain.setValueAtTime(0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.6);
    }

    playKO() {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.linearRampToValueAtTime(60, now + 1.2);

        gain.gain.setValueAtTime(0.7, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 1.2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 1.2);
    }
}

const sound = new SoundEngine();