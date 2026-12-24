import acupuncturePointsJson from "@/app/study/subjects/tcm-nursing/data/acupuncture-points.json";
import meridiansJson from "@/app/study/subjects/tcm-nursing/data/meridians.json";

/**
 * 3D 经络穴位 / 藏象脏腑的教学数据层。
 *
 * 坐标约定（与 JSON 数据一致）：人体直立面向 +Z；Y 向上，身高约 0..3.6；
 * X 正方向为患者左侧；Z 正方向为身体前方。所有位置仅用于教学示意。
 */

export type Vec3 = [number, number, number];

export type Meridian = {
    id: string;
    name: string;
    short: string;
    yinYang: string;
    element: string;
    flowOrder: number;
    flowDirection: string;
    armOrLeg: string;
    organ: string;
    pointCount: number;
    color: string;
    summary: string;
    path: Vec3[];
};

export type AcupointView = "front" | "back" | "side";

export type Acupoint = {
    id: string;
    code: string;
    name: string;
    pinyin: string;
    meridianId: string;
    meridian: string;
    region: string;
    position: Vec3;
    view: AcupointView;
    location: string;
    locateTip: string;
    functions: string[];
    precautions: string[];
    care: string;
    source: string;
};

type RawMeridian = Omit<Meridian, "path"> & {
    path: number[][];
};

type RawAcupoint = Omit<Acupoint, "position" | "view"> & {
    position: number[];
    view: string;
};

function adaptVec3(value: readonly number[]): Vec3 {
    const x = Number(value[0]);
    const y = Number(value[1]);
    const z = Number(value[2]);
    return [
        Number.isFinite(x) ? x : 0,
        Number.isFinite(y) ? y : 0,
        Number.isFinite(z) ? z : 0,
    ];
}

function adaptView(value: string): AcupointView {
    if (value === "back" || value === "side") return value;
    return "front";
}

export function adaptMeridians(raw: readonly RawMeridian[]): Meridian[] {
    return raw
        .map((item) => ({
            ...item,
            color: item.color || "#38bdf8",
            path: item.path.map(adaptVec3),
        }))
        .sort((a, b) => a.flowOrder - b.flowOrder);
}

export function adaptAcupoints(raw: readonly RawAcupoint[]): Acupoint[] {
    return raw.map((item) => ({
        ...item,
        view: adaptView(item.view),
        position: adaptVec3(item.position),
    }));
}

export const MERIDIANS: Meridian[] = adaptMeridians(
    meridiansJson as unknown as RawMeridian[],
);

export const ACUPOINTS: Acupoint[] = adaptAcupoints(
    acupuncturePointsJson as unknown as RawAcupoint[],
);

export const MERIDIAN_BY_ID: ReadonlyMap<string, Meridian> = new Map(
    MERIDIANS.map((meridian) => [meridian.id, meridian]),
);

export const ACUPOINT_BY_ID: ReadonlyMap<string, Acupoint> = new Map(
    ACUPOINTS.map((point) => [point.id, point]),
);

export type OrganCategory = "五脏" | "六腑";

export type OrganId =
    | "heart"
    | "lung"
    | "liver"
    | "spleen"
    | "kidney"
    | "stomach"
    | "smallIntestine"
    | "largeIntestine"
    | "bladder"
    | "gallbladder";

export type ZangfuOrgan = {
    id: OrganId;
    /** 脏腑名，例如「心」 */
    name: string;
    /** 核心功能短语，显示在名称下方 */
    fullName: string;
    category: OrganCategory;
    color: string;
    /** 中医功能概念，每条独立成项 */
    tcmFunctions: string[];
    /** 中医功能概括与护理观察提示 */
    tcmSummary: string;
    /** 现代解剖学对应器官的简要说明 */
    anatomy: string;
    /** 明确区分中医功能概念与现代解剖概念 */
    anatomyContrast: string;
    /** 大致解剖位置（示意） */
    location: string;
    /** 示意模型提醒 */
    caution: string;
};

export const ORGANS: ZangfuOrgan[] = [
    {
        id: "heart",
        name: "心",
        fullName: "主血脉、藏神",
        category: "五脏",
        color: "#f43f5e",
        tcmFunctions: [
            "主血脉：推动血液在脉中运行",
            "藏神：主管精神、意识与思维活动",
            "开窍于舌，其华在面，在志为喜",
            "与小肠相表里",
        ],
        tcmSummary:
            "中医之「心」既概括推动血行的功能，也统摄精神意识活动。护理观察常关注心悸、胸闷、失眠、面色与舌象。",
        anatomy:
            "现代解剖学的心脏是位于胸腔中纵隔、两肺之间的肌性泵血器官，依靠心肌收缩与瓣膜开闭维持体循环和肺循环。",
        anatomyContrast:
            "中医「心藏神」不等同于现代解剖学心脏的泵血功能：前者把精神、意识、思维活动归于「心」，后者主要与中枢神经系统相关。",
        location:
            "胸腔中部偏左，约第 2–5 肋间、两肺之间，心尖指向左前下方（示意位置）。",
        caution:
            "模型中心脏的大小、形态与位置仅为教学示意，不能作为临床定位、穿刺或手术参考。",
    },
    {
        id: "lung",
        name: "肺",
        fullName: "主气司呼吸、宣发肃降",
        category: "五脏",
        color: "#38bdf8",
        tcmFunctions: [
            "主气、司呼吸",
            "主宣发与肃降，通调水道",
            "朝百脉、主治节",
            "外合皮毛，开窍于鼻",
            "与大肠相表里",
        ],
        tcmSummary:
            "中医之「肺」概括呼吸、水液输布与卫外防御等功能，被称为「华盖」「娇脏」。护理观察重点包括呼吸节律、咳嗽咳痰与皮肤状态。",
        anatomy:
            "解剖学左、右两肺位于胸腔内，右肺三叶、左肺两叶，由气道、肺泡与毛细血管网完成氧气和二氧化碳交换。",
        anatomyContrast:
            "中医「肺主皮毛」「肺与大肠相表里」属于功能与藏象联系，不能理解为解剖上的肺—皮肤或肺—大肠直接通道；「肺主气」也超出单纯肺泡气体交换。",
        location:
            "胸腔内、纵隔两侧，左肺略小并受心脏压迹影响，约第 1–6 肋范围（示意位置）。",
        caution:
            "双肺轮廓与分叶为简化示意，不能用于胸部查体定位、影像判读或穿刺定位。",
    },
    {
        id: "liver",
        name: "肝",
        fullName: "主疏泄、藏血",
        category: "五脏",
        color: "#c2703d",
        tcmFunctions: [
            "主疏泄：调畅气机、情志与胆汁排泄",
            "藏血：贮藏血液、调节血量",
            "主筋，其华在爪，开窍于目",
            "在志为怒，与胆相表里",
        ],
        tcmSummary:
            "中医之「肝」以疏泄与藏血为核心，喜条达而恶抑郁。护理观察常关注情绪、睡眠、胁肋不适、目与爪甲表现。",
        anatomy:
            "现代解剖学的肝是人体最大的实性消化腺，位于右上腹膈下，分泌胆汁并参与糖、脂、蛋白质代谢与解毒。",
        anatomyContrast:
            "中医「肝主疏泄」涵盖情志、气机与胆汁排泄等概念，不等同于解剖学肝脏的全部生理；「肝藏血」也不能按字面理解为肝脏单独储血。",
        location:
            "右上腹、膈下与右季肋区，部分越过正中线延伸至左上腹；胆囊位于其下方（示意位置）。",
        caution: "肝脏轮廓与所在肋间范围为示意，不能替代腹部触诊或影像学定位。",
    },
    {
        id: "spleen",
        name: "脾",
        fullName: "主运化、升清、统血",
        category: "五脏",
        color: "#a78bfa",
        tcmFunctions: [
            "主运化：运化水谷与水液",
            "主升清：将水谷精微上输心肺",
            "主统血：固摄血液在脉内运行",
            "主肌肉四肢，开窍于口",
            "与胃相表里",
        ],
        tcmSummary:
            "中医之「脾」是消化吸收、水液代谢与血液固摄的功能集合，为「后天之本」「气血生化之源」。护理观察常关注食欲、腹胀、便溏、乏力与出血倾向。",
        anatomy:
            "解剖学的脾是位于左上腹、左季肋区深部的淋巴器官，参与免疫应答、滤血和清除衰老红细胞，并不直接消化食物。",
        anatomyContrast:
            "中医「脾」并非仅指解剖学脾脏：中医之脾涵盖运化、升清、统血等功能，与消化系统、水液代谢及凝血等综合相关；解剖学脾脏则主要承担免疫与滤血功能。",
        location:
            "左上腹，胃的后外侧、左季肋区深部，约第 9–11 肋水平（示意位置）。",
        caution:
            "脾脏位置深在，模型中的体积与位置仅作概念示意，不能用于腹部查体或穿刺定位。",
    },
    {
        id: "kidney",
        name: "肾",
        fullName: "藏精、主水、纳气",
        category: "五脏",
        color: "#2dd4bf",
        tcmFunctions: [
            "藏精，主生长发育与生殖",
            "主水：主持水液代谢",
            "主纳气：协助肺吸气下纳",
            "主骨生髓，其华在发，开窍于耳及二阴",
            "与膀胱相表里",
        ],
        tcmSummary:
            "中医之「肾」为「先天之本」「封藏之本」，功能涉及生长发育、生殖、水液代谢与纳气。护理观察常关注腰膝、耳鸣、浮肿、二便与生长发育情况。",
        anatomy:
            "解剖学的双肾位于腹膜后、脊柱两侧，通过滤过血液生成尿液，调节水、电解质与酸碱平衡。",
        anatomyContrast:
            "中医「肾藏精」「肾主纳气」是功能与生长发育、生殖相关的综合概念，不等同于解剖学肾脏的泌尿功能；「肾虚」也不是肾炎或肾功能不全的同义词。",
        location:
            "腹膜后、脊柱两侧，约第 12 胸椎至第 3 腰椎水平；右肾常略低于左肾（示意位置）。",
        caution:
            "双肾位置与形态为示意，背部压痛或叩击痛不能据此定位，临床须结合查体与影像。",
    },
    {
        id: "gallbladder",
        name: "胆",
        fullName: "贮藏排泄胆汁、主决断",
        category: "六腑",
        color: "#4ade80",
        tcmFunctions: [
            "贮藏和排泄胆汁，助饮食消化",
            "主决断：与勇怯、判断相关",
            "与肝相表里，又属奇恒之腑",
        ],
        tcmSummary:
            "胆贮藏精汁、主决断，既属六腑又属奇恒之腑。护理观察常关注口苦、胁痛、黄疸与情绪、睡眠变化。",
        anatomy:
            "解剖学的胆囊是位于肝右叶下方的梨形囊袋，储存并浓缩胆汁，进食后收缩将胆汁排入十二指肠。",
        anatomyContrast:
            "中医「胆主决断」是情志与判断的功能概括，不等同于胆囊这一解剖器官的功能；胆汁由肝细胞生成、胆囊储存浓缩，与中医「肝之余气化生胆汁」属于不同理论体系。",
        location:
            "右上腹，肝右叶下面的胆囊窝内；胆囊底约在右锁骨中线与第 9 肋软骨交界附近（示意位置）。",
        caution: "胆囊为小型示意结构，其位置不能用于临床定位或急腹症查体。",
    },
    {
        id: "stomach",
        name: "胃",
        fullName: "主受纳腐熟、主通降",
        category: "六腑",
        color: "#fbbf24",
        tcmFunctions: [
            "主受纳、腐熟水谷",
            "主通降，以降为和",
            "与脾升清相配合，为「水谷之海」",
            "与脾相表里",
        ],
        tcmSummary:
            "中医之「胃」负责受纳、初步腐熟水谷并以下降为顺，喜润恶燥。护理观察常关注食欲、胃脘胀痛、恶心呕吐、嗳气与大便情况。",
        anatomy:
            "解剖学的胃是食管与十二指肠之间的肌性囊袋，分泌胃酸与胃蛋白酶，并通过蠕动搅拌食糜。",
        anatomyContrast:
            "中医「胃主受纳腐熟」概括受纳、初步消化与下行功能，与解剖学胃的分泌和运动有交集，但中医「胃气」还包含食欲与消化功能状态的综合判断。",
        location:
            "上腹部偏左，膈下、肝左叶下方，上接食管、下连十二指肠（示意位置）。",
        caution:
            "胃的形态与弯曲度为简化示意，不能用于腹部查体定位或胃管操作参考。",
    },
    {
        id: "smallIntestine",
        name: "小肠",
        fullName: "受盛化物、泌别清浊",
        category: "六腑",
        color: "#fb923c",
        tcmFunctions: [
            "主受盛化物：接纳胃传下的水谷",
            "主泌别清浊：吸收精微、下传糟粕",
            "与心相表里",
        ],
        tcmSummary:
            "中医之「小肠」承接胃中水谷并分清别浊，清者上输于脾、浊者下传大肠。护理观察常关注腹胀、腹痛、大便性状与小便情况。",
        anatomy:
            "解剖学的小肠包括十二指肠、空肠和回肠，是营养物质消化与吸收的主要场所。",
        anatomyContrast:
            "中医「泌别清浊」把分清精微与糟粕的功能归于小肠，与解剖学小肠的吸收功能部分相通；但「与心相表里」是中医藏象关系，并非解剖上的直接连接。",
        location:
            "腹腔中下部、脐周，被大肠框绕；上接胃幽门，下连盲肠（示意位置）。",
        caution: "小肠盘曲形态为简化聚类示意，不能用于腹部触诊定位或影像判读。",
    },
    {
        id: "largeIntestine",
        name: "大肠",
        fullName: "传化糟粕、主津",
        category: "六腑",
        color: "#f472b6",
        tcmFunctions: [
            "主传化糟粕，形成并排出粪便",
            "主津：吸收部分水液",
            "与肺相表里",
        ],
        tcmSummary:
            "中医之「大肠」传导糟粕并吸收部分水液，以通降为顺。护理观察常关注排便次数、粪便性状、腹痛腹胀与里急后重。",
        anatomy:
            "解剖学的大肠包括盲肠、结肠、直肠和肛管，主要吸收水分与电解质，形成、贮存并排出粪便。",
        anatomyContrast:
            "中医「大肠传导糟粕」与解剖学大肠的排便功能相近，但「大肠主津」「与肺相表里」属于中医功能与藏象联系，不能理解为解剖上的肺—大肠直接通道。",
        location:
            "腹腔周缘呈框状围绕小肠：右下腹盲肠起，经升、横、降、乙状结肠至直肠（示意位置）。",
        caution: "结肠框的走向与长度为示意，不能作为腹部查体或内镜定位依据。",
    },
    {
        id: "bladder",
        name: "膀胱",
        fullName: "贮尿排尿、赖肾气化",
        category: "六腑",
        color: "#60a5fa",
        tcmFunctions: [
            "贮尿与排尿",
            "气化水液，依赖肾的气化与固摄",
            "与肾相表里",
        ],
        tcmSummary:
            "中医之「膀胱」贮尿排尿，其开合有度依赖肾的气化功能。护理观察常关注尿量、尿频尿急、排尿困难与水肿。",
        anatomy:
            "解剖学的膀胱是骨盆前部的肌性储尿器官，由输尿管接收尿液，经尿道排出。",
        anatomyContrast:
            "中医「膀胱气化」强调肾与膀胱协同完成水液代谢与排尿，不只是解剖学膀胱的储尿功能；排尿异常还需结合肾、脾、肺等藏象与西医检查综合判断。",
        location: "骨盆腔前部、耻骨联合后方；空虚时位于小骨盆内（示意位置）。",
        caution:
            "膀胱的大小随充盈状态变化，模型所示为示意形态，不用于导尿或穿刺定位。",
    },
];

export const ORGAN_BY_ID: ReadonlyMap<OrganId, ZangfuOrgan> = new Map(
    ORGANS.map((organ) => [organ.id, organ]),
);

/** 2D 静态示意图用的简化形状（世界坐标 x/y 与半径，单位同 3D 坐标） */
export type OrganFallbackShape = {
    x: number;
    y: number;
    rx: number;
    ry: number;
    rotate?: number;
};

export const ORGAN_FALLBACK_SHAPES: Record<OrganId, OrganFallbackShape[]> = {
    heart: [{ x: 0.075, y: 2.43, rx: 0.115, ry: 0.125 }],
    lung: [
        { x: -0.16, y: 2.5, rx: 0.105, ry: 0.17 },
        { x: 0.155, y: 2.49, rx: 0.095, ry: 0.16 },
    ],
    liver: [
        { x: -0.17, y: 2.16, rx: 0.15, ry: 0.085 },
        { x: 0.005, y: 2.18, rx: 0.1, ry: 0.06 },
    ],
    spleen: [{ x: 0.21, y: 2.17, rx: 0.07, ry: 0.085, rotate: 18 }],
    kidney: [
        { x: -0.175, y: 2.03, rx: 0.05, ry: 0.08 },
        { x: 0.175, y: 2.05, rx: 0.05, ry: 0.08 },
    ],
    stomach: [{ x: 0.03, y: 2.1, rx: 0.105, ry: 0.075, rotate: -22 }],
    smallIntestine: [{ x: -0.01, y: 1.9, rx: 0.12, ry: 0.085 }],
    largeIntestine: [
        { x: -0.155, y: 1.92, rx: 0.03, ry: 0.115 },
        { x: 0, y: 2.005, rx: 0.14, ry: 0.03 },
        { x: 0.155, y: 1.9, rx: 0.03, ry: 0.115 },
    ],
    bladder: [{ x: 0, y: 1.74, rx: 0.07, ry: 0.06 }],
    gallbladder: [{ x: -0.07, y: 2.15, rx: 0.03, ry: 0.05 }],
};

/** 2D 静态示意图的绘制顺序：由后向前，保证浅层器官覆盖深层器官 */
export const ORGAN_FALLBACK_ORDER: OrganId[] = [
    "kidney",
    "spleen",
    "lung",
    "largeIntestine",
    "smallIntestine",
    "liver",
    "bladder",
    "stomach",
    "heart",
    "gallbladder",
];

export const ANATOMY_DISCLAIMER =
    "3D 人体模型、经脉走向与穴位坐标均为教学示意，不能替代教材定位、体表标志触诊或临床操作规范；针刺、艾灸、放血等必须由具备资质的专业人员实施。";

export const ZANGFU_DISCLAIMER =
    "3D 脏腑模型的形态、大小与位置均为教学示意，不能用于临床定位；中医藏象功能是理论模型，不等同于现代解剖器官，临床诊疗与护理以教材和执业规范为准。";
