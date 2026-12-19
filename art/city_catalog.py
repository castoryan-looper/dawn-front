"""Display names, palettes, historical settings and public landmarks in WGS84.
The first monument is near the first start. Objectives are fictional public sites.
"""
# slug order must match city_data.AREAS. Name, English, location, date, type,
# palette, tint, facility type, bonus site, Chinese and English briefings.
FIELDS = """
北京·中轴线|Beijing · Central Axis|中国北京|现代|城市|hutong|a39876|hospital|鼓楼医疗站|沿长安街横穿城心，利用环路绕过中轴上的宫城。|Cross the old city on Chang’an Avenue or circle the palace via the ring roads.
纽约·曼哈顿|New York · Manhattan|美国纽约|现代|城市|manhattan|898d84|refinery|东河转运站|曼哈顿的长街向东北倾斜。东河桥群通往布鲁克林，西岸可以展开舰队。|Follow the tilted grid up Manhattan. Cross the East River to Brooklyn or sail the Hudson.
巴黎·塞纳河|Paris · Seine|法国巴黎|1944|城市|paris|b1a080|hospital|左岸救护站|从凯旋门沿放射大道展开，塞纳河弯道和西岱岛分割两岸。|Fan out from the Arc de Triomphe. The Seine bends around the Île de la Cité.
柏林·施普雷河|Berlin · Spree|德国柏林|1945|城市|berlin|948570|airfield|蒂尔加滕空运站|穿过蒂尔加滕林带，争夺施普雷河转弯处的桥头。|Advance through the Tiergarten and secure the bridges on the bends of the Spree.
伦敦·泰晤士河|London · Thames|英国伦敦|1940–41|城市|london|998a73|hospital|南岸救护站|从威斯敏斯特沿河北岸推进。伦敦塔以东水面宽阔，留意码头区。|Follow the north bank from Westminster. The river widens east of the Tower into the docks.
井冈山·黄洋界|Jinggangshan · Huangyangjie|江西罗霄山脉|1928|山地|highland|567248|hospital|山坳救护所|山脊把茅坪与茨坪分开。争夺黄洋界附近的窄路，沿山谷机动。|Ridges divide Maoping and Ciping. Contest the pass at Huangyangjie or follow the valleys.
巴格达·底格里斯河|Baghdad · Tigris|伊拉克|2003|城市|iraq|b29a70|refinery|河湾油站|底格里斯河连续转弯。城内桥梁连接东西两岸，南部开阔地适合绕行。|Cross the looping Tigris in the centre or move through the open ground to the south.
开罗·吉萨|Cairo · Giza|埃及开罗|现代|城市|nile|c5a671|airfield|吉萨空运站|穿过尼罗河谷的密集街区，西南沙漠与金字塔高地适合机动。|From the Nile bridges the city gives way to desert on the Giza plateau.
摩苏尔·古城|Mosul · Old City|伊拉克|2016–17|城市|oldtown|ac9469|hospital|老城救护所|底格里斯河西岸巷道狭窄，东侧尼尼微遗址附近视野开阔。|Narrow lanes pack the west bank. Open ground surrounds the ruins of Nineveh to the east.
科威特城·海湾|Kuwait City · Gulf|科威特|1990–91|城市|gulf|cfb17b|refinery|海湾油库|海湾向西深入。沿海岸公路机动，留意从南面沙漠接近的车队。|Drive along the curving Gulf shore or approach overland from the southern desert.
上海·淞沪|Shanghai · Huangpu|中国上海|1937|城市|bund|969277|refinery|苏州河货栈|沿苏州河争夺仓库街区，黄浦江弯道把外滩和浦东分隔开。|Fight for warehouses along Suzhou Creek. The Huangpu separates the Bund from Pudong.
南京·紫金山|Nanjing · Purple Mountain|中国江苏|1937|城市|walled|869263|hospital|玄武湖救护所|长江在西，紫金山在东。穿过城门，沿玄武湖两侧展开。|Between the Yangtze and Purple Mountain, pass the city gates and skirt Xuanwu Lake.
东京·隅田川|Tokyo · Sumida|日本东京|现代|城市|tokyo|87917b|refinery|东京湾转运站|沿隅田川南下，港区运河和填海岛之间的短桥连接多条路线。|Follow the Sumida south to a chain of canals and reclaimed islands around the bay.
首尔·汉江|Seoul · Han River|韩国首尔|1950|城市|korea|818963|airfield|汉江空运站|北岸山谷通向旧城。沿汉江岸线机动，从多个渡口过河。|The northern valleys funnel into the old city. Move along the Han between crossings.
罗马·台伯河|Rome · Tiber|意大利罗马|1944|城市|rome|aa946a|hospital|台伯河救护站|台伯河两岸道路密集。沿古城边缘转移，控制河心岛附近的桥。|Move around the ancient centre and hold the bridges by Tiber Island.
伊斯坦布尔·海峡|Istanbul · Bosphorus|土耳其|现代|城市|strait|a38e68|refinery|金角湾码头|金角湾切入老城北面。跨海峡桥梁连通两岸，港湾适合舰艇迂回。|The Golden Horn divides the European shore. Cross the Bosphorus by bridge or enter the bay by sea.
旧金山·金门|San Francisco · Golden Gate|美国加利福尼亚|现代|城市|bay|8e9568|refinery|湾区货运站|金门海峡连接太平洋与旧金山湾。丘陵街道起伏，北岸可扼守桥头。|The Golden Gate opens into the bay. Climb the street grid or guard the north bridgehead.
莫斯科·河曲|Moscow · River Ring|俄罗斯莫斯科|1941–42|城市|winter|9caca5|airfield|花园环路空运站|莫斯科河绕城曲折。利用放射干道进城，经环路调动预备队。|Spokes lead to the centre along the winding Moskva. Shift reserves around the ring roads.
滑铁卢·山脊|Waterloo · Mont-Saint-Jean|比利时|1815|陆战|farm|94a055|hospital|山脊野战医院|由南北大道进入农田，乌古蒙与拉艾圣两座农庄隔着浅谷。|The north–south road cuts through farmland between Hougoumont and La Haye Sainte.
葛底斯堡·丘陵|Gettysburg · Ridges|美国宾夕法尼亚|1863|陆战|prairie|949456|hospital|山麓野战医院|几条公路汇入小镇。西侧神学院岭与东侧公墓岭隔谷相望。|Roads converge on the town between Seminary Ridge in the west and Cemetery Ridge in the east.
""".strip().splitlines()

# model, name, international name, longitude, latitude, yaw in degrees
PLACES = {
38:[("palace","故宫太和殿","Hall of Supreme Harmony",116.3971,39.9163,-2),("heaven","天坛祈年殿","Hall of Prayer for Good Harvests",116.4066,39.8837,-2),("drum","鼓楼","Drum Tower",116.3952,39.9408,-2),("cctv","央视总部大楼","CCTV Headquarters",116.4638,39.9145,14),("gate","天安门","Tiananmen",116.3975,39.9074,-2)],
39:[("empire","帝国大厦","Empire State Building",-73.9857,40.7484,29),("liberty","自由女神像","Statue of Liberty",-74.0445,40.68925,25),("freedom","世贸一号楼","One World Trade Center",-74.0134,40.71274,8),("chrysler","克莱斯勒大厦","Chrysler Building",-73.9753,40.75165,29)],
40:[("eiffel","埃菲尔铁塔","Eiffel Tower",2.2945,48.8583,-25),("arc","凯旋门","Arc de Triomphe",2.295,48.8738,26),("notredame","巴黎圣母院","Notre-Dame",2.3499,48.853,-70),("louvre","卢浮宫","Louvre Palace",2.3364,48.861,17)],
41:[("brandenburg","勃兰登堡门","Brandenburg Gate",13.3777,52.5163,90),("reichstag","国会大厦","Reichstag",13.3762,52.5186,-90),("dom","柏林大教堂","Berlin Cathedral",13.401,52.519,79),("victory","胜利纪念柱","Victory Column",13.35,52.5145,0)],
42:[("westminster","大本钟","Big Ben",-.1246,51.5007,-10),("stpaul","圣保罗大教堂","St Paul’s Cathedral",-.0983,51.5138,85),("keep","伦敦塔","Tower of London",-.076,51.5081,-9),("buckingham","白金汉宫","Buckingham Palace",-.1419,51.5014,68)],
43:[("pass","黄洋界哨口","Huangyangjie Pass",114.1176,26.619,20),("octagon","茅坪八角楼","Maoping Octagonal House",114.045,26.663,-12),("village","茨坪村落","Ciping Village",114.163,26.570,13)],
44:[("martyr","烈士纪念碑","Al-Shaheed Monument",44.4459,33.342,22),("arch","胜利之弧","Victory Arch",44.3864,33.3051,34),("clock","基什拉钟楼","Qishla Clock Tower",44.3863,33.3393,27)],
45:[("pyramids","吉萨金字塔群","Giza Pyramids",31.1313,29.9769,0),("cairotower","开罗塔","Cairo Tower",31.2243,30.0459,0),("citadel","萨拉丁城堡","Cairo Citadel",31.261,30.029,-20)],
46:[("nuri","努里清真寺","Al-Nuri Mosque",43.1262,36.3437,21),("nineveh","尼尼微城门","Gates of Nineveh",43.1466,36.3653,40)],
47:[("kuwait","科威特塔","Kuwait Towers",48.0036,29.3894,8),("grand","大清真寺","Grand Mosque",47.9742,29.379,25),("clock","赛义夫宫钟楼","Seif Palace Clock Tower",47.9711,29.38,12)],
48:[("customs","外滩海关大楼","Customs House",121.4897,31.2361,82),("warehouse","四行仓库","Sihang Warehouse",121.4684,31.2419,-9),("cathay","沙逊大厦","Sassoon House",121.49,31.2397,83)],
49:[("wallgate","中华门","Zhonghua Gate",118.7768,32.0137,-6),("mausoleum","中山陵","Sun Yat-sen Mausoleum",118.848,32.0645,16),("drum","南京鼓楼","Nanjing Drum Tower",118.779,32.062,2)],
50:[("tokyo","东京塔","Tokyo Tower",139.7454,35.6586,22),("sky","东京晴空塔","Tokyo Skytree",139.8107,35.7101,0),("pagoda","浅草寺五重塔","Sensō-ji Pagoda",139.7959,35.7142,4)],
51:[("gwang","光化门","Gwanghwamun",126.9768,37.5759,-3),("seoulgate","崇礼门","Sungnyemun",126.9753,37.55998,-23),("station","旧首尔站","Old Seoul Station",126.9716,37.5561,85)],
52:[("colosseum","斗兽场","Colosseum",12.4922,41.8902,24),("peter","圣彼得大教堂","St Peter’s Basilica",12.4539,41.9022,90),("pantheon","万神殿","Pantheon",12.4769,41.8992,176)],
53:[("sophia","圣索菲亚大教堂","Hagia Sophia",28.9802,41.0086,33),("galata","加拉塔塔","Galata Tower",28.9741,41.0256,0),("blue","蓝色清真寺","Blue Mosque",28.9768,41.0054,29)],
54:[("pyramid","泛美金字塔","Transamerica Pyramid",-122.403,37.7952,-10),("rotunda","艺术宫","Palace of Fine Arts",-122.4485,37.8029,0),("ferry","渡轮大厦","Ferry Building",-122.3933,37.7955,56)],
55:[("basil","圣瓦西里大教堂","St Basil’s Cathedral",37.6231,55.7525,32),("kremlin","克里姆林宫钟楼","Spasskaya Tower",37.621,55.7525,36),("bolshoi","大剧院","Bolshoi Theatre",37.6186,55.7601,-15)],
56:[("farm","乌古蒙农庄","Hougoumont",4.394,50.6705,-14),("haye","拉艾圣农庄","La Haye Sainte",4.4122,50.678,12),("chapel","普朗斯努瓦教堂","Plancenoit Church",4.4298,50.6627,34)],
57:[("seminary","路德神学院","Lutheran Seminary",-77.244,39.831,-7),("barn","科多里农场","Codori Farm",-77.2395,39.8084,-34),("chapel","公墓山门楼","Cemetery Hill Gatehouse",-77.2317,39.8224,2)]
}
# The visual themes refer to local building traditions, not current ownership.
PROFILES = {"hutong":0,"manhattan":1,"paris":2,"berlin":3,"london":4,"highland":5,
            "iraq":6,"nile":7,"oldtown":8,"gulf":9,"bund":10,"walled":11,"tokyo":12,
            "korea":13,"rome":14,"strait":15,"bay":16,"winter":17,"farm":18,"prairie":19}
