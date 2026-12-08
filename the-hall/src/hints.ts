// Puzzle registry + three-tier dispatcher hints (plan §4 "提示系统").
// Each entry says when its puzzle is the one in front of the player, which zones it lives in,
// and three hints: a direction, the specific object, then nearly the answer.
// The player asks for them (H key); tiers are spaced out in time so hints cost a little patience.
import type { Game } from './game';

type Pair = [string, string];
export interface PuzzleEntry {
  id: string;
  zones: string[];
  active: (g: Game) => boolean;
  hints: [Pair, Pair, Pair];
}

export const PUZZLES: PuzzleEntry[] = [
  {
    id: 'log', zones: ['R1', 'A'], active: (g) => !g.clues.has('safe') && !g.pz.safeOpen,
    hints: [
      ['DISPATCH: Start in room one. Tanaka kept a night log.', '调度：从 1 号房开始。田中有本夜班日志。'],
      ['DISPATCH: The log should be on the desk in room one.', '调度：日志应该在 1 号房的桌上。'],
      ['DISPATCH: Room one, the desk against the far wall. Read it.', '调度：1 号房，靠里墙那张桌子。读一下。'],
    ],
  },
  {
    id: 'safe', zones: ['R1', 'A'], active: (g) => !g.pz.safeOpen,
    hints: [
      ['DISPATCH: The log says the code is a time. What in that room stopped when the power died?', '调度：日志说密码是个时间。那间屋里有什么东西在停电时停下了？'],
      ['DISPATCH: Wall clock in room one. Facilities says those clocks never get reset after a trip.', '调度：1 号房的挂钟。设施部说跳闸后那些钟从来不会被重新校准。'],
      ['DISPATCH: Clock reads two-fourteen. Four digits, zero first.', '调度：钟上是两点十四。四位数，前面补零。'],
    ],
  },
  {
    id: 'pump', zones: ['R2', 'A'], active: (g) => !g.pz.sumpDrained,
    hints: [
      ['DISPATCH: Pump seven. Turn one valve and watch the gauge.', '调度：七号泵。转一个阀门，看压力表。'],
      ['DISPATCH: Each valve adds a different amount per turn. The sign by the gauge is your target. Don\'t overshoot.', '调度：每个阀门每转一格加的量不一样。表旁边的牌子是目标值。别超。'],
      ['DISPATCH: Red adds one, yellow two, blue four. Make thirteen, stay under sixteen.', '调度：红加一，黄加二，蓝加四。凑到十三，别超过十六。'],
    ],
  },
  {
    id: 'storage', zones: ['B', 'STOR', 'STAIR', 'BOIL'], active: (g) => !g.level.storOpening,
    hints: [
      ['DISPATCH: Storage code gets posted somewhere. Check the note on that door.', '调度：仓库密码会贴在某个地方。看看门上那张纸条。'],
      ['DISPATCH: Downstairs. Boiler room, B2, end of corridor B.', '调度：楼下。B2 锅炉房，B 走廊尽头。'],
      ['DISPATCH: Red paint on the boiler room wall. Four digits.', '调度：锅炉房墙上的红漆。四位数。'],
    ],
  },
  {
    id: 'lamp', zones: ['STOR', 'B'], active: (g) => g.level.storOpening && !g.hasUV,
    hints: [
      ['DISPATCH: You\'re in storage. Tanaka kept some kit in there.', '调度：你进仓库了。田中在里面放了些装备。'],
      ['DISPATCH: Check the shelving. There should be a lamp.', '调度：看看货架。应该有盏灯。'],
      ['DISPATCH: UV lamp on the shelf. Clip it on, Q switches it.', '调度：货架上的紫外线灯。装上，按 Q 切换。'],
    ],
  },
  {
    id: 'uv17', zones: ['STOR', 'B'], active: (g) => g.hasUV && !g.clues.has('uv17') && !g.pz.lockerOpen,
    hints: [
      ['DISPATCH: Tanaka wrote things nobody else should read. Use that lamp where you found it.', '调度：田中写过一些不想让别人看到的东西。在你拿到灯的地方用用它。'],
      ['DISPATCH: High up in storage. Above the shelves.', '调度：仓库高处。货架上方。'],
      ['DISPATCH: Above the storage shelving, in UV: a locker number.', '调度：仓库货架上方，紫外光下：一个柜号。'],
    ],
  },
  {
    id: 'padlock', zones: ['LOCK', 'B'], active: (g) => g.clues.has('uv17') && !g.pz.lockerOpen,
    hints: [
      ['DISPATCH: The roster in the locker room says whose locker that is. He\'d have marked the combination too.', '调度：更衣室的值班表写着那是谁的柜子。他应该也把密码标出来了。'],
      ['DISPATCH: Same ink, in the locker room. Walk the aisle with the lamp.', '调度：同样的墨水，在更衣室。拿着灯走一遍过道。'],
      ['DISPATCH: End of the locker-room aisle, on the wall. Three digits.', '调度：更衣室过道尽头的墙上。三位数。'],
    ],
  },
  {
    id: 'security', zones: ['B', 'SEC', 'LOCK'], active: (g) => g.hasKeycard && !g.level.secOpening,
    hints: [
      ['DISPATCH: That keycard is security\'s. Corridor B.', '调度：那张门禁卡是警备室的。B 走廊。'],
      ['DISPATCH: Reader\'s by the security door, north side of corridor B.', '调度：读卡器在警备室门边，B 走廊北侧。'],
      ['DISPATCH: Swipe it at the security door.', '调度：在警备室门口刷卡。'],
    ],
  },
  {
    // P5: the monitors loop the 02:14 recording; CAM 05 shows where fuse 3 went
    id: 'cctv', zones: ['SEC', 'LOCK', 'B'], active: (g) => g.level.secOpening && !g.flags.l23Open,
    hints: [
      ['DISPATCH: Those monitors. Look at the time in the corner — that isn\'t tonight.', '调度：那些监控。看看角落里的时间——那不是今晚。'],
      ['DISPATCH: CAM 05, the lockers. Compare it with the room as it is now.', '调度：CAM 05，更衣室。跟现在的房间对一对。'],
      ['DISPATCH: Locker 23. It was open on the tape. Go and open it.', '调度：23 号柜。录像里它是开着的。去打开它。'],
    ],
  },
  {
    id: 'insert', zones: ['A', 'J', 'B', 'R1', 'R2'], active: (g) => g.fusesHeld > 0 && !g.powerRestored,
    hints: [
      ['DISPATCH: Get those fuses into the breaker.', '调度：把保险丝装进配电箱。'],
      ['DISPATCH: Breaker\'s in corridor A, on the right side.', '调度：配电箱在 A 走廊右侧。'],
      ['DISPATCH: Corridor A, by the vending machine. Slot them in.', '调度：A 走廊，售货机旁边。插进去。'],
    ],
  },
  {
    id: 'levers', zones: ['A', 'J', 'SEC'], active: (g) => g.fusesInstalled >= g.totalFuses && !g.powerRestored,
    hints: [
      ['DISPATCH: There\'s a restart procedure in security. Read it against the plates under the levers.', '调度：警备室有份复位规程。对照拉闸下面的铭牌读。'],
      ['DISPATCH: Pump first, the main won\'t hold without pressure. Then main. Branches last.', '调度：先泵，没有压力主闸合不住。然后主闸。支路最后。'],
      ['DISPATCH: Pump is C, main is A, lift is B. C, A, B.', '调度：泵是 C，主闸是 A，电梯是 B。C、A、B。'],
    ],
  },
  {
    // P7: the wiped dispatch whiteboard is full on bodycam playback
    id: 'board', zones: ['DISP', 'L1C', 'L1H'], active: (g) => !!g.flags.dispSeen && !g.flags.sawSymbols,
    hints: [
      ['DISPATCH: That board had writing on it tonight. Your camera saw it before you did.', '调度：那块白板今晚是写着东西的。你的记录仪比你先看到。'],
      ['DISPATCH: Play your footage back — R — to when you first walked in.', '调度：回放你的录像——按 R——回到你刚进门的时候。'],
      ['DISPATCH: Whiteboard, north wall. Rewind until it\'s in frame, and watch it.', '调度：北墙的白板。倒回到它出现在画面里，然后看着它。'],
    ],
  },
  {
    // P8: order six events by their clocks; the bodycam clock is fast
    id: 'timeline', zones: ['DISP', 'L1C'], active: (g) => !!g.flags.sawSymbols && !g.flags.timeline,
    hints: [
      ['DISPATCH: Every card on that sheet has a clock behind it. Not all the clocks agree.', '调度：那张单子上每张卡背后都有一个钟。这些钟并不都对得上。'],
      ['DISPATCH: The radio log is on the desk. Pump seven keeps its own log. And hold your camera up to my wall clock.', '调度：无线电日志就在桌上。七号泵有自己的记录。再拿你的记录仪对一下我的挂钟。'],
      ['DISPATCH: Your camera runs a quarter hour fast. Take it off — you got here before I called you.', '调度：你的记录仪快了一刻钟。减掉它——你在我呼叫你之前就到了。'],
    ],
  },
  {
    // P11: the car panel wants a service code; it was stamped on the fuses you carried
    id: 'lift', zones: ['J', 'A'], active: (g) => g.powerRestored && !g.flags.liftCode,
    hints: [
      ['DISPATCH: That car won\'t move without a service code. You\'ve been carrying it all night.', '调度：那部轿厢没有检修码是不会动的。这一晚你一直带着它。'],
      ['DISPATCH: Each spare fuse had a tag. The numeral is the position, the digit is the value. Check your log.', '调度：每枚备用保险丝都挂着吊牌。罗马数字是位置，数字是值。翻翻你的记录。'],
      ['DISPATCH: Tag one reads four. Put two and three after it.', '调度：一号吊牌是 4。把二号、三号接在后面。'],
    ],
  },
  {
    id: 'inspect', zones: ['J', 'A'], active: (g) => !!g.flags.liftCode && !g.flags.inspected,
    hints: [
      ['DISPATCH: They won\'t send the car until the lobby is signed off. Look at it properly each time.', '调度：乘场没签字确认之前，他们不会放车。每次都好好看一遍。'],
      ['DISPATCH: The plate in the car lists four things. Indicator, gate, sign, lamp. Check them all, every round.', '调度：轿厢里的牌子列了四样：楼层显示、闸门、标牌、灯。每一轮都要全部核对。'],
      ['DISPATCH: If even one of the four is off, it\'s a two. Otherwise one. Four right in a row.', '调度：四样里只要有一样不对就按 2，否则按 1。连续对四次。'],
    ],
  },
];

/** The puzzle the player is most likely stuck on: an active one in their zone, else the first active one. */
export function currentPuzzle(g: Game, zone: string): PuzzleEntry | null {
  const act = PUZZLES.filter((p) => p.active(g));
  return act.find((p) => p.zones[0] === zone) ?? act.find((p) => p.zones.includes(zone)) ?? act[0] ?? null;
}
