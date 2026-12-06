/* --- 英傑データ定義 --- */
const CHARACTER_DATA = {
    MOMOTARO: {
        name: "桃太郎",
        title: "日本一の剣士",
        color: "#ff5533",
        secColor: "#facc15",
        hp: 1500,
        speed: 6.5,
        power: 0.95,
        specialName: "桃炎波",
        superName: "奥義 桃華一閃"
    },
    KAGUYA: {
        name: "かぐや姫",
        title: "月の姫君",
        color: "#ec4899",
        secColor: "#38bdf8",
        hp: 1350,
        speed: 9.0,
        power: 0.9,
        specialName: "竹林月光弾",
        superName: "奥義 月華天光"
    },
    KINTARO: {
        name: "金太郎",
        title: "足柄山の怪力",
        color: "#f59e0b",
        secColor: "#10b981",
        hp: 1700,
        speed: 4.5,
        power: 1.1,
        specialName: "震地まさかり",
        superName: "奥義 雷神狂斧"
    },
    AKAONI: {
        name: "赤鬼",
        title: "鬼ヶ島の頭領",
        color: "#ef4444",
        secColor: "#facc15",
        hp: 1350,
        speed: 5.5,
        power: 1.0,
        specialName: "鬼火金棒撃",
        superName: "奥義 地獄鉄槌"
    },
    HANASAKA: {
        name: "花咲かじいさん",
        title: "枯木咲かせし翁",
        color: "#f472b6",
        secColor: "#fef08a",
        hp: 1300,
        speed: 4.2,
        power: 0.9,
        specialName: "灰吹雪",
        superName: "奥義 ここほれワンワン"
    },
    OTOHIME: {
        name: "乙姫",
        title: "竜宮城の主",
        color: "#14b8a6",
        secColor: "#f43f5e",
        hp: 1300,
        speed: 5.8,
        power: 0.87,
        specialName: "海の踊り子",
        superName: "奥義 竜宮老いの白煙"
    },
    YUKIONNA: {
        name: "雪女",
        title: "銀世界の妖精",
        color: "#38bdf8",
        secColor: "#ffffff",
        hp: 1400,
        speed: 5.3,
        power: 0.93,
        specialName: "氷柱落とし",
        superName: "奥義 氷華凍結陣"
    },
    TENGU: {
        name: "鞍馬天狗",
        title: "霊山の疾風",
        color: "#10b981",
        secColor: "#facc15",
        hp: 1450,
        speed: 8.5,
        power: 1.0,
        specialName: "葉団扇大風",
        superName: "奥義 鞍馬大天狗嵐"
    },
    KASA_JIZO: {
        name: "笠地蔵",
        title: "恩返しの守護神",
        color: "#94a3b8",
        secColor: "#fef08a",
        hp: 1800,
        speed: 3.5,
        power: 1.18,
        specialName: "恩返し岩石",
        superName: "奥義 六地蔵降臨"
    },
    ENMA: {
        name: "閻魔大王",
        title: "冥府の絶対審判者",
        color: "#8b5cf6",
        secColor: "#ef4444",
        hp: 1650,
        speed: 5.0,
        power: 1.15,
        specialName: "業火審判",
        superName: "奥義 冥府閻魔帳"
    }
};

const CHAR_ICONS = {
    '桃太郎': '🍑',
    '赤鬼': '👹',
    '金太郎': '🪓',
    'かぐや姫': '🌙',
    '花咲かじいさん': '🌸',
    '乙姫': '👝',
    '雪女': '❄️',
    '鞍馬天狗': '👺',
    '笠地蔵': '👒',
    '閻魔大王': '👑'
};

const DEFAULT_UNLOCKED = ['MOMOTARO'];

function getUnlockedCharacters() {
    const data = localStorage.getItem('unlocked_fighters');
    const unlocked = data ? JSON.parse(data) : [...DEFAULT_UNLOCKED];
    if (getClearedStoryStage() > STORY_DATA.length && !unlocked.includes('ENMA')) {
        unlocked.push('ENMA');
        localStorage.setItem('unlocked_fighters', JSON.stringify(unlocked));
    }
    return unlocked;
}

function unlockCharacter(charKey) {
    const unlocked = getUnlockedCharacters();
    if (!unlocked.includes(charKey)) {
        unlocked.push(charKey);
        localStorage.setItem('unlocked_fighters', JSON.stringify(unlocked));
    }
}

function getClearedStoryStage() {
    const stage = localStorage.getItem('cleared_story_stage');
    return stage ? parseInt(stage, 10) : 1;
}

function updateStoryProgress(clearedStageNum) {
    const current = getClearedStoryStage();
    if (clearedStageNum + 1 > current) {
        localStorage.setItem('cleared_story_stage', clearedStageNum + 1);
    }
}

function updateCharSelectUI() {
    const unlocked = getUnlockedCharacters();
    const allChars = ['MOMOTARO', 'KAGUYA', 'KINTARO', 'AKAONI', 'HANASAKA', 'OTOHIME', 'YUKIONNA', 'TENGU', 'KASA_JIZO', 'ENMA'];

    allChars.forEach(charKey => {
        const cardEl = document.getElementById(`char-card-${charKey}`);
        if (!cardEl) return;

        let lockEl = document.getElementById(`lock-overlay-${charKey}`);
        
        if (!unlocked.includes(charKey)) {
            if (!lockEl) {
                lockEl = document.createElement('div');
                lockEl.id = `lock-overlay-${charKey}`;
                lockEl.className = 'absolute inset-0 bg-black/85 rounded-2xl flex flex-col items-center justify-center text-center p-2 z-10 pointer-events-auto';
                lockEl.innerHTML = `
                    <span class="text-3xl">🔒</span>
                    <span class="text-xs text-amber-400 font-bold mt-1">LOCKED</span>
                    <span class="text-[10px] text-gray-400">物語で解放</span>
                `;
                cardEl.appendChild(lockEl);
            }
            lockEl.classList.remove('hidden');
            cardEl.style.pointerEvents = 'none';
        } else {
            if (lockEl) lockEl.classList.add('hidden');
            cardEl.style.pointerEvents = 'auto';
        }
    });
}

const STORY_DATA = [
    {
        stageNum: 1,
        enemy: 'AKAONI',
        stage: 'ONIGASHIMA',
        unlockOnClear: 'AKAONI',
        preDialog: [
            { speaker: '桃太郎', text: '赤鬼！目を覚ましてくれ！' },
            { speaker: '赤鬼', text: 'グオオ…閻魔大王様の命により…全てを滅ぼす…！' },
            { speaker: '桃太郎', text: 'クソ、、、こうなったら力ずくでも止めてやる！' }
        ],
        postDialog: [
            { speaker: '赤鬼', text: 'ハッ…俺は一体何を…？すまん桃太郎、閻魔に操られていた…！' },
            { speaker: '桃太郎', text: '無事でよかった。一緒に行こう！' }
        ]
    },
    {
        stageNum: 2,
        enemy: 'KINTARO',
        stage: 'OMUSUBI_YAMA',
        unlockOnClear: 'KINTARO',
        preDialog: [
            { speaker: '桃太郎', text: '金太郎…！ここはお前の山ではないぞ！' },
            { speaker: '金太郎', text: '足柄山以外の山は全部壊してやるぅ、、、' },
            { speaker: '赤鬼', text: '何を言っているんだ？' }
        ],
        postDialog: [
            { speaker: '金太郎', text: 'ふぅ…冷静に考えて、足柄山以外の山も必要だな、、、' },
            { speaker: '赤鬼', text: '......何を言っているんだ？' }
        ]
    },
    {
        stageNum: 3,
        enemy: 'KAGUYA',
        stage: 'BAMBOO_MOON',
        unlockOnClear: 'KAGUYA',
        preDialog: [
            { speaker: '桃太郎', text: 'かぐや姫！僕と、、、結婚してください！' },
            { speaker: '赤鬼', text: '言ってる場合か！' },
            { speaker: 'かぐや姫', text: '月のエネルギーを閻魔様に…邪魔をするな！' }
        ],
        postDialog: [
            { speaker: 'かぐや姫', text: 'あら…私、恐ろしい夢を見ていたみたい。助けてくれてありがとう。' },
            { speaker: '桃太郎', text: 'あの、結婚は、、、？' },
            { speaker: 'かぐや姫', text: 'あなたが入っていた桃を持ってきてくれたら考えてあげるわ。' }
        ]
    },
    {
        stageNum: 4,
        enemy: 'HANASAKA',
        stage: 'WARASHIBE',
        unlockOnClear: 'HANASAKA',
        preDialog: [
            { speaker: '金太郎', text: '花咲かじいさん！ポチはそんなこと望んでないぞ！' },
            { speaker: '花咲かじいさん', text: '枯木に毒の花を咲かせ…世界を染め上げてくれるわ！' }
        ],
        postDialog: [
            { speaker: '花咲かじいさん', text: 'おお、すまんかったのう…ポチと一緒に応援させてもらうぞ！' },
            { speaker: 'かぐや姫', text: 'おじいちゃん、怪我には気をつけてね。' },
            { speaker: '花咲かじいさん', text: 'おお、美しい姫君じゃ。結婚してくれるか？' },
            { speaker: '金太郎', text: 'あんた既婚だろ？' }
        ]
    },
    {
        stageNum: 5,
        enemy: 'OTOHIME',
        stage: 'RYUGU_JO',
        unlockOnClear: 'OTOHIME',
        preDialog: [
            { speaker: '桃太郎', text: '竜宮城の乙姫様！' },
            { speaker: '乙姫', text: '竜宮城の秘宝も全て閻魔様のもの…あなたも玉手箱の煙で老いなさい！' },
            { speaker: '桃太郎', text: 'そんなことより交通費渡せぇ！' },
            { speaker: '花咲かじいさん', text: '溺れかけたわい。' }
        ],
        postDialog: [
            { speaker: '乙姫', text: 'まあ、私としたことが…わたくしの海の力、閻魔打倒に役立てなさい！' },
            { speaker: '桃太郎', text: 'お腹が空きました。' },
            { speaker: '乙姫', text: '...そういうことじゃないわ' }
        ]
    },
    {
        stageNum: 6,
        enemy: 'YUKIONNA',
        stage: 'MOUNT_FUJI',
        unlockOnClear: 'YUKIONNA',
        preDialog: [
            { speaker: '金太郎', text: '雪女！俺の山頂で何をしている！' },
            { speaker: '雪女', text: '世界を永久の凍土に変え…閻魔様に捧げる…！' },
            { speaker: '赤鬼', text: '金太郎。お前の山ではないぞ。' }
        ],
        postDialog: [
            { speaker: '雪女', text: '目が覚めたわ。お返しに、力をお貸しするわよ。' },
            { speaker: 'かぐや姫', text: 'あら、これで冷房はいらないようね。' },
            { speaker: '雪女', text: 'あら、話し方真似しないでもらえる？' },
            { speaker: '乙姫', text: 'あなた達、キャラ被ってるわね。' },
            { speaker: '金太郎', text: 'あんたもじゃないか？' }
        ]
    },
    {
        stageNum: 7,
        enemy: 'TENGU',
        stage: 'GOJO_OHASHI',
        unlockOnClear: 'TENGU',
        preDialog: [
            { speaker: '赤鬼', text: '鞍馬天狗！流石に暴れすぎだ！' },
            { speaker: '鞍馬天狗', text: '我が天狗の風を以て…閻魔様の敵を吹き飛ばす！' }
        ],
        postDialog: [
            { speaker: '鞍馬天狗', text: 'ハッ、、、わしは何を、、、' },
            { speaker: '乙姫', text: '目を覚ましたようね。' },
            { speaker: '雪女', text: '大丈夫かしら？' },
            { speaker: 'かぐや姫', text: 'もう暴れないでちょうだいよ。' },
            { speaker: '鞍馬天狗', text: 'ギャルゲー？' }
        ]
    },
    {
        stageNum: 8,
        enemy: 'KASA_JIZO',
        stage: 'TANUKI_YASHIKI',
        unlockOnClear: 'KASA_JIZO',
        preDialog: [
            { speaker: '金太郎', text: '笠地蔵様まで洗脳するとは…許さん！' },
            { speaker: '桃太郎', text: 'というか閻魔の洗脳、地味に強いな' },
            { speaker: '笠地蔵', text: '恩返しではなく…閻魔様への忠誠を…！' },
            { speaker: '桃太郎', text: '地蔵が喋ったーー！！！' }
        ],
        postDialog: [
            { speaker: '笠地蔵', text: '温かい心を取り戻したぞ…さあ、皆で賽の河原へ向かうのだ！' },
            { speaker: '金太郎', text: '地蔵が喋ったーー！！！' },
            { speaker: '赤鬼', text: '金太郎。それさっきもやった。' }
        ]
    },
    {
        stageNum: 9,
        enemy: 'ENMA',
        stage: 'SAINO_KAWARA',
        unlockOnClear: 'ENMA',
        preDialog: [
            { speaker: '閻魔大王', text: 'よくぞここまで辿り着いたな、桃太郎。だが昔話の世界は我が冥府となる！' },
            { speaker: '桃太郎', text: '仲間を操り、世界を混沌に落としめた罪…許さん！全員の力で打ち破る！' }
        ],
        postDialog: [
            { speaker: '閻魔大王', text: 'グヌヌ…見事だ…世界の平穏はお前のものだ…' },
            { speaker: '桃太郎', text: 'みんな！平和を取り戻したぞ！' }
        ]
    }
];