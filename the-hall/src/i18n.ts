// UI strings in Chinese and English. In-world camera metadata stays English (it is the device's UI).
import { settings } from './settings';

const S = {
  pickFuse: ['[E] PICK UP FUSE', '[E] 拾取 保险丝'],
  pickBattery: ['[E] PICK UP BATTERIES', '[E] 拾取 电池'],
  pickKeycard: ['[E] PICK UP KEYCARD', '[E] 拾取 门禁卡'],
  pickUV: ['[E] PICK UP UV LAMP', '[E] 拾取 紫外线灯'],
  pickTape: ['[E] PICK UP TAPE', '[E] 拾取 录音带'],
  readNote: ['[E] READ NOTE', '[E] 阅读 纸条'],
  vending: ['[E] YORU COLA (¥150)', '[E] 夜可乐 (¥150)'],
  breakerOnline: ['BREAKER — ONLINE', '配电箱 — 已通电'],
  insertFuse: ['[E] INSERT FUSE ({0}/3)', '[E] 插入保险丝 ({0}/3)'],
  breakerMissing: ['BREAKER PANEL — {0} FUSE(S) MISSING', '配电箱 — 缺少 {0} 枚保险丝'],
  breakerLevers: ['[E] RESET LEVERS A / B / C', '[E] 复位拉闸 A / B / C'],
  swipe: ['[E] SWIPE KEYCARD', '[E] 刷门禁卡'],
  secDenied: ['SECURITY — ACCESS DENIED (KEYCARD REQUIRED)', '警备室 — 拒绝访问（需要门禁卡）'],
  liftNoPower: ['LIFT B — NO POWER', 'B 号电梯 — 无电力'],
  keypad: ['[E] KEYPAD — STORAGE', '[E] 密码锁 — 仓库'],
  safePad: ['[E] WALL SAFE — KEYPAD', '[E] 墙内保险箱 — 密码面板'],
  padlock: ['[E] COMBINATION LOCK — LOCKER 17', '[E] 密码挂锁 — 17 号柜'],
  valve: ['[E] TURN {0} VALVE · LINE {1} BAR', '[E] 转动{0}阀门 · 管压 {1} BAR'],
  valveDone: ['SUMP DRAINED — VALVES LOCKED', '集水坑已排空 — 阀门已锁定'],
  red: ['RED', '红色'], yellow: ['YELLOW', '黄色'], blue: ['BLUE', '蓝色'],
  exClock: ['[E] EXAMINE CLOCK', '[E] 查看 挂钟'],
  exPaint: ['[E] EXAMINE GRAFFITI', '[E] 查看 涂鸦'],
  msgClock: ['The clock stopped at 2:14. The glass is cracked.', '挂钟停在 2:14。玻璃裂了。'],
  msgPaint: ['Red paint: 0 7 1 9 — "STOR."', '红漆写着：0 7 1 9 —「仓库」'],
  gotBattery: ['BATTERIES — FLASHLIGHT +40%', '电池 — 手电电量 +40%'],
  gotKeycard: ['KEYCARD — SECURITY / TANAKA K.', '门禁卡 — 警备室 / 田中 K.'],
  gotFuse: ['FUSE ACQUIRED ({0}/3)', '获得保险丝 ({0}/3)'],
  gotUV: ['UV LAMP — [Q] TOGGLE ULTRAVIOLET', '紫外线灯 — [Q] 切换紫外光'],
  gotTape: ['TAPE {0}/6 — PLAYING', '录音带 {0}/6 — 播放中'],
  uvOn: ['ULTRAVIOLET', '紫外光'],
  uvOff: ['WHITE LIGHT', '白光'],
  noUV: ['No UV lamp.', '没有紫外线灯。'],
  uvFound17: ['Hidden ink: "K.T. — LOCKER 17"', '隐藏字迹：「K.T. — 17 号柜」'],
  uvFound409: ['Hidden ink: "17 — 4 · 0 · 9"', '隐藏字迹：「17 — 4 · 0 · 9」'],
  uvFoundCab: ['Hidden ink: "RESET  C → A → B"', '隐藏字迹：「复位 C → A → B」'],
  uvFoundOther: ['Something is written here in UV ink.', '这里有用紫外墨水写的字。'],
  clueAdded: ['FIELD LOG UPDATED — [TAB]', '巡逻记录已更新 — [TAB]'],
  granted: ['ACCESS GRANTED', '验证通过'],
  safeOpen: ['SAFE UNLOCKED', '保险箱已打开'],
  lockerOpen: ['THE LOCK CLICKS OPEN', '挂锁咔哒一声开了'],
  relief: ['RELIEF VALVE BLEW — VALVES RESET', '泄压阀爆开 — 阀门已复位'],
  drained: ['13 BAR — THE SUMP IS DRAINING', '13 BAR — 集水坑开始排水'],
  tripped: ['WRONG ORDER — THE BOARD TRIPPED', '顺序错误 — 配电箱跳闸了'],
  notDrink: ['That was not a drink.', '掉出来的不是饮料。'],
  iceCold: ['Ice cold. The machine is still humming.', '冰的。机器还在嗡嗡响。'],
  another: ['Another one rolls out.', '又滚出来一罐。'],
  powerRestored: ['POWER RESTORED — LIFT B IS OPEN (JUNCTION)', '电力恢复 — B 号电梯已开启（交汇处）'],
  liftArrived: ['...the lift was already on this floor.', '……电梯本来就停在这一层。'],
  objLift: ['OBJECTIVE: REACH LIFT B — JUNCTION, END OF CORRIDOR A', '目标：前往 B 号电梯 — A 走廊尽头的交汇处'],
  objInsert: ['OBJECTIVE: INSERT FUSES AT THE BREAKER IN CORRIDOR A ({0}/3)', '目标：回到 A 走廊配电箱插入保险丝 ({0}/3)'],
  objLevers: ['OBJECTIVE: RESET THE BREAKER LEVERS IN THE RIGHT ORDER', '目标：按正确顺序复位配电箱拉闸'],
  objFind: ['OBJECTIVE: FIND 3 SPARE FUSES ({0}/3) — RESTORE THE BREAKER', '目标：找到 3 枚备用保险丝 ({0}/3) — 修复配电箱'],
  inv: ['FUSES ×{0} · INSTALLED {1}/3 · KEYCARD {2} · UV {3} · TAPES {4}/6', '保险丝 ×{0} · 已装 {1}/3 · 门禁卡 {2} · 紫外灯 {3} · 录音带 {4}/6'],
  hint: ['HINT: {0}', '提示：{0}'],
  h_note: ['read the night log on the desk in room 1', '阅读 1 号房桌上的夜班日志'],
  h_safe: ['the safe code is the time on the stopped clock', '保险箱密码就是停走挂钟上的时间'],
  h_pump: ['pump room 07 — turn the valves until the gauge reads 13', '07 号泵房 — 转动阀门让压力表指到 13'],
  h_stor: ['the storage code is painted somewhere in the B2 boiler room', '仓库密码用红漆写在 B2 锅炉房某处'],
  h_uv: ['use the UV lamp [Q] on walls — start above the storage shelf', '用紫外线灯 [Q] 照墙 — 先看仓库货架上方'],
  h_locker: ['locker room — find locker 17 and the code written in UV', '更衣室 — 找到 17 号柜和用紫外墨水写的密码'],
  h_sec: ['take the keycard to the Security door in corridor B', '带着门禁卡去 B 走廊的警备室'],
  h_cab: ['shine the UV lamp above the breaker panel', '用紫外线灯照配电箱上方'],
  battDepleted: ['BATTERY DEPLETED', '电量耗尽'],
  manual: ['MANUAL CONTROL', '手动控制'],
  autoPatrol: ['AUTO PATROL — PRESS C TO TAKE CONTROL', '自动巡检 — 按 C 接管'],
  rewound: ['RECORDING RESUMED', '录像已恢复'],
  intro: ['NIGHT PATROL — CORRIDOR A. THE DOOR LOCKED BEHIND YOU.', '夜间巡逻 — A 走廊。身后的门锁上了。'],
  wrongCode: ['ACCESS DENIED', '密码错误'],
  storOpen: ['STORAGE UNLOCKED', '仓库已解锁'],
  noteClose: ['[E] close', '[E] 关闭'],
  keypadHint: ['TYPE {0} DIGITS · ENTER · ESC', '输入 {0} 位数字 · 回车确认 · ESC 退出'],
  leverHint: ['PRESS A / B / C IN ORDER · ESC', '依次按 A / B / C · ESC 退出'],
  kpStor: ['STORAGE · 倉庫', '仓库 · 倉庫'],
  kpSafe: ['WALL SAFE · 金庫', '墙内保险箱 · 金庫'],
  kpLock: ['LOCKER 17 · PADLOCK', '17 号柜 · 密码挂锁'],
  kpLever: ['BREAKER RESTART · 復旧', '配电箱复位 · 復旧'],
  saved: ['PROGRESS SAVED', '已保存进度'],
  // overlays
  paused: ['PAUSED', '已暂停'],
  resume: ['RESUME', '继续'],
  resuming: ['RESUMING…', '正在恢复…'],
  settingsT: ['SETTINGS', '设置'],
  quitTitle: ['SAVE & QUIT TO TITLE', '保存并返回标题'],
  cooldown: ['The browser needs ~1 s before re-locking the mouse — click again.', '浏览器需要约 1 秒冷却，请稍后再点击'],
  endT: ['END OF RECORDING', '录像结束'],
  endBody: ['UNIT 4417 ENTERED LIFT B.<br>LIFT B HAS NOT BEEN IN SERVICE SINCE 2019.<br>TANAKA K. — STILL MISSING.', '4417 号单位进入了 B 号电梯。<br>B 号电梯自 2019 年起就已停用。<br>田中 K. — 仍然下落不明。'],
  endStats: ['TIME {0} · MISTAKES {1} · TAPES {2}/6 · CLUES {3}/{4} · {5}', '用时 {0} · 失误 {1} · 录音带 {2}/6 · 线索 {3}/{4} · {5}'],
  rank: ['RANK', '评级'],
  best: ['BEST', '最佳'],
  playAgain: ['PLAY AGAIN', '再玩一次'],
  // title
  newGame: ['NEW RECORDING', '开始新录像'],
  cont: ['CONTINUE', '继续录像'],
  tagline: ['The power is out. Three fuses are hidden behind locks, valves and invisible ink.<br>Restore the breaker in corridor A and leave by lift B.', '停电了。三枚保险丝藏在密码锁、阀门和隐形墨水背后。<br>修好 A 走廊的配电箱，乘 B 号电梯离开。'],
  keys: ['WASD move · SHIFT run · MOUSE look<br>E interact · F flashlight · Q UV lamp · TAB field log<br>Headphones recommended', 'WASD 移动 · SHIFT 奔跑 · 鼠标 环顾<br>E 交互 · F 手电筒 · Q 紫外线灯 · TAB 巡逻记录<br>建议佩戴耳机'],
  // settings labels
  sSens: ['Mouse sensitivity', '鼠标灵敏度'],
  sInvert: ['Invert Y', 'Y 轴反转'],
  sVol: ['Volume', '音量'],
  sBright: ['Brightness', '亮度'],
  sQuality: ['Graphics', '画质'],
  sDist: ['Lens distortion', '镜头畸变'],
  sGrain: ['Film grain', '画面噪点'],
  sLang: ['Language', '语言'],
  sDiff: ['Difficulty', '难度'],
  sDiffNote: ['Easy shows hints and saves battery. Hard drains the torch fast. Applies to a new recording.', '简单：显示提示、省电。困难：手电耗电更快。开始新录像时生效。'],
  back: ['BACK', '返回'],
  low: ['LOW', '低'], medium: ['MEDIUM', '中'], high: ['HIGH', '高'],
  on: ['ON', '开'], off: ['OFF', '关'],
  logT: ['FIELD LOG', '巡逻记录'],
  cluesT: ['CLUES', '线索'],
  noClues: ['— nothing yet. Read notes, examine things, try the UV lamp.', '— 暂无。阅读纸条、查看物品、试试紫外线灯。'],
  tapesFound: ['TAPES', '录音带'],
  // clue journal
  c_safe: ['Night log: spare fuse 1 is in the wall safe in room 1. Code = the time the power died.', '夜班日志：1 号备用保险丝在 1 号房的墙内保险箱。密码 = 停电的时间。'],
  c_clock: ['Room 1 wall clock stopped at 02:14.', '1 号房的挂钟停在 02:14。'],
  c_pump: ['Pump 07: sump drains at exactly 13 BAR. Per turn: red +1, yellow +2, blue +4. Over 16 resets.', '07 号泵：管压恰好 13 BAR 时排水。每转一格：红 +1、黄 +2、蓝 +4。超过 16 会复位。'],
  c_storHint: ['Storage code was changed — it is written on a wall in the B2 boiler room.', '仓库密码换了 — 写在 B2 锅炉房的墙上。'],
  c_stor: ['Storage keypad: 0719.', '仓库密码：0719。'],
  c_uv17: ['UV ink in storage: "K.T. — LOCKER 17".', '仓库的紫外字迹：「K.T. — 17 号柜」。'],
  c_roster: ['Roster: locker 17 belongs to TANAKA K.', '值班表：17 号柜属于 田中 K.'],
  c_uv409: ['Locker 17 combination: 4 · 0 · 9.', '17 号柜挂锁密码：4 · 0 · 9。'],
  c_restart: ['Breaker restart: reset levers A/B/C in order. The order is marked above the panel in UV ink.', '配电箱复位：按顺序拉 A/B/C 三个闸。顺序用紫外墨水写在配电箱上方。'],
  c_uvCab: ['Breaker lever order: C → A → B.', '配电箱拉闸顺序：C → A → B。'],
} as const;

export type Key = keyof typeof S;

export function tr(key: Key, ...args: (string | number)[]) {
  const pair = S[key];
  let s: string = settings.lang === 'en' ? pair[0] : pair[1];
  args.forEach((a, i) => { s = s.replace(`{${i}}`, String(a)); });
  return s;
}

// Paper notes: keyed by their first English line.
const NOTES_ZH: Record<string, string[]> = {
  'NIGHT LOG — 11/19': ['夜班日志 — 11/19', '', '配电箱又跳闸了。需要', '3 枚保险丝。备用的：', '', ' 1 — 墙内保险箱，就在这间。', '     密码 = 停电的时间。', '     （看挂钟）', ' 2 — 掉进了泵房的集水坑。', '     把水排掉。', ' 3 — 锁在警备室里。', '', '门禁卡在田中那里。'],
  'PUMP 07 — MAINT.': ['07 号泵 — 检修', '', '集水坑又淹了。有人把一枚', '备用保险丝掉进去了。', '', '排水方法：把管压调到', '恰好 13 BAR。', '', '阀门每转四分之一圈：', '  红 +1 · 黄 +2 · 蓝 +4', '', '超过 16 泄压阀会爆开，', '所有阀门复位。'],
  'SHIFT CHANGE — 11/20': ['交班 — 11/20', '', '田中一直没交还', '警备室的门禁卡。', '多半放在他的柜子里。', '', '他上了挂锁。当然是密码锁。', '他什么都用仓库里那支', '紫外线记号笔写。', '', '之后就没人见过田中。'],
  'BREAKER — RESTART PROCEDURE': ['配电箱 — 复位规程', '', '更换保险丝后，', '按正确顺序复位', 'A / B / C 三个拉闸。', '', '顺序错误会导致整板跳闸。', '', '顺序用检修墨水', '标在配电箱上方。', '（紫外线灯 — 仓库）'],
  'If you are reading this,': ['如果你在看这张纸条，', '电梯还能用。', '', '那盏灯我走到哪带到哪。', '照照墙。', '我给你留了路标。', '', '别坐 B 号电梯。', '— K.T.'],
  'TANAKA —': ['田中 —', '', '门禁卡在我的柜子里。', '密码写在墙上，', '跟我平时标记的方式一样。', '', 'B 号电梯今晚自己下来了。', '没有电。门开着。', '里面灯亮着。', '', '我去看看是谁叫的电梯。'],
  'STORAGE — CODE CHANGED': ['仓库 — 密码已更换', '', '有人一直偷电池。', '新密码我写在了', '楼下锅炉房的墙上。', '', '别再写在门上了。', '— 维修部 / B2'],
  'LOCKER ROSTER — NIGHT': ['更衣柜分配 — 夜班', 'ロッカー割当', '', '13  佐藤 H.', '14  —', '15  池田 M.', '16  —', '17  田中 K.', '18  森 S.', '19  —', '20  中村', '21  （坏了）', '22  —', '23  冈田', '24  —'],
};
export function noteLines(lines: string[]) {
  if (settings.lang === 'en') return lines;
  return NOTES_ZH[lines[0]] ?? lines;
}

// Cassette tapes: [speaker, line] pairs with per-line durations.
export const TAPES: { title: [string, string]; lines: [number, string, string][] }[] = [
  { title: ['TAPE 1 — TANAKA, 11/18', '录音带 1 — 田中，11/18'], lines: [
    [4, 'Night shift, eighteenth. Breaker in A tripped again. Two-fourteen, on the dot.', '十八号夜班。A 走廊的配电箱又跳闸了。两点十四分，分秒不差。'],
    [4.5, 'The office clock died with it. I set the safe to that time so I\'d never forget.', '办公室的挂钟也跟着停了。我把保险箱密码设成了那个时间，免得忘。'],
    [3.5, 'Maintenance says the block sits on the old substation. Whatever. The pay is good.', '维修部说这栋楼盖在旧变电站上面。无所谓。工资高。'],
  ] },
  { title: ['TAPE 2 — TANAKA, 11/18', '录音带 2 — 田中，11/18'], lines: [
    [4, 'Pump seven started by itself again. The sump is full.', '七号泵又自己启动了。集水坑满了。'],
    [4.5, 'Red, yellow, blue. One, two, four. Thirteen on the dial and it drains.', '红、黄、蓝。一、二、四。表上到十三，水就排掉了。'],
    [4, 'Go past sixteen and the relief blows. Scared me half to death.', '超过十六，泄压阀就会爆开。吓了我半条命。'],
  ] },
  { title: ['TAPE 3 — TOKKYU-SEC MEMO', '录音带 3 — 特急警备 通知'], lines: [
    [4, 'This is an automated notice from Tokkyu Security.', '这是特急警备的自动通知。'],
    [4, 'Lift B was decommissioned in 2019. Level B2 is off limits.', 'B 号电梯已于 2019 年停用。B2 层禁止进入。'],
    [4.5, 'Storage codes are changed weekly and posted in the B2 plant room.', '仓库密码每周更换，张贴在 B2 设备间。'],
    [3.5, 'Do not use lift B. Do not answer lift B.', '不要使用 B 号电梯。不要回应 B 号电梯。'],
  ] },
  { title: ['TAPE 4 — TANAKA, 11/19', '录音带 4 — 田中，11/19'], lines: [
    [4, 'Somebody reads my notes. So now I write the important stuff in UV marker.', '有人在翻我的纸条。所以重要的东西我现在都用紫外线记号笔写。'],
    [4, 'Combination, restart order, all of it. On the walls, where I need it.', '密码、复位顺序，全部。写在墙上，用得着的地方。'],
    [4, 'Lamp\'s in storage. Press Q on the bodycam mount to switch it to UV.', '灯在仓库。装到记录仪支架上，按 Q 切换成紫外光。'],
  ] },
  { title: ['TAPE 5 — TANAKA, 11/20', '录音带 5 — 田中，11/20'], lines: [
    [4, 'If anyone finds this: the lift runs on the old circuit.', '如果有人捡到这个：电梯走的是旧线路。'],
    [4, 'Three fuses, then the levers. Wrong order and the whole board trips.', '三枚保险丝，然后是拉闸。顺序错了整块板都会跳。'],
    [3.5, 'I marked the order above the panel. You\'ll need the lamp.', '顺序我标在配电箱上方了。你得用那盏灯。'],
  ] },
  { title: ['TAPE 6 — TANAKA, ??/??', '录音带 6 — 田中，??/??'], lines: [
    [4, 'Lift B came down tonight. No power in the building. Doors wide open.', 'B 号电梯今晚下来了。整栋楼都没电。门大开着。'],
    [4, 'There\'s music inside. The floor buttons are all lit.', '里面在放音乐。所有楼层按钮都亮着。'],
    [4, 'If you hear this, I\'m — [static]', '如果你听到这个，我已经——【杂音】'],
    [3.5, '...it\'s going up. There is no up.', '……它在往上走。上面什么都没有。'],
  ] },
];

export const DISPATCH: [number, string, string][] = [
  [3.5, 'DISPATCH: 4417, alarm on Block 14 again. Corridor A.', '调度：4417，14 号楼又报警了。A 走廊。'],
  [4, 'DISPATCH: Power\'s out on that floor. Fix the breaker, call it in.', '调度：那层停电了。修好配电箱，然后报告。'],
  [4, 'DISPATCH: Night log should be in room one. Tanaka left notes everywhere.', '调度：夜班日志应该在 1 号房。田中到处都留了纸条。'],
  [4, 'DISPATCH: Keep the bodycam rolling. Corporate wants the footage.', '调度：记录仪别关。公司要录像。'],
  [3, '4417: Copy. ...Door just locked behind me.', '4417：收到。……身后的门刚锁上了。'],
];
export function pick(pair: readonly [string, string] | [number, string, string]) {
  if (pair.length === 3) return settings.lang === 'en' ? pair[1] : pair[2];
  return settings.lang === 'en' ? pair[0] : pair[1];
}
