import { nations, signature, advanced } from "./nations.js";
import { sections, building } from "./rules.js";
const roles = [
  "装甲战车",
  "侦察无人机",
  "机动维修车",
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
  "步兵",
  "战地医护兵",
  "工程兵",
  "兵营",
  "造船厂",
  "雷达站",
  "混凝土围墙",
  "防御碉堡",
  "防空阵地",
  "近岸巡逻艇",
  "护卫舰",
  "救援直升机",
  "运输机",
  "港作拖轮",
  "矿车",
  "勘探员",
  "消防救援兵",
  "通信兵",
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

const trucks = [
  "福田 欧马可 S",
  "Unimog U 5023",
  "КАМАЗ-4308",
  "厢式维修车",
  "Isuzu ELF",
  "Unimog U 5023",
  "Tata 407g Gold",
  "Isuzu ELF",
];
// Civil references are visual variants, not claims of ownership.
const variants = {
  25: [
    ["h125", "Airbus H125"],
    ["bell407", "Bell 407"],
    [1, 4, 6, 7],
  ],
  26: [
    ["otter", "Twin Otter 400"],
    ["caravan", "Grand Caravan EX"],
    [1, 4, 6, 7],
  ],
  27: [
    ["tug", "Stan Tug 1606"],
    ["asd2813", "ASD Tug 2813"],
    [0, 2, 5, 7],
  ],
  28: [
    ["cat777", "Cat 777"],
    ["hd785", "Komatsu HD785-8"],
    [0, 3, 6, 7],
  ],
};
export function civil(f, k) {
  const v = variants[k];
  return v?.[v[2].includes(f) ? 1 : 0];
}
export const catalog = [
  ...sections.troops,
  ...sections.fleet,
  ...sections.vehicles,
  ...sections.flight,
  3,
  ...sections.sites,
  ...sections.defense,
];
import { technology } from "./technology.js";
export function role(f, k) {
  if (k === 48) return "空中加油机";
  if (k >= 44)
    return ["反装甲阵地", "近防系统", "远程炮台", "科技中心"][k - 44];
  if (k >= 33) return advanced[k - 33][0];
  f = nations[f].style;
  if (k === 32) return "基地车";
  if (k === 0)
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
  if (k === 5 && f === 2) return "重型履带战车";
  if (k === 1 && f === 6) return "轻型无人机";
  return roles[k];
}
export function designation(f, k) {
  // Equipment references for this fictional roster. Unspecified operators use a role label.
  if (k === 48)
    return (
      {
        cn: "运油-20",
        us: "KC-46A",
        ru: "伊尔-78",
        in: "伊尔-78MKI",
        gb: "Voyager",
        fr: "A330 MRTT",
        de: "A330 MRTT",
        sa: "A330 MRTT",
        ae: "A330 MRTT",
        jp: "KC-46A",
        kr: "KC-330",
        tr: "KC-135R",
        pk: "伊尔-78",
        au: "KC-30A",
      }[nations[f].code] || role(f, k)
    );
  if (k >= 44) return technology(nations[f]).names[k - 44];
  if (k >= 33) return signature(f, k) || role(f, k);
  const style = nations[f].style;
  if (k === 2) return trucks[style];
  if (building(k) && k < 14) return facilities[style][k === 3 ? 0 : k - 7];
  return civil(style, k)?.[1] || role(f, k);
}
export function label(f, k) {
  const n = designation(f, k),
    r = role(f, k);
  return n === r || building(k) ? n : n + " · " + r;
}
