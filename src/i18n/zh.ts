/**
 * zh.ts —— 中文字典（R6），与 en.ts 同构（类型 StringsDict 强制对齐）。
 *
 * 译文来源（不生造，优先级从高到低）：
 *  [名] ww 定名表 03-reference-inputs/m45_en_names.txt（专有名词/常用按钮逐字）
 *  [需] docs/REQUIREMENTS.md（G1–G6 线框原文、§5.04、家长站四问原文）
 *  [图] Figma 流程原文 docs/figma/boardgame_flow_493-2.reference.tsx.txt
 *  [填] 无现成出处时由 PM 按同一口吻直译 —— 逐条列在 I18N_R6.md，
 *       等 ww / 业主校订。
 * 禁用词与英文版一致：不出现排名/分数/淘汰类字样。
 */
import type { StringsDict } from './types';

export const zhStrings: StringsDict = {
  title: '一起去买菜',

  board: {
    resetView: '回默认视角',
  },

  /* 开场（消息减负审计 A4/A6：tagline 与 startHint 已删） */
  intro: {
    startButton: '开始',
    todoHint: '完整玩法马上就来',
    statCards: {
      startCoins: { label: '每人起始', suffix: '币' },
      recipeTotal: { label: '每张菜谱总价', suffix: '币' },
      busFee: { label: '公交费', suffix: '币' },
      freeCoins: { label: '自由安排的钱', suffix: '币' },
    },
    demoOptions: [
      { keyHint: '1', label: '买下' },
      { keyHint: '2', label: '先等等' },
      { keyHint: '3', label: '跳过' },
    ],
  },

  buttons: {
    next: '下一步',
    ok: '好的',
    buy: '买下',
    hold: '先等等',
    skip: '跳过',
    done: '走完这一站',
    agree: '好呀',
    decline: '不用了',
    help: '求助牌',
    replay: '再玩一局',
  },

  hud: {
    /* lapLabel 已删（审计 B3） */
    lapOf: '第 {lap} 圈 / 共 {laps} 圈',
    /* stationLabel 已删（审计 B3） */
    /* R2-6：市场站浮签站名定稿（stationName 通用名是「菜市场摊位」，浮签用「菜市场」） */
    marketTitle: '菜市场',
    orderLabel: '顺序：',
    wallet: '我的钱包',
    basket: '我的篮子',
    holdClip: '先等等',
    busDebt: '待付夹',
    empty: '空',
    coin: '币',
    /* lapCompact 已删（审计 B5） */
    botChip: '{name}，{n} 币 — 点开看详情',
    walletWithCoins: '我的钱包，{n} 币',
    /* R10D：HUD 图形进度簇（圈点 + 站点格）与「下一位」的无障碍名 */
    progressLabel: '第 {lap} 圈，走到第 {n} 站',
    nextUp: '下一位',
    recipeStrip: '菜谱进度',
    /* R10E：角色高光卡（ProfileCard）状态点 / 底行标签 / 物件可点名 */
    spotlightActing: '在行动',
    spotlightWaiting: '等着',
    spotlightBasket: '看看篮子',
    spotlightCoins: '币',
    spotlightMissing: '还差 {n} 样',
    meCard: '我的卡',
    /* R10E：卡夹/代币物件的读屏名（图形只认形状，名字走 aria） */
    holdClipAria: '先等等夹：{item}',
    busDebtAria: '待付夹：{n} 币',
  },

  game: {
    /* townAlt 已删（审计 B2）；botTurn 已删（审计 B3） */
    pawnAt: '在「{name}」',
    yourTurn: '轮到你了',
    thinking: '嗯…',
    enterStation: '进去看看',
    /* enterStationKbd 已删（审计 C6） */
    enterStationHint: '进入这一站（Enter / 空格）',
    myCoins: '我的钱：{n} 币',
    botCoins: '钱：{n} 币',
    bought: '已买',
    walletTitle: '钱包和菜谱',
    /* walletHint 已删（审计 E5） */
    freeCoins: '还能自由花 {n} 币',
    debtLeft: '还欠车费：{n} 币',
  },

  screens: {
    chooseTitle: '你想当谁？',
    /* chooseHint 已删（审计 A9） */
    basketTitle: '我的篮子',
    basketNext: '再走一圈！',
    others: '小伙伴的篮子',
    collected: '我买到的菜',
    extrasLabel: '赠品菜：',
    temptationsLabel: '小玩意：',
    progress: '进度 {a}/{b}',
    feastTitle: '一起开饭',
    feastNext: '我最棒的决定',
    reflectionTitle: '哪个决定让你最开心？',
    waitingBots: '等小伙伴说完…',
  },

  actions: {
    enter: '进去看看',
    ok: '好的',
    drawRecipe: '抽菜谱卡',
    buy: '买下{item}',
    hold: '{item}：先等等',
    holdBuy: '买下{item}',
    holdDrop: '不买{item}了',
    endTurn: '走完这一站',
    swap: '拿我的{give}换{name}的{want}',
    yes: '好呀',
    no: '不用了',
    payBus: '投 {n} 币',
    busDebt: '记待付夹',
    busFreeDone: '有车票了',
    sayIt: '说出来',
    storeBuy: '买下{item}',
    chooseChar: '选{name}',
    restart: '再玩一局',
    demoJump: '跳到某一站',
    demoPersonality: '换电脑性格',
    setFlag: '开关',
    close: '关闭',
    noRecipe: '还没有菜谱',
  },

  help: {
    title: '小提示',
    gentleAdvice: '先买菜谱上的菜，再看小玩意。',
    stationTips: {
      drawTask: '记住菜谱上要买的菜。',
      market: '先看菜谱缺什么，再买。每次最多买 2 张卡。',
      partner: '把多出来的菜和小伙伴交换。不能送钱。',
      bus: '坐车大家都要付钱，一开始就说好啦！',
      event: '想一想：花 1 个币，还是等一等？',
      parent: '把币的用处说清楚，就能得到帮助。',
      store: '缺的菜这里都有，每样贵 1 币。',
      cook: '把你的菜放进盘子里。',
    },
  },

  /* 新手指南（消息减负审计 §4：开局弹一次 + 右上角重开，共 4 页；
     每页一个大视觉 + 最多一句短句；步点不带文字标签） */
  guide: {
    open: '指南',
    title: '指南',
    back: '上一步',
    next: '下一步',
    done: '出发啦',
    jobTitle: '你的任务',
    jobLine: '照着菜谱，把要买的菜买齐。',
    buyTitle: '点卡买菜',
    buyLine: '先点一张卡，再点买下。',
    coinsTitle: '看好金币',
    coinsLine: '金币条会帮你算账。',
    marksTitle: '卡上记号',
    marksLine: '🥕 是菜，⭐ 是好玩的东西。',
  },

  bus: {
    /* announced 已删（审计 D4） */
    paidDebt: '先把车费付上啦！',
  },

  panel: {
    /* R2-6（ww 定稿）：卡扇下方唯一一句说明（原长句+教练句已撤） */
    /* stallIntro 已删（审计 C7） */
    /* R10D：第 2 圈起说明收成短句；第 3 圈整句撤掉 */
    stallIntroShort: '点卡，再选怎么做',
    selected: '选中：{item} {n} 币',
    selectedMark: '选中：',
    afterBuy: '买完还剩 {n} 币',
    noCoins: '币不够了',
    buysLeft: '这里还能买 {n} 样',
    buysLeftShort: '还能买 {n} 样',
    /* R2-10：已买卡的角标（不整张变灰） */
    boughtBadge: '已买',
    buyPriced: '买下（{n} 币）',
    skipCard: '跳过',
    endTurn: '走完这一站',
    holdClipLine: '你的先等等夹里：{item}（{n} 币）',
    holdBuyPrice: '按原价买下',
    holdDropBtn: '不要了',
    tagNeeded: '菜谱里有',
    tagIngredient: '食材',
    tagTemptation: '诱惑',
    /* R6：第一次进市场时提示条播一遍类别记号的意思（仅一次） */
    /* iconsIntro 已删（审计 B10） */
    /* R6：锁记号的读屏名（暂时拿不到的卡） */
    lockedLabel: '暂时拿不到',
    /* keyHelp 已删（审计 C5）；lookTitle 已删（审计 D7） */
    recipeMissing: '还缺：{items}',
    recipeDone: '菜都买齐啦！',
    busTicket: '车票',
    storeIntro: '缺的菜这里都有！不过每样贵 1 币。',
    /* R10D：第 2 圈短句版 */
    storeIntroShort: '这里都有，每样贵 1 币',
    storeMissing: '我还缺',
    storeAll: '别的菜',
    storeMore: '看看别的菜',
    storeHoldLine: '先等等夹：{item}（{n} 币）',
    /* cookPut 已删（审计 D13） */
    /* R10E：弹出时刻——菜谱卡点按提示 + 成品出锅提示 */
    pocketRecipe: '收进篮子',
    dishReady: '菜出锅啦！',
    coachLine: '先买菜！我还缺 {items}',
  },

  /* 后悔窗口（R10C）：钱/答案到账前的撤销片 */
  regret: {
    undo: '哎呀，撤回',
  },

  /* 金币条（新加坡条形图）：菜谱还差 / 车费 / 自由花 三段 */
  coinbar: {
    recipe: '买菜的钱',
    bus: '车费',
    free: '多出来的',
    math: '{a} − {b} → {c}',
  },

  /* bot 心里话字符串已删（消息减负审计 B11） */

  bubble: {
    swapAsk: '「我的{give}换你的{want}，好吗？」',
    inviteAsk: '「{name}，一起来吗？」',
    /* note 已删（审计 C3） */
    fromSuffix: ' · 伙伴站',
    /* 等真人回应提议时浮签卡的完整提议句（团队第 2 轮 ww 定稿）：
       写清谁想用哪件（give=对方的）换你的哪件（want=你的） */
    proposalSwap: '{name}：「我的{give}换你的{want}，好不好？」',
    proposalInvite: '{name}：「一起买{item}吗？」',
    /* 浮签卡上的两个药丸按钮 */
    proposalYes: '好呀',
    proposalNo: '不用了',
  },

  speech: {
    speak: '朗读',
  },

  partner: {
    inviteCount: '{a}/{b}',
    inviteAvatars: '👦👧',
    inviteEach: '每人 {n} 币',
    inviteDone: '一起买成功啦！',
    inviteMiss: '自己买也可以',
    myExtras: '我多出来的菜',
    noExtras: '还没有多出来的菜',
    theirExtras: '小伙伴多出来的菜',
    swapHint: '先点我多出来的菜，再点你想换的菜',
    swapPicked: '拿我的{give}换{name}的{want}',
    swapConfirm: '发出交换',
    /* noSwap 已删（审计 D3） */
  },

  event: {
    spinLabel: '天气转盘',
    spunTo: '是{name}！',
    choose: '你想怎么做？',
    deckHint: '点一下，翻开看看',
    /* R10D：花钱卡上的余款预告 + 打出后、弹窗关闭前的后果回声 */
    spendPreview: '花 {p} 币 · 还剩 {n} 币',
    echoSpendOk: '花了 {p} 币，买菜的钱还够！',
    echoSpendGap: '哎呀，买菜还差 {n} 币了',
    echoFree: '一个币都没花，留着买菜！',
    /* R10E：天气/故事卡时刻——大卡下面的点按提示与故事卡收卡的无障碍名 */
    cardTap: '点一下，继续',
    storyDone: '看好了',
  },

  parent: {
    alreadyUsed: '这一局已经用过了',
    useNow: '现在用',
    useLater: '这次先不用',
    oncePerGame: '每人每局 1 次',
    questionOf: '问题 {a}/{b}',
    pickHint: '可以直接说，也可以点图选：',
    typePlaceholder: '写下你的回答',
    sendText: '说好了',
    /* R10D：语音钮改诚实「听一听问题」——朗读当前问题并指向图卡 */
    hearQ: '听一听问题',
    clearedMark: '✓ 说清楚了',
    settleGo: '继续回答',
    /* 交互审 U7（与 en 同步）：结算钮只留命令，+1 币事实平铺一行 */
    settleBtn: '就这样',
    settleFact: '停下来可以拿 1 币。',
    statusLive: '真对话',
    statusOffline: '离线脚本',
    ruleNote: '说清钱拿来干嘛 → 1 币；再说说下次的打算 → 2 币',
    /* R10C：对话优先——家长形象名 + 示范对话 + 句首启口片 */
    parentName: 'AI 家长',
    echoLine: '{item} ✓ 说清楚了',
    /* demoTag/demoTip/demoSkip 已删（审计 E2） */
    /* R14 家长站：说话/打字两种模式 + 挂电话 */
    modeLabel: '怎么回答',
    modeVoice: '说话',
    modeType: '打字',
    micStart: '点一下，开始说',
    micListening: '我在听…说完点一下',
    micDenied: '麦克风用不了，换成打字吧',
    micNoSpeech: '没听清，再说一次？',
    micNetwork: '语音连不上，换成打字吧',
    parentTalking: '爸爸妈妈在说话…',
    hangUp: '说完啦，再见',
    starters: ['我想买…', '我还差…', '下次我先…'],
  },

  feast: {
    title: '一起开饭',
    /* subtitle 已删（审计 E8） */
    plateFull: '完整的菜',
    plateSimple: '简单的菜',
    plateShadow: '下次补上',
    noteFull: '买齐了',
    noteSimple: '差 {n} 样',
    noteShadow: '下次一定买齐！',
    ledgerBtn: '我的钱',
    ledgerBack: '回到桌边',
    toReflection: '我最棒的决定',
  },

  ledger: {
    title: '看看钱花到哪了',
    start: '开局 {n} 币',
    left: '还剩 {n} 币',
    debtLeft: '还欠 {n} 币车费',
    groupTotal: '一共 {n} 币',
    lapTag: '第 {n} 圈',
    groups: {
      ingredient: '菜',
      temptation: '诱惑品',
      bus: '车费',
      event: '意外',
      gain: '帮忙和好运',
    },
  },

  demo: {
    title: '演示控制',
    jumpTitle: '跳到某一站',
    lapShort: '第 {n} 圈',
    stationShort: '第 {n} 站',
    jump: '跳转',
    restart: '重新开始',
    fast: '快速模式',
    on: '开',
    off: '关',
    personalityTitle: '电脑性格',
    spendAll: '演示：花掉多余的币',
    spendAllHint: '在菜市场一直买到币不多，再去公交站（演示待付夹）',
    close: '收起演示条',
  },

  rotate: {
    hint: '把手机横过来',
  },

  reflection: {
    prompt: '哪个决定让你最开心？',
    placeholder: '写一句话',
    writeOwn: '自己写…',
    waitingBots: '等小伙伴说完…',
    everyoneSaid: '大家都说完啦',
    /* R10C：选项按她今天真做到的事排前 + 小标，提示句引导挑真的那件 */
    /* personalHint 已删（审计 E12） */
    didIt: '做到了',
    /* R10D：第 3 圈菜谱已买齐的孩子——问句换成向前看的一句 */
    forwardPrompt: '下次去买菜，你会先做哪一步？',
  },

  log: {
    drewRecipe: '{name}抽到了菜谱「{item}」',
    lookRecipe: '{name}看了一眼菜谱',
    bought: '{name}买了{item}',
    held: '{name}把{item}放进先等等夹',
    holdBought: '{name}按原价买下{item}',
    holdDropped: '{name}不要{item}了',
    busPaid: '{name}付了 {n} 币车费',
    busDebt: '{name}还差 {n} 币车费 — 记进待付夹',
    busFree: '{name}已经有车票了',
    debtPaid: '{name}先付了 {n} 币车费',
    eventCard: '{name}转到{weather}：「{item}」',
    eventChoice: '{name}：{item}',
    inviteCard: '邀请卡：{item}',
    inviteJoin: '{name}加入了一起买',
    invitePass: '{name}没有参加一起买',
    inviteDone: '一起买成功！大家都拿到了{item}',
    inviteFail: '人数不够 — 币退回来了',
    inviteRefund: '{name}拿回 {n} 币',
    swapDone: '{name}和{item}换了菜',
    swapNo: '{item}没有和{name}交换',
    parentVisit: '{name}去找家长聊了聊',
    parentSkip: '{name}这次先不用',
    parentUsed: '{name}这一局已经用过了',
    storeBought: '{name}在小卖部买了{item}',
    cooked: '{name}把菜放进了盘子',
    reflection: '{name}：{item}',
  },
};
