import sys
ARC = ("Composition: one long, gentle curve that crosses the whole frame and extends beyond both the left and right edges. "
       "The curve is extremely subtle, almost straight, dipping by only about 5% of the frame height at the edges. "
       "Its highest point sits at the horizontal center, right at the vertical middle of the frame. "
       "The curved edge is natural and organic, with slight irregularities and varying thickness, not a perfect geometric ring or a computer-graphic line. "
       "The curve reads clearly, with good contrast along its edge; the areas above and below it keep their natural brightness. Nothing else competes with it. "
       "Use the layout reference only for the position and shape of the curve; do not copy its flat colors or make it look like a planet.")
STYLE = ("Cinematic still photograph, 16:9, natural lighting that suits the subject and the time of day, true-to-life colors, "
         "soft film grain, calm and minimalist composition, photorealistic, high detail. "
         "No text, no letters, no watermark, no logo.")
shots = [
("一、山水", None, None),
("01","赣江弯道 航拍","Steep high-angle aerial view at golden hour of a river on the Poyang Lake plain near Nanchang, making one wide gentle bend; the water mirrors the bright sky and glows as a silver-gold ribbon over dark green rice fields and reeds, thin mist only in the low areas."),
("02","鄱阳湖岸线","Aerial view of the curved shoreline of the Poyang Lake wetland in winter, dark reeds in shadow, the shallow water along the curved shore catching the last golden light."),
("03","候鸟弧线","A flock of white cranes flying in a smooth arc formation over the dark Poyang Lake wetland at sunrise, backlit wings glowing gold, the flight path itself forms the arc."),
("04","梅岭山脊","A rounded mountain ridge of Meiling near Nanchang, layered dark hills, the ridge line rim-lit by low golden sun, fog filling the valleys in shadow."),
("05","赣江落日","A huge setting sun touching the horizon over the Gan River under a deep dusk sky, only the upper half of the sun visible, its round upper edge forms the arc, calm reflection on the water."),
("06","雨后彩虹","A rainbow arching over the Gan River under a dark stormy sky, lit by a break of low golden sunlight, wet dark riverbank."),
("07","水面涟漪","Close-up of a single ripple ring spreading on still lake water at a low angle, only the upper half of the ring visible, dark water, the ring catching a thin line of golden light."),
("二、历史", None, None),
("08","滕王阁 月洞门","Tengwang Pavilion in Nanchang at golden hour, seen through a round moon gate in the foreground; the upper curve of the moon gate forms the arc, the pavilion centered inside it."),
("09","古建屋脊","Close-up of a gently arched roof ridge of a traditional Chinese pavilion, glazed dark tiles, clear pale sky behind."),
("10","海昏侯 玉璧","Close-up of the upper half of an ancient Han dynasty jade bi disc on dark linen, soft museum lighting, fine carved texture."),
("11","海昏侯 铜镜","The upper edge of an ancient Han dynasty bronze mirror with concentric relief patterns, green patina, soft museum lighting, dark background."),
("12","马蹄金","A Han dynasty gold horseshoe-shaped ingot on dark velvet, its rounded top edge forms the arc, soft museum lighting."),
("13","青铜编钟","An ancient Han dynasty bronze bell hanging in darkness, its rounded shoulder forms the arc, soft side light, patina detail."),
("14","万寿宫拱门","An arched grey-brick gateway in the Wanshou Palace historic district of Nanchang, red lanterns softly blurred beyond the arch, morning light."),
("15","红色记忆 拱门","An arched doorway of an early 20th century red-brick building in Nanchang, quiet morning light, solemn and respectful atmosphere, no people."),
("16","赣剧 团扇","The upper edge of a round embroidered silk fan held by a Gan opera performer, stage lights softly blurred behind."),
("17","赣剧 水袖","A long white silk water sleeve thrown in a perfect arc by a Gan opera performer, motion frozen mid-air, dark stage, single warm spotlight."),
("三、市井", None, None),
("18","瓦罐汤 罐盖","Close-up of the rounded clay lid of an earthenware soup jar in a traditional Nanchang jar-soup oven, steam rising, rows of jars softly blurred behind."),
("19","瓦罐汤 罐肩","A single earthenware soup jar on a worn wooden table, its rounded shoulder forms the arc, steam rising, warm window light."),
("20","南昌拌粉","Rice noodles lifted by chopsticks in an arc above a bowl of Nanchang mixed rice noodles, chili and peanuts, steam, shallow depth of field."),
("21","灯笼","A red paper lantern glowing at dusk in an old Nanchang street, its rounded top forms the arc, softly blurred street behind."),
("22","油纸伞","An oil-paper umbrella seen from the side in light rain, its curved canopy forms the arc, wet stone lane softly blurred."),
("23","茶馆茶壶","The rounded body and lid of a ceramic teapot in a morning tea house, steam, warm side light, cups softly blurred."),
("四、现代", None, None),
("24","南昌之星","The top of the Star of Nanchang giant ferris wheel at dusk, the upper rim of the wheel forms the arc, city lights below."),
("25","秋水广场喷泉","The music fountain at Qiushui Square in Nanchang at night, one tall water jet forming a high smooth arc, soft colored light, mist."),
("26","红谷滩灯光秀","Night skyline of Honggutan, Nanchang, a light-show beam sweeping in an arc across the towers, reflected in the Gan River."),
("27","地铁隧道","The arched ceiling of a modern metro station in Nanchang, clean lines, an arriving train blurred by motion."),
("28","赣江大桥","The arch of a modern bridge over the Gan River at blue hour, long-exposure car light trails beneath it."),
("29","航站楼屋顶","The curved steel and glass roof of a modern airport terminal, soft daylight, minimal lines, a few distant travelers."),
]
out = ["# 南昌圆弧宣传片 · Flow 静帧提示词", "",
"每条已拼好：主体描述 + 弧线构图锁定 + 统一风格。直接整段复制到 Flow 的图像生成，比例选 16:9。", "",
"## 通用块（如需改风格，只改这两段再重新拼）", "", "**弧线构图锁定**", "", "```", ARC, "```", "", "**统一风格**", "", "```", STYLE, "```", ""]
for s in shots:
    if s[1] is None:
        out += ["## " + s[0], ""]; continue
    n, zh, subj = s
    out += [f"### {n} {zh}", "", "```", f"{subj} {ARC} {STYLE}", "```", ""]
open(sys.argv[1], "w", encoding="utf-8").write("\n".join(out))
print(sum(1 for s in shots if s[1]))
