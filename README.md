# 破晓战线 · Dawn Front

原创单人 3D 即时战略原型。用支持 WebGL 2 的桌面浏览器打开 play.html 即可离线游玩。

![赤砂走廊](preview.png)

## 赤砂走廊

指挥中国昆仑联合部队，守住红方中枢并摧毁蓝方中枢。靠近金色节点，在范围内没有敌军时自动占领。每个节点每秒增加 7 点收入，离开后仍然生效，直到敌方夺回。

- 左键点选或框选，F 全选。右键地面移动，右键敌人指定目标。部队自动交战，云盾自动维修附近友军。
- 数字键 1、2、3 分别增援玄甲、飞鸢、云盾。上限 30 个单位。
- WASD 或点击小地图移动视角，滚轮缩放，P 暂停。

## 开发

使用 Node.js 22，在本目录运行 npm ci 和 npm run build。构建脚本将 game.js 与 Three.js 打包并注入 index.html 模板，生成 play.html。直接修改源文件后重新构建。单位数值在 stats 中，依次为名称、类别、费用、生命、速度、范围、伤害和冷却秒数，负伤害表示维修。

当前只有一张地图，双方共用单位模型。地形装饰不阻挡移动。尚无联机、战役和自由建造。

## 发布

可在 GitHub 新建空仓库，在本目录执行以下命令，将 URL 换成自己的仓库地址。若使用 ZIP 解压版，先运行 git init -b main、git add . 和 git commit -m "Initial release"。

    git remote add origin https://github.com/OWNER/dawn-front.git
    git push -u origin main

项目采用 MIT 许可。Three.js 的许可见 NOTICE。模型由代码生成，未使用第三方游戏素材。
