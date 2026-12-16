// Fictional vehicle variants for the game's eight commands. Indices track
// the simulation's unit kinds; building names are indexed separately.
const types = [0, 1, 2, 4, 5, 6, 7];
const fleets = [
  ["ZBL-32A", "WZ-36B", "ZQJ-32G", "GJ-39A", "ZTZ-35B", "ZSL-32D", "CSK-311"],
  ["M1340A2", "RQ-86B", "M1342E1", "MQ-78C", "M140A3", "M1391A1", "M1325A2"],
  [
    "БМП-12М",
    "Зоркий-31",
    "БРЭМ-12К",
    "Грач-45",
    "Т-118М",
    "БМПТ-12С",
    "Дозор-8М",
  ],
  [
    "新兴-31型",
    "晨星-34型",
    "新兴-31救",
    "晨星-37乙",
    "天峰-35型",
    "新兴-33支",
    "白松-28型",
  ],
  [
    "Kifaru VIII",
    "Tawi S4",
    "Kifaru ARV",
    "Tai A9",
    "Chuma VI",
    "Kifaru F6",
    "Pori Mk.3",
  ],
  [
    "VBC-42B",
    "Luchs S6",
    "Berge 42",
    "Aquila R9",
    "Löwe 3A2",
    "VFS-42D",
    "Puma L7",
  ],
  [
    "Vajra Mk.4",
    "Nayan II",
    "Vajra ARV",
    "Pakshi IV",
    "Kesar Mk.3",
    "Vajra FS",
    "Vayu 4×4",
  ],
  ["VBTP-38", "VANT-7", "VBE-38R", "VANT-12", "VBC-45", "VBAP-38", "VTL-24"],
];
const roles = [
  "装甲战车",
  "侦察无人机",
  "装甲抢修车",
  "指挥部",
  "固定翼无人机",
  "重型战车",
  "火力支援车",
  "轻型巡逻车",
  "精炼厂",
  "重工厂",
  "机场",
  "警戒塔",
  "发电站",
  "维修站",
];
const facilities = [
  [
    "联合指挥所",
    "矿石精炼厂",
    "装甲车辆厂",
    "野战机场",
    "警戒塔",
    "热电站",
    "装备检修站",
  ],
  [
    "联合行动中心",
    "矿业处理站",
    "车辆装配中心",
    "前沿航空站",
    "警戒哨",
    "动力中心",
    "维修保障站",
  ],
  [
    "前线指挥所",
    "矿冶联合厂",
    "履带车辆厂",
    "野战航空场",
    "前沿警戒塔",
    "热电厂",
    "野战修理所",
  ],
  [
    "战区指挥所",
    "矿石加工所",
    "机动机械厂",
    "航空起降场",
    "警戒岗楼",
    "火力发电所",
    "机械修理所",
  ],
  [
    "联军指挥营",
    "矿砂提炼站",
    "车辆总装营",
    "简易航空站",
    "瞭望塔",
    "独立电站",
    "轮式检修营",
  ],
  [
    "联合作战厅",
    "资源处理厂",
    "装甲工业园",
    "前进航空站",
    "观察塔",
    "混合能源站",
    "工程维修所",
  ],
  [
    "军区指挥部",
    "矿物处理厂",
    "重型车辆厂",
    "航空基地",
    "哨戒塔",
    "区域电站",
    "技术保障所",
  ],
  [
    "丛林指挥部",
    "矿料分选站",
    "机动装配厂",
    "林区机场",
    "林区岗哨",
    "供电站",
    "机动维修营",
  ],
];
export function designation(f, k) {
  let index = types.indexOf(k);
  return index < 0 ? facilities[f][k === 3 ? 0 : k - 7] : fleets[f][index];
}
export function role(f, k) {
  if (!k)
    return [
      "轮式步兵战车",
      "轮式装甲车",
      "履带步兵战车",
      "履带装甲车",
      "轮式装甲车",
      "轮式步兵战车",
      "轮式装甲车",
      "丛林装甲车",
    ][f];
  if (k === 6 && f === 3) return "履带式支援车";
  if (k === 4 && f === 1) return "多用途无人机";
  if (k === 7 && f === 4) return "沙地巡逻车";
  if (k === 2 && f === 5) return "工兵抢修车";
  if (k === 5 && f === 2) return "重型履带战车";
  if (k === 1 && f === 6) return "轻型无人机";
  return roles[k];
}
export function label(f, k) {
  return types.includes(k)
    ? designation(f, k) + " " + role(f, k)
    : designation(f, k);
}
export const catalog = [...types, 3, 8, 9, 10, 11, 12, 13];
