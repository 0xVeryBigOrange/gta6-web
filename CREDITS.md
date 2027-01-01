# 素材许可

游戏里用到的第三方素材都允许再分发。角色、贴图和天空是 CC0，不要求署名；这里仍记下作者。

## 角色

- Quaternius，[Ultimate Animated Character Pack](https://quaternius.com/packs/ultimateanimatedcharacters.html)，CC0 1.0。
- 用到的模型：Casual Male、Casual Female、Casual 2 Female、Worker Male、Suit Male、Suit Female、Old Classy Male。
- 每个文件自带骨骼和动作：Idle、Walk、Run、Jump、Roll、Punch、Shoot_OneHanded、RecieveHit、Death，以及挥手等。
- 文件来自 [Yametech12/ghostname-3d-assets](https://github.com/Yametech12/ghostname-3d-assets) 里已打好的 GLB，原包仍是 Quaternius 的 CC0。

## 城市场景道具

- Kenney，CC0。经 [shorepine/kenney](https://github.com/shorepine/kenney) 镜像。
- 船：boat-speed-a。棕榈：tree_palmTall、tree_palmDetailedTall。路灯和路牌、遮阳棚、太阳伞、手枪。
- 船、棕榈、路灯、路牌、遮阳棚、太阳伞、手枪的 GLB 引用各自目录里的 `Textures/colormap.png`。

## 地面、墙面和天空

Poly Haven，CC0。作者见各资产页。

- 沥青 [asphalt_02](https://polyhaven.com/a/asphalt_02) 1K 漫反射和法线。新路面改用 [asphalt_04](https://polyhaven.com/a/asphalt_04)（Sergej Majboroda 拍摄，Jenelle van Heerden 处理）的色图、法线和粗糙度，压成 JPEG。粗糙度缩到 768，约 18KB，让干湿路面反光分开。手机只下 512 色图，不用法线和粗糙度。
- 人行道 [concrete_floor_worn_001](https://polyhaven.com/a/concrete_floor_worn_001) 1K。新的人行道改用 [concrete_pavement](https://polyhaven.com/a/concrete_pavement)，Charlotte Baglioni，色图、法线和粗糙度，各压成 JPEG。手机只下 512 色图。
- 沙滩 [coast_sand_01](https://polyhaven.com/a/coast_sand_01) 1K。手机用同一张图缩到 512 的副本。
- 草地 [forrest_ground_01](https://polyhaven.com/a/forrest_ground_01) 1K。手机用同一张图缩到 512 的副本。
- 楼立面底纹 [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) 1K，压成 768 JPEG。法线压成 512 JPEG，铺在窗贴图上，让墙面吃到阳光。桌面外墙改叠 [plastered_wall_05](https://polyhaven.com/a/plastered_wall_05)，Charlotte Baglioni，色图和法线压成 JPEG，用叠色铺在立面画布上。手机用 512 色图，不加这张法线。
- 玻璃幕墙 [Facade 009](https://ambientcg.com/a/Facade009)，ambientCG，Lennart Demes，CC0。只用发光、粗糙和法线三张，压成 JPEG，贴在部分高楼正面。黑的地方不发光，夜里窗格会亮。手机不加载这三张。
- 厂房砖墙 [brick_wall_001](https://polyhaven.com/a/brick_wall_001) 色图和法线，各压成 512 JPEG。Rob Tuytel。手机只用缩到 256 的色图，不加载法线。
- 人行道法线仍用 [concrete_floor_worn_001](https://polyhaven.com/a/concrete_floor_worn_001)，压成 512 JPEG。
- 服装布纹 [fabric_pattern_07](https://polyhaven.com/a/fabric_pattern_07) 1K 色图，去色后压成 512 JPEG，只保留织纹明暗，衣服颜色仍由角色配色相乘。织纹法线压成 256 JPEG，用在上衣。
- 街上行人上衣改叠 [rough_linen](https://polyhaven.com/a/rough_linen)（colormass、Rico Cilliers）去色后的织纹，桌面 256 JPEG，手机用 128 副本。角色模型仍是原来的 Quaternius 骨骼，没有整套换人。帽子加了帽檐，背包加了肩带，围巾加了垂尾，都是项目内几何。手机远处行人不画这些小配件。
- 裤装 [denim_fabric](https://polyhaven.com/a/denim_fabric) 1K，裁掉中缝并去色后压成 512 JPEG，只留斜纹明暗，裤色仍由角色配色相乘。
- 日照 [kloofendal_48d_partly_cloudy_puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) 1K HDR，Greg Zaal。作环境反射。旧的 `venice_sunset` 1K HDR 仍留在仓库里作备用。

角色模型本身没有 UV，仍是同一套 Quaternius 骨骼，没有换成更大的人体。服装贴图用模型局部坐标现算三平面 UV。加载时把车身按材质合并，减少街上每辆车的绘制次数。车头灯、尾灯和警车顶灯按昼夜发光。碰撞长度和驾驶参数没改。地面贴图仍是 JPEG。手机不下载 HDR，也不下载泛光和 FXAA 那一段脚本。手机关掉阴影、泛光、FXAA 和车身环境反射，远处楼换成色块，路灯杆和遮阳棚不加载，楼立面画布也更小，塔楼阳台和厂房窗只在桌面精度里加。角色文件去掉了用不到的动作片段。行人模型在进入游戏后再加载。

## 车辆

- 玩家常开的街车 sedan 和橙焰超跑 sedan-sports 换成 Kenney [Car Kit](https://kenney.nl/assets/car-kit) 的 CC0 低模，带 `colormap` 色板贴图。文件来自 [shorepine/kenney](https://github.com/shorepine/kenney) 镜像里的 `sedan.glb`、`sedan-sports.glb`。Kenney 素材是 CC0，不要求署名。
- 橙焰超跑仍在加载时把车身乘成橙色。这两辆车的前灯和尾灯是项目内的小灯块，夜里提高自发光。
- 手机仍用同一套几何，色板换成 256 的 `colormap-lite.png`，也不再生成漆面粗糙度和金属度图。低画质车和行人改用更轻的 Lambert 着色，贴图和配色不变。
- 其余车辆仍是 Quaternius，[Cars Pack](https://quaternius.com/packs/cars.html)（2018 年 11 月，Realistic Car Pack），[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。itch 页同样标明 CC0：<https://quaternius.itch.io/lowpoly-cars>。
- 这是旧的 CC0 包，不是后来的 Quaternius Asset License。许可原文随包里的 `License.txt`。
- 文件来自 Poly Pizza 上同一作者、同一 CC0 声明的 GLB，并与包内许可核对过：SUV、Taxi、SportsCar、SportsCar2、Cop。
- 对应关系：SUV、出租车、运动车 hatchback-sports、赛车 race、警车 police。
- 这些模型不带贴图。前灯、尾灯和警车蓝灯是材质自带的色块，夜里提高自发光。

地盘旗帜、帮派绶带、行人帽子和背包是项目内用基础几何做的，没有新增外部模型，首屏仍只先加载男性角色。联机挥手时头顶多一个项目内画的手势，不另拉素材。

交易所小楼、街牌、广告牌和车顶字也是项目内用基础几何和画布现画的，没有新的外部模型或贴图。市中心人行道上的霓虹桩和两块灯牌同样是项目内画的，夜里会更亮。低画质少摆几根桩，并少一块灯牌。路灯仍是已经在用的 Kenney 弯灯，低画质只在路口和海滩大道各放一排，不再整段不放。币安娜、欧意夜市、币贝壳、冷柜所门口多一块项目内画的行情灯牌，夜里更亮，行情用游戏里已有的价格。交易所楼面和街角还有项目内画的 K 线巨幕，涨了偏绿、跌了偏红，数字仍用游戏里已有的价格。这些名字是游戏里的戏仿，不使用真实交易所商标。玩家眼镜、潮牌夹克、橙色胸标、帮派袖标和行人围巾也是项目内的小几何，没有换角色模型。

## 项目内制作

- 酒店、公寓、厂房的体块和窗户、霓虹字、车道线、路缘、长椅、红绿灯、水面着色器。水面夜里加了月光高光和岸边泡沫，霓虹按画质档位加减，没有新的外部贴图。远处楼的替身盒子也改成项目内画的窗格立面，屋顶仍是单色，没有新的外部模型或贴图。
- 摩托、直升机、轻航。链轮摩托仍是项目内的低模：整流罩、轮毂、灯和尾箱都用基础几何，没有新的外部模型，手机不会多下一份车模。空投箱、降落伞、地面光圈、冷钱包机柜和逃跑车标志同样是项目内的基础几何。第十二章的喊单光圈和午夜喊单标记也是项目内的圆环和八面体，没有新的外部模型或贴图。第十三章的闪贷光圈和跨所搬砖标记同样是项目内的圆环和八面体。巨鲸清算车沿用已有的爆仓车，没有新的外部模型。
