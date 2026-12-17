// Four fictional design paths. Research sites grant one non-stacking effect
// to existing and future units as long as a site is operational.
const paths = [
  {
    title: "联合作战",
    names: ["制导反装甲阵地", "近防速射系统", "远程制导炮台", "联合作战中心"],
    gate: 10,
    effect: "战机与武装直升机火力 +8%，近防系统射程 +2",
    units: [34, 35, 43],
    favored: 45,
  },
  {
    title: "重装突破",
    names: ["双联反坦克炮", "高射炮堡", "重炮掩体", "装甲研究所"],
    gate: 13,
    effect: "履带装甲车、重型战车与主战坦克火力 +6%，反坦克炮射程 +2",
    units: [0, 5, 33],
    favored: 44,
  },
  {
    title: "信息支援",
    names: ["车载导弹阵地", "复合防空塔", "精确火力站", "信息支援中心"],
    gate: 9,
    effect: "两型无人机与防空部队火力 +10%，精确火力站射程 +2",
    units: [1, 4, 38, 39],
    favored: 46,
  },
  {
    title: "机动防御",
    names: ["轻型反装甲哨", "机炮哨塔", "山地炮阵地", "机动指挥所"],
    gate: 17,
    effect: "步兵、突击队与巡逻车火力 +9%，反装甲哨射程 +2",
    units: [7, 14, 41],
    favored: 44,
  },
];
export function branch(n) {
  const code = n.code;
  return ["ru", "kp", "ir"].includes(code)
    ? 1
    : ["cn", "in", "pk", "kr"].includes(code)
      ? 2
      : ["br", "ar", "za", "eg"].includes(code) ||
          n.name === "非洲联军" ||
          n.name === "南美联盟"
        ? 3
        : 0;
}
export const technology = (n) => paths[branch(n)];
export function research(n, k, requirements) {
  return k === 47 ? [19, technology(n).gate, 12] : requirements[k] || [];
}
export function benefit(n, k) {
  const id = branch(n);
  return paths[id].units.includes(k) ? [1.08, 1.06, 1.1, 1.09][id] : 1;
}
export function describeSite(n, k) {
  const path = technology(n);
  return k === 47
    ? path.effect + "。同类效果不叠加"
    : k === 44
      ? "反重甲 · 对地"
      : k === 45
        ? "近程对空 · 压制步兵"
        : k === 46
          ? "远程炮击 · 反设施"
          : "";
}
export function configureSite(n, k, a) {
  const style = branch(n);
  if (k < 44 || k > 46) return;
  // Exchange cycle speed for punch or durability at similar sustained output.
  const cycle = [0.82, 1.25, 1, 0.72][style];
  a[7] *= cycle;
  a[6] *= cycle;
  if (style === 1) {
    a[3] = Math.round(a[3] * 1.14);
    a[5] -= 0.7;
  }
  if (style === 0) {
    a[3] = Math.round(a[3] * 0.9);
    a[5] += 0.65;
  }
  if (style === 3) {
    a[3] = Math.round(a[3] * 1.06);
    a[5] -= 0.35;
  }
}
