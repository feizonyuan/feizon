// UI strings in Chinese and English. In-world camera metadata stays English (it is the device's UI).
import { settings } from './settings';

const S = {
  pickFuse: ['[E] PICK UP FUSE', '[E] 拾取 保险丝'],
  pickBattery: ['[E] PICK UP BATTERIES', '[E] 拾取 电池'],
  pickKeycard: ['[E] PICK UP KEYCARD', '[E] 拾取 门禁卡'],
  pickFlash: ['[E] PICK UP FLASH CELL', '[E] 拾取 闪光电容'],
  pickTape: ['[E] PICK UP TAPE', '[E] 拾取 录音带'],
  readNote: ['[E] READ NOTE', '[E] 阅读 纸条'],
  vending: ['[E] YORU COLA (¥150)', '[E] 夜可乐 (¥150)'],
  breakerOnline: ['BREAKER — ONLINE', '配电箱 — 已通电'],
  insertFuse: ['[E] INSERT FUSE ({0}/3)', '[E] 插入保险丝 ({0}/3)'],
  breakerMissing: ['BREAKER PANEL — {0} FUSE(S) MISSING', '配电箱 — 缺少 {0} 枚保险丝'],
  swipe: ['[E] SWIPE KEYCARD', '[E] 刷门禁卡'],
  secDenied: ['SECURITY — ACCESS DENIED (KEYCARD REQUIRED)', '警备室 — 拒绝访问（需要门禁卡）'],
  liftNoPower: ['LIFT B — NO POWER', 'B 号电梯 — 无电力'],
  keypad: ['[E] KEYPAD — STORAGE', '[E] 密码锁 — 仓库'],
  gotBattery: ['BATTERIES — FLASHLIGHT +40%', '电池 — 手电电量 +40%'],
  gotKeycard: ['KEYCARD — SECURITY / TANAKA K.', '门禁卡 — 警备室 / 田中 K.'],
  gotFuse: ['FUSE ACQUIRED ({0}/3)', '获得保险丝 ({0}/3)'],
  gotFlash: ['FLASH CELL — [Q] STROBE ×{0}', '闪光电容 — [Q] 频闪 ×{0}'],
  gotTape: ['TAPE {0}/6 — PLAYING', '录音带 {0}/6 — 播放中'],
  heard: ['...did you hear that?', '……你听到了吗？'],
  granted: ['ACCESS GRANTED', '验证通过'],
  notDrink: ['That was not a drink.', '掉出来的不是饮料。'],
  iceCold: ['Ice cold. The machine is still humming.', '冰的。机器还在嗡嗡响。'],
  another: ['Another one rolls out.', '又滚出来一罐。'],
  powerRestored: ['POWER RESTORED — LIFT B IS OPEN (JUNCTION)', '电力恢复 — B 号电梯已开启（交汇处）'],
  objLift: ['OBJECTIVE: REACH LIFT B — JUNCTION, END OF CORRIDOR A', '目标：前往 B 号电梯 — A 走廊尽头的交汇处'],
  objInsert: ['OBJECTIVE: INSERT FUSES AT THE BREAKER IN CORRIDOR A ({0}/3)', '目标：回到 A 走廊配电箱插入保险丝 ({0}/3)'],
  objKeycard: ['OBJECTIVE: LAST FUSE IS IN SECURITY — FIND THE KEYCARD', '目标：最后一枚保险丝在警备室 — 找到门禁卡'],
  objFind: ['OBJECTIVE: FIND SPARE FUSES ({0}/3) — RESTORE THE BREAKER', '目标：寻找备用保险丝 ({0}/3) — 修复配电箱'],
  inv: ['FUSES ×{0} · INSTALLED {1}/3 · KEYCARD {2} · FLASH ×{3} · TAPES {4}/6', '保险丝 ×{0} · 已装 {1}/3 · 门禁卡 {2} · 闪光 ×{3} · 录音带 {4}/6'],
  battDepleted: ['BATTERY DEPLETED', '电量耗尽'],
  noFlash: ['NO FLASH CELLS', '没有闪光电容'],
  flashRecharge: ['STROBE RECHARGING', '频闪充能中'],
  manual: ['MANUAL CONTROL', '手动控制'],
  autoPatrol: ['AUTO PATROL — PRESS C TO TAKE CONTROL', '自动巡检 — 按 C 接管'],
  rewound: ['TAPE REWOUND', '录像已倒带'],
  intro: ['NIGHT PATROL — CORRIDOR A. THE DOOR LOCKED BEHIND YOU.', '夜间巡逻 — A 走廊。身后的门锁上了。'],
  stamina: ['OUT OF BREATH', '喘不上气'],
  wrongCode: ['ACCESS DENIED', '密码错误'],
  storOpen: ['STORAGE UNLOCKED', '仓库已解锁'],
  noteClose: ['[E] close', '[E] 关闭'],
  keypadHint: ['TYPE 4 DIGITS · ENTER · ESC', '输入 4 位数字 · 回车确认 · ESC 退出'],
  saved: ['CHECKPOINT', '已保存进度'],
  banished: ['IT\'S GONE. FOR NOW.', '它消失了。暂时。'],
  // overlays
  paused: ['PAUSED', '已暂停'],
  resume: ['RESUME', '继续'],
  resuming: ['RESUMING…', '正在恢复…'],
  settingsT: ['SETTINGS', '设置'],
  restart: ['RESTART FROM CHECKPOINT', '从检查点重来'],
  quitTitle: ['QUIT TO TITLE', '返回标题'],
  cooldown: ['The browser needs ~1 s before re-locking the mouse — click again.', '浏览器需要约 1 秒冷却，请稍后再点击'],
  signalLost: ['SIGNAL LOST', '信号中断'],
  noResponse: ['UNIT 4417 — NO RESPONSE', '4417 号单位 — 无应答'],
  rewind: ['CLICK TO REWIND TAPE', '点击倒带重来'],
  endT: ['END OF RECORDING', '录像结束'],
  endBody: ['UNIT 4417 ENTERED LIFT B.<br>LIFT B HAS NOT BEEN IN SERVICE SINCE 2019.<br>TANAKA K. — STILL MISSING.', '4417 号单位进入了 B 号电梯。<br>B 号电梯自 2019 年起就已停用。<br>田中 K. — 仍然下落不明。'],
  endStats: ['TIME {0} · DEATHS {1} · TAPES {2}/6 · {3}', '用时 {0} · 死亡 {1} · 录音带 {2}/6 · {3}'],
  rank: ['RANK', '评级'],
  best: ['BEST', '最佳'],
  playAgain: ['PLAY AGAIN', '再玩一次'],
  // title
  newGame: ['NEW RECORDING', '开始新录像'],
  cont: ['CONTINUE', '继续录像'],
  tagline: ['Find 3 fuses, fix the breaker in corridor A, leave by lift B.<br>It only moves when you are not looking.', '找到 3 枚保险丝，修复 A 走廊的配电箱，乘 B 号电梯离开。<br>它只会在你不看它的时候移动。'],
  keys: ['WASD move · SHIFT run · MOUSE look<br>E interact · F flashlight · Q strobe flash · TAB log<br>Headphones recommended', 'WASD 移动 · SHIFT 奔跑 · 鼠标 环顾<br>E 交互 · F 手电筒 · Q 频闪 · TAB 记录<br>建议佩戴耳机'],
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
  sDiffNote: ['Difficulty applies when a new recording starts.', '难度设置在开始新录像时生效。'],
  back: ['BACK', '返回'],
  low: ['LOW', '低'], medium: ['MEDIUM', '中'], high: ['HIGH', '高'],
  on: ['ON', '开'], off: ['OFF', '关'],
  logT: ['FIELD LOG', '巡逻记录'],
  tapesFound: ['TAPES', '录音带'],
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
  'NIGHT LOG — 11/19': ['夜班日志 — 11/19', '', '配电箱又跳闸了。', '需要 3 枚保险丝。备用的', '在 B 区某处。A 走廊尽头的', '铁门开着。', '', '灯光暗下来的时候，', '走廊尽头会站着什么东西。', '只要有人看着，', '它就不会动。'],
  'PUMP 07 — MAINT.': ['07 号泵 — 检修', '', '水泵自己转起来了。', '没有人打开过它。', '', '如果灯灭了，', '手电一直照着它。', '倒着走。', '不要转身。'],
  'SHIFT CHANGE — 11/20': ['交班 — 11/20', '', '不小心把一枚保险丝带回家了。', '另一枚放在长椅上。抱歉。', '', '最后一枚备用的锁在警备室。', '门禁卡在田中那里。', '田中周二下去锅炉房了。', '', '之后就没人见过田中。'],
  'CCTV — INCIDENT LOG': ['监控 — 事件记录', '', '02:13 CAM 04：B 区有人影。', '02:14 CAM 04：人影消失。', '02:14 CAM 01：人影出现在 A 区。', '', '不到一分钟', '移动了 40 米。', '', '它从不出现在', '你正在看的那个', '摄像头里。'],
  'If you are reading this,': ['如果你在看这张纸条，', '电梯还能用。', '', '去 A 走廊的配电箱', '供电。三枚保险丝。', '', '然后跑向交汇处。', '灯一亮，', '它会变快。'],
  'TANAKA —': ['田中 —', '', '门禁卡我留在这里了。', '我不会再上那段楼梯。', '', '它在楼梯顶上站了', '一个小时。一直看着。', '', '锅炉的火变暗的时候，', '它已经下来了。'],
  'STORAGE — CODE CHANGED': ['仓库 — 密码已更换', '', '有人一直偷电池。', '新密码我写在了', '楼下锅炉房的墙上。', '', '别再写在门上了。', '— 维修部 / B2'],
};
export function noteLines(lines: string[]) {
  if (settings.lang === 'en') return lines;
  return NOTES_ZH[lines[0]] ?? lines;
}

// Cassette tapes: [speaker, line] pairs with per-line durations.
export const TAPES: { title: [string, string]; lines: [number, string, string][] }[] = [
  { title: ['TAPE 1 — TANAKA, 11/18', '录音带 1 — 田中，11/18'], lines: [
    [4, 'Night shift, eighteenth. Breaker in A tripped again.', '十八号夜班。A 走廊的配电箱又跳闸了。'],
    [4.5, 'Maintenance says the block sits on the old substation.', '维修部说这栋楼盖在旧变电站上面。'],
    [3.5, 'Whatever. The pay is good. The pay is good.', '无所谓。工资高。工资高就行。'],
  ] },
  { title: ['TAPE 2 — TANAKA, 11/18', '录音带 2 — 田中，11/18'], lines: [
    [4, 'Pump seven started by itself again.', '七号泵又自己启动了。'],
    [4.5, 'CAM 01 showed something tall at the end of the hall.', '一号摄像头拍到走廊尽头站着个很高的东西。'],
    [4, 'I walked over. Nothing. I walked back...', '我走过去。什么都没有。我往回走……'],
    [3.5, '...and on the tape, it was closer.', '……录像里，它离得更近了。'],
  ] },
  { title: ['TAPE 3 — TOKKYU-SEC MEMO', '录音带 3 — 特急警备 通知'], lines: [
    [4, 'This is an automated notice from Tokkyu Security.', '这是特急警备的自动通知。'],
    [4, 'Lift B was decommissioned in 2019. Level B2 is off limits.', 'B 号电梯已于 2019 年停用。B2 层禁止进入。'],
    [4.5, 'Report any "visitor" sightings. Do not engage. Do not look away.', '如发现"来访者"请上报。不要接触。不要移开视线。'],
  ] },
  { title: ['TAPE 4 — TANAKA, 11/19', '录音带 4 — 田中，11/19'], lines: [
    [4, 'I figured it out. It can\'t move while it\'s being watched.', '我搞明白了。只要被看着，它就动不了。'],
    [4, 'The camera counts. Even in the dark, if the torch is on it.', '摄像头也算。就算是黑的，只要手电照着它。'],
    [4.5, 'The strobe on the bodycam — Q — it hates that. It runs.', '执法记录仪上的频闪——Q 键——它受不了那个。它会逃开。'],
    [3, 'Save the cells. You only get a few.', '省着用电容。没几个。'],
  ] },
  { title: ['TAPE 5 — TANAKA, 11/20', '录音带 5 — 田中，11/20'], lines: [
    [4, 'If anyone finds this: the lift runs on the old circuit.', '如果有人捡到这个：电梯走的是旧线路。'],
    [4, 'Three fuses. When the power comes back, so does it.', '三枚保险丝。电一来，它也会来。'],
    [3.5, 'Faster. Don\'t stop. Don\'t look back. Actually — look back.', '更快。别停下。别回头。不——要回头看。'],
  ] },
  { title: ['TAPE 6 — TANAKA, ??/??', '录音带 6 — 田中，??/??'], lines: [
    [4, 'It stood at the top of the stairs for an hour.', '它在楼梯顶上站了一个小时。'],
    [4, 'The furnace is dimming. I can hear it on the steps.', '锅炉的火在变暗。我听见它在台阶上。'],
    [4, 'If you hear this, I\'m — [static]', '如果你听到这个，我已经——【杂音】'],
    [3.5, '...it\'s not at the top anymore.', '……它已经不在楼梯顶上了。'],
  ] },
];

export const DISPATCH: [number, string, string][] = [
  [3.5, 'DISPATCH: 4417, alarm on Block 14 again. Corridor A.', '调度：4417，14 号楼又报警了。A 走廊。'],
  [4, 'DISPATCH: Power\'s out on that floor. Fix the breaker, call it in.', '调度：那层停电了。修好配电箱，然后报告。'],
  [4, 'DISPATCH: Keep the bodycam rolling. Corporate wants the footage.', '调度：记录仪别关。公司要录像。'],
  [3, '4417: Copy. ...Door just locked behind me.', '4417：收到。……身后的门刚锁上了。'],
];
export function pick(pair: readonly [string, string] | [number, string, string]) {
  if (pair.length === 3) return settings.lang === 'en' ? pair[1] : pair[2];
  return settings.lang === 'en' ? pair[0] : pair[1];
}
