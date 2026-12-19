import { navalRole } from "./maritime.js";
import { equipment } from "./equipment.js";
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
  if(k===59)return "岸防导弹阵地";
  if (k===36&&f===0)return "两栖攻击舰";
  if (k >= 52) return navalRole(k);
  if (k === 51) return "导弹驱逐舰";
  if (k === 49) return "空中预警机";
  if (k === 50) return "战略轰炸机";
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
// Selected equipment is a visual reference. Historical and fictional
// platforms fill gaps in the skirmish tech tree. No operator list is implied.
// APC, heavy tank, mobile artillery, scout, patrol craft, escort, carrier.
const localNames = [
  ["ZBL-08", "96A 式", "PHL-03", "猛士", "022 型", "054A 型", "山东舰"],
  ["M1126", "M60A3", "M142", "JLTV", "旋风级", "佩里级", "尼米兹级"],
  ["BMP-3", "T-80U", "BM-30", "虎式", "猛禽级", "戈尔什科夫级", "库兹涅佐夫号"],
  [
    "VTT-323",
    "先军号",
    "M-1991",
    "轻型越野车",
    "大青级",
    "罗津级",
    "近海轻航母",
  ],
  ["獾式", "象式 Mk.1", "G6", "响尾蛇", "近岸快艇", "近海护卫舰", "护航航母"],
  ["拳师犬", "豹 2A5", "M270", "野犬", "快速巡防艇", "FREMM", "加富尔号"],
  [
    "凯斯特雷尔",
    "T-72M1",
    "皮纳卡",
    "吉普赛",
    "近岸巡逻艇",
    "什瓦利克级",
    "维克兰特号",
  ],
  ["瓜拉尼", "TAM", "ASTROS II", "瓜拉", "河防快艇", "巡海护卫舰", "轻型航母"],
  [
    "拳师犬 MIV",
    "挑战者 1",
    "M270B1",
    "豺狼",
    "弓箭手级",
    "23 型",
    "伊丽莎白女王级",
  ],
  ["VBCI", "AMX-30", "LRU", "VBL", "猎豹级", "阿基坦级", "戴高乐号"],
  [
    "拳师犬",
    "豹 1A5",
    "MARS II",
    "芬内克",
    "猎豹级快艇",
    "勃兰登堡级",
    "齐柏林伯爵号",
  ],
  [
    "埃坦",
    "梅卡瓦 3",
    "山猫火箭炮",
    "狼式",
    "超级德沃拉",
    "萨尔 5 型",
    "近海轻航母",
  ],
  [
    "BTR-60",
    "佐勒菲卡尔",
    "黎明-5",
    "萨菲尔",
    "卡曼级",
    "阿勒万德级",
    "无人机母舰",
  ],
  [
    "LAV-25",
    "M60A3",
    "ASTROS II",
    "悍马",
    "西迪克级",
    "麦地那级",
    "警戒轻航母",
  ],
  [
    "拉巴丹",
    "OF-40",
    "约巴里亚",
    "尼姆尔",
    "加纳塔级",
    "阿布扎比级",
    "两栖轻航母",
  ],
  [
    "VBTP-MR",
    "豹 1A5BR",
    "ASTROS II",
    "瓜拉",
    "马卡埃级",
    "塔曼达雷级",
    "圣保罗号",
  ],
  ["VCTP", "TAM", "VCLC", "高乔", "布沙尔级", "埃斯波拉级", "五月二十五日号"],
  ["96 式装甲车", "90 式", "M270", "轻装甲机动车", "隼级", "最上级", "出云级"],
  ["K808", "K1A1", "K239", "K151", "尹永夏级", "大邱级", "独岛级"],
  ["眼镜蛇 II", "M60T", "T-300", "眼镜蛇", "克勒奇级", "岛级", "阿纳多卢号"],
  [
    "塔尔哈",
    "阿扎拉",
    "A-100",
    "卫士",
    "阿兹马特级",
    "佐勒菲卡尔级",
    "护航轻航母",
  ],
  ["ASLAV", "M1A1 AIM", "M142", "野犬", "阿米代尔级", "安扎克级", "堪培拉级"],
  ["法赫德", "M60A3", "M270", "虎式巡逻车", "大使级", "戈文级", "西北风级"],
  ["蜜獾", "象式 Mk.2", "瓦尔基里", "曼巴", "勇士级", "勇敢级", "近海支援母舰"],
];
const localColumn = [0, 5, 6, 7, 23, 24, 37];
const battleships = [
  null,
  "艾奥瓦",
  "甘古特",
  "东海",
  "海岬",
  "罗马",
  "海上卫士",
  "南十字",
  "前卫",
  "黎塞留",
  "俾斯麦",
  "海岸卫士",
  "波斯湾",
  "红海",
  "海湾",
  "米纳斯吉拉斯",
  "里瓦达维亚",
  "大和",
  "近海",
  "亚武兹",
  "远洋",
  "南方",
  "尼罗河",
  "海角",
];
const heavyAircraft = [
  "轰-6K",
  "B-2A",
  "图-160",
  "伊尔-28",
  "远程轰炸机",
  "飞翼轰炸机",
  "重型轰炸机",
  "远程攻击机",
  "火神",
  "幻影 IV",
  "重型轰炸机",
  "飞翼轰炸机",
  "远程轰炸机",
  "重型轰炸机",
  "飞翼轰炸机",
  "远程轰炸机",
  "堪培拉",
  "飞翼轰炸机",
  "远程轰炸机",
  "重型轰炸机",
  "重型轰炸机",
  "F-111C",
  "图-16",
  "堪培拉",
];
const drones = [
  "翼龙 II",
  "MQ-9",
  "猎户座",
  "攻击无人机",
  "巡飞无人机",
  "欧洲无人机",
  "长航时无人机",
  "侦察攻击机",
  "保护者",
  "收割者",
  "苍鹭 TP",
  "赫尔墨斯 900",
  "见证者 129",
  "翼龙 II",
  "翼龙 II",
  "赫尔墨斯 450",
  "远程无人机",
  "大型无人机",
  "中空无人机",
  "TB2",
  "彩虹-4",
  "巡逻无人机",
  "翼龙",
  "秃鹰",
];
export function designation(f, k) {
  if(k===59)return "岸防导弹阵地";
  const col = localColumn.indexOf(k);
  if (col >= 0) return localNames[f][col];
  const fit = equipment(f, k);
  if (k >= 51) return fit?.title || navalRole(k);
  if (k === 36) return fit?.title ?? battleships[f] + "级";
  if (k === 4) return drones[f];
  if ([1, 32].includes(k)) return fit.name + "型" + role(f, k);
  if (k === 50) return heavyAircraft[f];
  if (k === 49)
    return (
      {
        cn: "空警-500",
        us: "E-3",
        ru: "A-50",
        tr: "E-7T",
        fr: "E-3F",
        jp: "E-767",
        kr: "E-737",
        au: "E-7A",
        in: "A-50EI",
        il: "G550 CAEW",
        br: "E-99",
        pk: "ZDK-03",
        sa: "E-3A",
        ae: "全球眼",
        eg: "E-2C",
      }[nations[f].code] || fit.name + "型预警机"
    );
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
      }[nations[f].code] || fit.name + "型加油机"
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
