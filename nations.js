// A roster is independent of the eight command slots and their team colours.
// Style selects a legacy architecture/logistics set. Names, paint, favourite
// production and bonuses belong to a faction, not to the template or the seat.
// This is a fictional order of battle; the numbers are game balance only.
import { unitTitle, units as specialists } from "./reinforcements.js";
const data = [
  // flag, name, style, paint, trait, tank, strike aircraft, interceptor, specialty
  [
    "cn",
    "中国",
    0,
    0x78885b,
    "冲击",
    "99式",
    "歼-35",
    "歼-20",
    "车辆耐久 +1.5%",
  ],
  [
    "us",
    "美国",
    1,
    0xb8a884,
    "追击",
    "M1A2",
    "F-16",
    "F-22",
    "空军速度 +6%、耐久 +6%",
  ],
  [
    "ru",
    "俄罗斯",
    2,
    0x737c53,
    "重击",
    "T-90M",
    "苏-34",
    "苏-57",
    "重型战车耐久 +4%",
  ],
  [
    "kp",
    "朝鲜",
    3,
    0x908365,
    "震荡",
    "天马",
    "风暴",
    "流星",
    "支援车生产耗时 −15%",
  ],
  [
    "",
    "非洲联军",
    4,
    0xc79564,
    "速击",
    "狮王",
    "苍鹭",
    "猎隼",
    "巡逻车速度 +12%、耐久 +10%",
  ],
  [
    "",
    "欧洲防务联盟",
    5,
    0x76918a,
    "守备",
    "欧盾",
    "风暴鹰",
    "天穹",
    "车辆维修效率 +22%",
  ],
  [
    "in",
    "印度",
    6,
    0xba9664,
    "拦截",
    "阿琼",
    "光辉",
    "苍鹰",
    "两型无人机耐久 +12%",
  ],
  [
    "",
    "南美联盟",
    7,
    0x597b52,
    "海巡",
    "山狮",
    "绿隼",
    "雨燕",
    "地面车辆速度 +9%",
  ],
  ["gb", "英国", 1, 0x697964, "海巡", "挑战者 2", "鹞鹰", "台风", "carrier"],
  [
    "fr",
    "法国",
    5,
    0x8c9771,
    "追击",
    "勒克莱尔",
    "幻影 2000",
    "阵风",
    "strike",
  ],
  ["de", "德国", 5, 0x667756, "重击", "豹2", "狂风", "台风", "armor"],
  ["il", "以色列", 6, 0xada17c, "守备", "梅卡瓦 4", "F-16I", "F-35I", "plate"],
  ["ir", "伊朗", 3, 0x9c8157, "震荡", "卡拉尔", "雷电", "雄猫", "shells"],
  ["sa", "沙特", 4, 0xd5b47c, "追击", "M1A2S", "F-15S", "台风", "range"],
  [
    "ae",
    "阿联酋",
    4,
    0xcca779,
    "速击",
    "勒克莱尔 E",
    "F-16E",
    "幻影 9",
    "sortie",
  ],
  ["br", "巴西", 7, 0x708342, "海巡", "奥索里奥", "AMX", "鹰狮 E", "frigate"],
  ["ar", "阿根廷", 7, 0x858b6f, "冲击", "TAM 2C", "天鹰", "F-16AM", "cavalry"],
  ["jp", "日本", 0, 0x616f56, "海巡", "10式", "F-2", "F-15J", "battleship"],
  ["kr", "韩国", 1, 0x767e65, "重击", "K2", "FA-50", "KF-21", "loader"],
  ["tr", "土耳其", 2, 0xa68e5e, "震荡", "阿尔泰", "自由鸟", "可汗", "drones"],
  [
    "pk",
    "巴基斯坦",
    6,
    0x808154,
    "拦截",
    "哈立德",
    "JF-17",
    "歼-10CE",
    "climb",
  ],
  [
    "au",
    "澳大利亚",
    1,
    0xb09368,
    "守备",
    "M1A2 SEPv3",
    "大黄蜂",
    "F-35A",
    "fleet",
  ],
  ["eg", "埃及", 4, 0xc9a269, "冲击", "M1A1", "幻影 5", "阵风 EM", "support"],
  ["za", "南非", 4, 0xb28757, "速击", "象式", "猎豹", "鹰狮 C", "motor"],
];
// First eight bonuses preserve the original rules. Others use the same indices
// as unit stats: hull, speed, range, damage and cooldown.
const specialties = {
  carrier: ["航母出击间隔 −10%", 37, 7, 0.9],
  strike: ["多用途战机火力 +10%", 34, 6, 1.1],
  armor: ["主战坦克火力 +3%", 33, 6, 1.03],
  plate: ["主战坦克耐久 +9%", 33, 3, 1.09],
  shells: ["火力支援车射程 +1", 6, 5, 1],
  range: ["制空战机射程 +1", 35, 5, 1],
  sortie: ["多用途战机耐久 +10%", 34, 3, 1.1],
  frigate: ["护卫舰火力 +12%", 24, 6, 1.12],
  cavalry: ["主战坦克速度 +16%", 33, 4, 1.16],
  battleship: ["战列舰火力 +12%", 36, 6, 1.12],
  loader: ["主战坦克射击间隔 −4%", 33, 7, 0.96],
  drones: ["固定翼无人机火力 +12%", 4, 6, 1.12],
  climb: ["制空战机耐久 +10%", 35, 3, 1.1],
  fleet: ["护卫舰耐久 +12%", 24, 3, 1.12],
  support: ["支援车火力 +8%", 6, 6, 1.08],
  motor: ["装甲战车速度 +16%", 0, 4, 1.16],
};
export const nations = data.map(
  ([code, name, style, paint, trait, tank, strike, fighter, perk], i) => {
    const bonus = specialties[perk];
    return {
      code,
      name,
      style,
      paint,
      trait,
      tank,
      strike,
      fighter,
      bonus,
      favourite: bonus?.[1] ?? [33, 35, 5, 6, 7, 2, 1, 0][i],
      detail: (bonus?.[0] ?? perk) + " · " + trait + " +2%",
    };
  },
);
export function specialize(f, k, stats) {
  const bonus = nations[f].bonus;
  if (bonus && bonus[1] === k) {
    const [, , index, amount] = bonus;
    if (index === 5) stats[index] += amount;
    else stats[index] *= amount;
    if (index === 3) stats[index] = Math.round(stats[index]);
  }
}
export function signature(f, k) {
  const n = nations[f];
  if (k >= 38) return unitTitle(n, k);
  return k === 33 ? n.tank : k === 34 ? n.strike : k === 35 ? n.fighter : null;
}
export const advanced = [
  ["主战坦克", "重装突破", 1650, 882, 4.4, 8, 47, 0.79],
  ["多用途战机", "对地支援", 1500, 265, 14.6, 12, 31, 0.51],
  ["制空战机", "优先对空", 1950, 294, 17.2, 15, 35, 0.54],
  ["战列舰", "三炮齐射", 3000, 1540, 2.65, 20, 114, 1.43],
  ["航空母舰", "舰载机编队", 4000, 1710, 2.45, 39, 316, 3.95],
  ...specialists,
];
