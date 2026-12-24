import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const FIGCRAFT_CLI = "C:\\Program Files\\ArtCraft\\FigCraft\\figcraft-cli.exe";
const DESIGN_DIR = path.join(ROOT, "design");
const PREVIEW_DIR = path.join(DESIGN_DIR, "previews");
const OUT_FIGCRAFT = path.join(DESIGN_DIR, "macrolens-demo.figcraft");
const TMP_PASS1 = path.join(DESIGN_DIR, ".tmp-pass1.json");
const TMP_PASS2 = path.join(DESIGN_DIR, ".tmp-pass2.json");

// ---------------------------------------------------------------------------
// 1. Design Tokens (Theme Variable Collection: Dark / Light)
// ---------------------------------------------------------------------------
const THEME_TOKENS = [
  { name: "bg/canvas", dark: "#09090B", light: "#F6F6F7", desc: "พื้นหลังหน้าจอหลัก" },
  { name: "bg/surface", dark: "#121215", light: "#FFFFFF", desc: "พื้นหลังการ์ด / Sheet" },
  { name: "bg/surface-elevated", dark: "#1C1C20", light: "#ECECEF", desc: "Input / การ์ดซ้อน" },
  { name: "border/subtle", dark: "#26262B", light: "#E2E2E6", desc: "เส้นขอบ 1px Hairline" },
  { name: "border/accent", dark: "#46464F", light: "#B4B4BE", desc: "ขอบเน้น AI / Active" },
  { name: "text/primary", dark: "#F5F5F7", light: "#111113", desc: "หัวข้อ / ตัวเลขหลัก" },
  { name: "text/secondary", dark: "#A1A1AA", light: "#52525B", desc: "คำอธิบาย / เวลา" },
  { name: "text/muted", dark: "#71717A", light: "#71717A", desc: "ข้อความรอง" },
  { name: "text/on-accent", dark: "#09090B", light: "#FFFFFF", desc: "ข้อความบนปุ่มสีหลัก" },
  { name: "accent/primary", dark: "#F5F5F7", light: "#111113", desc: "สีหลัก / Active / Kcal" },
  { name: "accent/primary-soft", dark: "#1F1F24", light: "#E8E8EC", desc: "พื้นหลัง Active" },
  { name: "accent/teal", dark: "#52B788", light: "#2D6A4F", desc: "โปรตีน / สำเร็จ" },
  { name: "accent/teal-soft", dark: "#13261E", light: "#E6F4EC", desc: "พื้นหลัง Teal Badge" },
  { name: "accent/amber", dark: "#D49A3A", light: "#B07818", desc: "Buffet / Carb / เตือน" },
  { name: "accent/amber-soft", dark: "#261E11", light: "#FBF3E4", desc: "พื้นหลัง Buffet / เตือน" },
  { name: "accent/rose", dark: "#D96B6B", light: "#B83B3B", desc: "Fat / Error / หมดโควตา" },
  { name: "accent/rose-soft", dark: "#281617", light: "#FCEAEA", desc: "พื้นหลัง Error Badge" },
];

const V = (name) => ({ $var: name });
const colVal = (c) => {
  if (typeof c !== "string") return c;
  if (c === "none" || c.startsWith("#")) return c;
  return V(c);
};

// ---------------------------------------------------------------------------
// 2. FigCraft Node Builders (Clean, Composable, Zero-Duplication)
// ---------------------------------------------------------------------------
const FONT_TH = "Noto Sans Thai";
const FONT_NUM = "Inter";

function txt(characters, opts = {}) {
  const {
    name,
    size = 13,
    weight = 400,
    color = "text/primary",
    numeric = false,
    align = "left",
    lineHeight,
    width,
    sizingH,
    opacity,
  } = opts;
  const props = {
    fontFamily: numeric ? FONT_NUM : FONT_TH,
    fontWeight: weight,
    fontSize: size,
    fill: colVal(color),
    textAlign: align,
  };
  if (numeric) props.features = { tnum: true };
  if (lineHeight) props.lineHeight = lineHeight;
  if (opacity !== undefined) props.opacity = opacity;
  if (sizingH) props.sizingH = sizingH;
  if (width) {
    props.textAutoResize = "height";
  }
  const node = { type: "text", text: characters, props };
  if (name) node.name = name;
  if (width) node.width = width;
  return node;
}

function vbox(name, {
  gap = 8,
  padding = 0,
  fill = "none",
  stroke,
  strokeWeight = 1,
  radius = 0,
  mainAlign = "min",
  crossAlign = "min",
  sizingH = "fill",
  sizingV = "hug",
  width,
  height,
  clip = false,
  opacity,
} = {}, children = []) {
  const props = {
    layout: "vertical",
    gap,
    padding,
    fill: colVal(fill),
    cornerRadius: radius,
    mainAlign,
    crossAlign,
    sizingH,
    sizingV,
  };
  if (stroke) {
    props.stroke = colVal(stroke);
    props.strokeWeight = strokeWeight;
    props.strokeAlign = "inside";
  }
  if (clip) props.clip = true;
  if (opacity !== undefined) props.opacity = opacity;
  const node = { type: "frame", name, props, children };
  if (width !== undefined) node.width = width;
  if (height !== undefined) node.height = height;
  return node;
}

function hbox(name, {
  gap = 8,
  padding = 0,
  fill = "none",
  stroke,
  strokeWeight = 1,
  radius = 0,
  mainAlign = "min",
  crossAlign = "center",
  sizingH = "fill",
  sizingV = "hug",
  width,
  height,
  clip = false,
  opacity,
} = {}, children = []) {
  const props = {
    layout: "horizontal",
    gap,
    padding,
    fill: colVal(fill),
    cornerRadius: radius,
    mainAlign,
    crossAlign,
    sizingH,
    sizingV,
  };
  if (stroke) {
    props.stroke = colVal(stroke);
    props.strokeWeight = strokeWeight;
    props.strokeAlign = "inside";
  }
  if (clip) props.clip = true;
  if (opacity !== undefined) props.opacity = opacity;
  const node = { type: "frame", name, props, children };
  if (width !== undefined) node.width = width;
  if (height !== undefined) node.height = height;
  return node;
}

function rect(name, { width, height, fill = "bg/surface-elevated", stroke, radius = 0, sizingH, sizingV, opacity } = {}) {
  const props = {
    fill: colVal(fill),
    cornerRadius: radius,
  };
  if (stroke) {
    props.stroke = colVal(stroke);
    props.strokeWeight = 1;
    props.strokeAlign = "inside";
  }
  if (sizingH) props.sizingH = sizingH;
  if (sizingV) props.sizingV = sizingV;
  if (opacity !== undefined) props.opacity = opacity;
  const node = { type: "rectangle", name, props };
  if (width !== undefined) node.width = width;
  if (height !== undefined) node.height = height;
  return node;
}

function ellipse(name, { width, height, fill = "accent/primary", stroke, strokeWeight = 1, arcStart, arcSweep, arcInner, opacity } = {}) {
  const props = {
    fill: colVal(fill),
  };
  if (stroke) {
    props.stroke = colVal(stroke);
    props.strokeWeight = strokeWeight;
  }
  if (arcStart !== undefined) props.arcStart = arcStart;
  if (arcSweep !== undefined) props.arcSweep = arcSweep;
  if (arcInner !== undefined) props.arcInner = arcInner;
  if (opacity !== undefined) props.opacity = opacity;
  return { type: "ellipse", name, width, height, props };
}

function vec(name, svgPath, { width, height, stroke = "text/primary", fill = "none", strokeWeight = 1.8 } = {}) {
  const props = {
    fill: colVal(fill),
    stroke: colVal(stroke),
    strokeWeight,
    strokeCap: "round",
    strokeJoin: "round",
  };
  return { type: "vector", name, path: svgPath, width, height, props };
}

function divider(name = "Divider") {
  return rect(name, { height: 1, fill: "border/subtle", sizingH: "fill", sizingV: "fixed" });
}

function badge(label, { bg = "accent/primary-soft", fg = "accent/primary", stroke, numeric = false, size = 11 } = {}) {
  return hbox(`Badge:${label}`, {
    padding: [3, 8, 3, 8],
    fill: bg,
    stroke,
    radius: 999,
    sizingH: "hug",
    sizingV: "hug",
  }, [
    txt(label, { size, weight: 600, color: fg, numeric }),
  ]);
}

function button(label, { variant = "primary", height = 44, size = 14, iconVec } = {}) {
  const map = {
    primary: { fill: "accent/primary", fg: "text/on-accent", stroke: undefined },
    secondary: { fill: "bg/surface-elevated", fg: "text/primary", stroke: "border/subtle" },
    danger: { fill: "accent/rose-soft", fg: "accent/rose", stroke: "accent/rose" },
    amber: { fill: "accent/amber-soft", fg: "accent/amber", stroke: "accent/amber" },
  };
  const cfg = map[variant] || map.primary;
  const kids = [];
  if (iconVec) kids.push(iconVec);
  kids.push(txt(label, { size, weight: 600, color: cfg.fg }));
  return hbox(`Btn:${label}`, {
    gap: 8,
    height,
    padding: [0, 14, 0, 14],
    fill: cfg.fill,
    stroke: cfg.stroke,
    radius: 12,
    mainAlign: "center",
    crossAlign: "center",
    sizingH: "fill",
    sizingV: "fixed",
  }, kids);
}

// Minimal vector icon paths (16x16 / 20x20 viewbox)
const ICONS = {
  lens: "M8 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6z",
  camera: "M2 5a2 2 0 0 1 2-2h1.5l1-1.5h3L10.5 3H12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5zm6 1.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  spark: "M8 1l1.8 4.2L14 7l-4.2 1.8L8 13l-1.8-4.2L2 7l4.2-1.8L8 1z",
  bowl: "M2 8h12a6 6 0 0 1-12 0zm2-3c0-1 1-1.5 1-2.5M8 5c0-1 1-1.5 1-2.5M12 5c0-1 1-1.5 1-2.5",
  star: "M8 1.5l2 4 4.5.7-3.2 3.1.8 4.5L8 11.7 3.9 13.8l.8-4.5L1.5 6.2 6 5.5 8 1.5z",
  scale: "M3 3h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm5 2.5a2.5 2.5 0 0 0-2.5 2.5h5A2.5 2.5 0 0 0 8 5.5z",
  chart: "M2 13V9m4 4V6m4 7V4m4 9V7",
  gear: "M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm0-3.5v1.5m0 9V14M2 8h1.5m9 0H14M3.8 3.8l1 1m6.4 6.4l1 1m0-8.4l-1 1M4.8 11.2l-1 1",
  plus: "M8 2.5v11M2.5 8h11",
  warn: "M8 2L1.5 13.5h13L8 2zm0 4.5v3.5m0 2h.01",
  search: "M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm3.6-1.4L14 14",
  calendar: "M3 4h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm0 3h10M5 2v3m6-3v3",
  share: "M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM4 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm8 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5.8 7.1l4.4-1.7M5.8 8.9l4.4 3.2",
  shield: "M8 1.5l5 2v4c0 3.2-2.2 5.6-5 6.8-2.8-1.2-5-3.6-5-6.8v-4l5-2z",
  google: "M13.5 8.1c0-.4 0-.8-.1-1.1H8v2.2h3.1a2.7 2.7 0 0 1-1.2 1.8v1.5h1.9c1.1-1 1.7-2.6 1.7-4.4z",
};

// ---------------------------------------------------------------------------
// 3. Shared UI Patterns (Reusable across Screens & Components)
// ---------------------------------------------------------------------------
function statusBar() {
  return hbox("StatusBar", {
    height: 44,
    padding: [12, 20, 4, 20],
    mainAlign: "spaceBetween",
    crossAlign: "center",
    sizingH: "fill",
    sizingV: "fixed",
  }, [
    txt("9:41", { size: 13, weight: 600, numeric: true, color: "text/primary" }),
    hbox("StatusIcons", { gap: 6, sizingH: "hug", sizingV: "hug" }, [
      rect("Sig1", { width: 3, height: 6, fill: "text/primary", radius: 1 }),
      rect("Sig2", { width: 3, height: 8, fill: "text/primary", radius: 1 }),
      rect("Sig3", { width: 3, height: 10, fill: "text/primary", radius: 1 }),
      rect("Battery", { width: 20, height: 10, fill: "none", stroke: "text/secondary", radius: 3 }),
    ]),
  ]);
}

function bottomNav(activeTab = "log") {
  const tabs = [
    { key: "log", label: "บันทึก", icon: ICONS.bowl },
    { key: "history", label: "ประวัติ", icon: ICONS.calendar },
    { key: "add", isFab: true },
    { key: "body", label: "สัดส่วน", icon: ICONS.scale },
    { key: "settings", label: "ตั้งค่า", icon: ICONS.gear },
  ];
  return vbox("BottomNavWrap", {
    gap: 0,
    fill: "bg/surface",
    sizingH: "fill",
    sizingV: "hug",
  }, [
    divider("NavTopBorder"),
    hbox("BottomNav", {
      height: 76,
      padding: [8, 12, 14, 12],
      mainAlign: "spaceBetween",
      crossAlign: "center",
      sizingH: "fill",
      sizingV: "fixed",
    }, tabs.map((t) => {
      if (t.isFab) {
        return hbox("FAB_Add", {
          width: 48,
          height: 48,
          fill: "accent/primary",
          radius: 16,
          mainAlign: "center",
          crossAlign: "center",
          sizingH: "fixed",
          sizingV: "fixed",
        }, [
          vec("Plus", ICONS.plus, { width: 20, height: 20, stroke: "text/on-accent", strokeWeight: 2.4 }),
        ]);
      }
      const isActive = t.key === activeTab;
      const col = isActive ? "accent/primary" : "text/muted";
      return vbox(`Tab:${t.key}`, {
        gap: 4,
        width: 58,
        mainAlign: "center",
        crossAlign: "center",
        sizingH: "fixed",
        sizingV: "hug",
      }, [
        vec(`Icon:${t.key}`, t.icon, { width: 18, height: 18, stroke: col, strokeWeight: isActive ? 2.1 : 1.7 }),
        txt(t.label, { size: 11, weight: isActive ? 700 : 500, color: col }),
      ]);
    })),
  ]);
}

function phoneScreen(name, x, y, bodyChildren, { activeTab = "log", showNav = true, showStatus = true } = {}) {
  const children = [];
  if (showStatus) children.push(statusBar());
  children.push(
    vbox("ScreenContent", {
      gap: 12,
      padding: [4, 16, 12, 16],
      sizingH: "fill",
      sizingV: "fill",
      clip: true,
    }, bodyChildren)
  );
  if (showNav) {
    children.push(bottomNav(activeTab));
  } else {
    children.push(
      hbox("HomeIndicatorBar", {
        height: 24,
        mainAlign: "center",
        crossAlign: "center",
        sizingH: "fill",
        sizingV: "fixed",
      }, [
        rect("Indicator", { width: 134, height: 5, fill: "border/subtle", radius: 99 }),
      ])
    );
  }
  return {
    type: "frame",
    name,
    x,
    y,
    width: 390,
    height: 844,
    props: {
      layout: "vertical",
      gap: 0,
      padding: 0,
      fill: V("bg/canvas"),
      stroke: V("border/subtle"),
      strokeWeight: 1,
      strokeAlign: "inside",
      cornerRadius: 40,
      clip: true,
    },
    children,
  };
}

// ---------------------------------------------------------------------------
// 4. Individual Screen Builders (8 Dark + 3 Light Reuse)
// ---------------------------------------------------------------------------
function v2Header(title, rightText, dotColor) {
  const rightChildren = [];
  if (dotColor) {
    rightChildren.push(ellipse(`Dot:${title}`, { width: 6, height: 6, fill: dotColor }));
  }
  if (rightText) {
    rightChildren.push(txt(rightText, { size: 12, weight: 600, numeric: true, color: "text/secondary" }));
  }
  return hbox(`V2Header:${title}`, {
    height: 36,
    padding: [2, 0, 2, 0],
    mainAlign: "spaceBetween",
    crossAlign: "center",
    sizingH: "fill",
    sizingV: "fixed",
  }, [
    txt(title, { size: 18, weight: 700, color: "text/primary" }),
    ...(rightChildren.length > 0 ? [hbox(`V2HeaderRight:${title}`, { gap: 6, crossAlign: "center", sizingH: "hug" }, rightChildren)] : []),
  ]);
}

function v2MacroCol(label, cur, tgt, colorToken, pct) {
  const trackW = 90;
  const fillW = Math.max(8, Math.round(trackW * Math.min(1, pct)));
  return vbox(`V2Macro:${label}`, { gap: 5, sizingH: "fill", sizingV: "hug" }, [
    txt(label, { size: 11, weight: 500, color: "text/secondary" }),
    hbox(`V2MVal:${label}`, { gap: 2, crossAlign: "baseline", sizingH: "hug" }, [
      txt(cur, { size: 16, weight: 700, numeric: true, color: "text/primary" }),
      txt(`/${tgt}g`, { size: 11, weight: 400, numeric: true, color: "text/muted" }),
    ]),
    hbox(`V2Track:${label}`, {
      height: 4,
      fill: "bg/surface-elevated",
      radius: 99,
      sizingH: "fill",
      sizingV: "fixed",
      clip: true,
    }, [
      rect(`V2Fill:${label}`, { width: fillW, height: 4, fill: colorToken, radius: 99, sizingH: "fixed", sizingV: "fixed" }),
    ]),
  ]);
}

function v2HeroSummaryCard() {
  return vbox("V2HeroCard", {
    gap: 14,
    padding: 18,
    fill: "bg/surface",
    stroke: "border/subtle",
    radius: 18,
  }, [
    hbox("V2KcalRow", { mainAlign: "spaceBetween", crossAlign: "baseline", sizingH: "fill" }, [
      hbox("V2KcalMain", { gap: 6, crossAlign: "baseline", sizingH: "hug" }, [
        txt("1,640", { size: 34, weight: 700, numeric: true, color: "text/primary" }),
        txt("/ 2,200 kcal", { size: 13, weight: 500, numeric: true, color: "text/secondary" }),
      ]),
      txt("เหลือ 560", { size: 13, weight: 600, numeric: true, color: "accent/teal" }),
    ]),
    hbox("V2KcalTrack", {
      height: 7,
      fill: "bg/surface-elevated",
      radius: 99,
      sizingH: "fill",
      sizingV: "fixed",
      clip: true,
    }, [
      rect("V2KcalFill", { width: 242, height: 7, fill: "accent/primary", radius: 99, sizingH: "fixed", sizingV: "fixed" }),
    ]),
    divider("V2HeroDiv"),
    hbox("V2MacroRow", { gap: 14, sizingH: "fill" }, [
      v2MacroCol("โปรตีน", "118", "140", "accent/teal", 0.84),
      v2MacroCol("คาร์บ", "162", "220", "accent/amber", 0.74),
      v2MacroCol("ไขมัน", "52", "70", "accent/rose", 0.74),
    ]),
  ]);
}

function v2MealRow(m, isLast = false) {
  return vbox(`V2MealWrap:${m.title}`, { gap: 0, sizingH: "fill" }, [
    hbox(`V2Meal:${m.title}`, {
      gap: 12,
      padding: [11, 0, 11, 0],
      mainAlign: "spaceBetween",
      crossAlign: "min",
      sizingH: "fill",
    }, [
      txt(m.time, { size: 12, weight: 500, numeric: true, color: "text/muted", width: 42 }),
      vbox(`V2MealBody:${m.title}`, { gap: 3, sizingH: "fill" }, [
        hbox(`V2MealTitleRow:${m.title}`, { gap: 6, crossAlign: "center", sizingH: "fill" }, [
          txt(m.title, { size: 14, weight: 600, color: "text/primary" }),
          ...(m.isFav ? [vec(`V2Fav:${m.title}`, ICONS.star, { width: 12, height: 12, stroke: "accent/amber", fill: "accent/amber" })] : []),
          ...(m.isBuffet ? [badge("Buffet", { bg: "accent/amber-soft", fg: "accent/amber", size: 10 })] : []),
        ]),
        txt(m.meta, { size: 11, weight: 400, numeric: true, color: "text/muted" }),
      ]),
      vbox(`V2MealKcal:${m.title}`, { gap: 0, crossAlign: "max", sizingH: "hug" }, [
        txt(m.kcal, { size: 15, weight: 700, numeric: true, color: "text/primary" }),
        txt("kcal", { size: 10, weight: 400, color: "text/muted" }),
      ]),
    ]),
    ...(isLast ? [] : [divider(`V2Div:${m.title}`)]),
  ]);
}

function buildScreen01Login(x, y) {
  const specs = [
    { num: "01", title: "AI Vision วิเคราะห์อาหารไทย", sub: "แยกส่วนประกอบ Breakdown + ตัวคูณ 0.5x / 1x / 1.5x" },
    { num: "02", title: "กันรูปซ้ำอัจฉริยะ 2 ระดับ", sub: "บล็อกไฟล์ซ้ำทันที และเตือนมื้อเดียวกันภายใน 2 นาที" },
    { num: "03", title: "Weekly Trend & Lean Mass", sub: "เฉลี่ยตามวันที่บันทึกจริง ลดความผันผวนรายวัน" },
  ];
  return phoneScreen("01 Login", x, y, [
    vbox("LoginCenter", {
      gap: 24,
      padding: [36, 4, 8, 4],
      mainAlign: "spaceBetween",
      sizingH: "fill",
      sizingV: "fill",
    }, [
      vbox("HeroBrand", { gap: 12, crossAlign: "center", sizingH: "fill" }, [
        hbox("BigLogo", {
          width: 56,
          height: 56,
          fill: "bg/surface",
          stroke: "border/subtle",
          radius: 16,
          mainAlign: "center",
          crossAlign: "center",
          sizingH: "fixed",
          sizingV: "fixed",
        }, [
          vec("BigLens", ICONS.lens, { width: 28, height: 28, stroke: "accent/primary", strokeWeight: 2.2 }),
        ]),
        txt("MacroLens", { size: 30, weight: 700, numeric: true, color: "text/primary", align: "center" }),
        txt("ติดตามโภชนาการจากรูปถ่ายด้วย AI\nและแนวโน้มสัดส่วนร่างกายรายสัปดาห์", {
          size: 14,
          color: "text/secondary",
          align: "center",
          width: 310,
        }),
      ]),
      vbox("SpecList", { gap: 0, sizingH: "fill" }, specs.map((s, idx) => vbox(`SpecWrap:${s.num}`, { gap: 0, sizingH: "fill" }, [
        hbox(`SpecRow:${s.num}`, { gap: 12, padding: [14, 0, 14, 0], crossAlign: "min", sizingH: "fill" }, [
          txt(s.num, { size: 12, weight: 700, numeric: true, color: "text/muted", width: 26 }),
          vbox(`SpecTxt:${s.num}`, { gap: 3, sizingH: "fill" }, [
            txt(s.title, { size: 14, weight: 600, color: "text/primary" }),
            txt(s.sub, { size: 12, color: "text/secondary", width: 280 }),
          ]),
        ]),
        ...(idx === specs.length - 1 ? [] : [divider(`SpecDiv:${s.num}`)]),
      ]))),
      vbox("LoginActions", { gap: 10, sizingH: "fill" }, [
        button("เข้าสู่ระบบด้วย Google", {
          variant: "primary",
          height: 48,
          size: 15,
          iconVec: vec("GIcon", ICONS.google, { width: 18, height: 18, stroke: "text/on-accent", strokeWeight: 2.2 }),
        }),
        txt("โควตา AI ฟรี 3 ครั้ง/วัน • กรอกมือ & กินบ่อยไม่จำกัด", {
          size: 11,
          color: "text/muted",
          align: "center",
          sizingH: "fill",
        }),
      ]),
    ]),
  ], { showNav: false });
}

function buildScreen02DailyLog(x, y, name = "02 Daily Food Log (Home)") {
  const weekDays = [
    { d: "จ", n: "14", logged: true },
    { d: "อ", n: "15", logged: true },
    { d: "พ", n: "16", logged: true },
    { d: "พฤ", n: "17", active: true, logged: true },
    { d: "ศ", n: "18" },
    { d: "ส", n: "19" },
    { d: "อา", n: "20" },
  ];

  const meals = [
    { time: "08:30", title: "ลาเต้เย็นไม่หวาน", kcal: "95", meta: "P 5 · C 7 · F 5  ·  Text AI", hasPhoto: false },
    { time: "12:14", title: "ข้าวกะเพราอกไก่ไข่ดาว", kcal: "585", meta: "P 42 · C 58 · F 18  ·  Photo AI · จากรูป EXIF", isFav: true, hasPhoto: true },
    { time: "15:40", title: "อกไก่พริกไทยดำ 7-11", kcal: "110", meta: "P 22 · C 2 · F 1.5  ·  Photo AI · เวลาอัปโหลด", isFav: true, hasPhoto: true },
    { time: "19:10", title: "ชาบูหมาล่า (บุฟเฟ่ต์)", kcal: "850", meta: "P 49 · C 95 · F 27.5  ·  Buffet · กำหนดเอง", isBuffet: true, hasPhoto: false },
  ];

  const macroCol = (label, cur, tgt, colorToken, pct) => {
    const trackW = 90;
    const fillW = Math.max(8, Math.round(trackW * Math.min(1, pct)));
    return vbox(`V2Macro:${label}`, { gap: 5, sizingH: "fill", sizingV: "hug" }, [
      txt(label, { size: 11, weight: 500, color: "text/secondary" }),
      hbox(`V2MVal:${label}`, { gap: 2, crossAlign: "baseline", sizingH: "hug" }, [
        txt(cur, { size: 16, weight: 700, numeric: true, color: "text/primary" }),
        txt(`/${tgt}g`, { size: 11, weight: 400, numeric: true, color: "text/muted" }),
      ]),
      hbox(`V2Track:${label}`, {
        height: 4,
        fill: "bg/surface-elevated",
        radius: 99,
        sizingH: "fill",
        sizingV: "fixed",
        clip: true,
      }, [
        rect(`V2Fill:${label}`, { width: fillW, height: 4, fill: colorToken, radius: 99, sizingH: "fixed", sizingV: "fixed" }),
      ]),
    ]);
  };

  const mealRow = (m, isLast) => vbox(`V2MealWrap:${m.title}`, { gap: 0, sizingH: "fill" }, [
    hbox(`V2Meal:${m.title}`, {
      gap: 10,
      padding: [10, 0, 10, 0],
      mainAlign: "spaceBetween",
      crossAlign: "center",
      sizingH: "fill",
    }, [
      txt(m.time, { size: 11, weight: 500, numeric: true, color: "text/muted", width: 38 }),
      hbox(`V2Thumb:${m.title}`, {
        width: 42,
        height: 42,
        fill: m.hasPhoto ? "accent/teal-soft" : "bg/surface-elevated",
        stroke: m.hasPhoto ? "accent/teal" : "border/subtle",
        radius: 10,
        mainAlign: "center",
        crossAlign: "center",
        sizingH: "fixed",
        sizingV: "fixed",
      }, [
        vec(`V2ThumbIcon:${m.title}`, m.hasPhoto ? ICONS.camera : (m.isBuffet ? ICONS.bowl : ICONS.spark), {
          width: 16,
          height: 16,
          stroke: m.hasPhoto ? "accent/teal" : "text/muted",
        }),
      ]),
      vbox(`V2MealBody:${m.title}`, { gap: 4, sizingH: "fill" }, [
        hbox(`V2MealTitleRow:${m.title}`, { gap: 6, crossAlign: "center", sizingH: "fill" }, [
          txt(m.title, { size: 13, weight: 600, color: "text/primary" }),
          ...(m.isFav ? [vec(`V2Fav:${m.title}`, ICONS.star, { width: 12, height: 12, stroke: "accent/amber", fill: "accent/amber" })] : []),
          ...(m.isBuffet ? [badge("Buffet", { bg: "accent/amber-soft", fg: "accent/amber", size: 10 })] : []),
        ]),
        hbox(`V2MacroSplit:${m.title}`, { gap: 8, crossAlign: "center", sizingH: "hug" }, [
          hbox(`V2P:${m.title}`, { gap: 3, crossAlign: "center", sizingH: "hug" }, [
            ellipse(`V2PDot:${m.title}`, { width: 5, height: 5, fill: "accent/teal" }),
            txt("42g", { size: 10, weight: 600, numeric: true, color: "accent/teal" }),
          ]),
          hbox(`V2C:${m.title}`, { gap: 3, crossAlign: "center", sizingH: "hug" }, [
            ellipse(`V2CDot:${m.title}`, { width: 5, height: 5, fill: "accent/amber" }),
            txt("58g", { size: 10, weight: 600, numeric: true, color: "accent/amber" }),
          ]),
          hbox(`V2F:${m.title}`, { gap: 3, crossAlign: "center", sizingH: "hug" }, [
            ellipse(`V2FDot:${m.title}`, { width: 5, height: 5, fill: "accent/rose" }),
            txt("18g", { size: 10, weight: 600, numeric: true, color: "accent/rose" }),
          ]),
        ]),
        hbox(`V2SplitBar:${m.title}`, { gap: 2, height: 3, sizingH: "fill", sizingV: "fixed", radius: 99, clip: true }, [
          rect(`V2SB_P:${m.title}`, { width: 58, height: 3, fill: "accent/teal", sizingH: "fixed", sizingV: "fixed" }),
          rect(`V2SB_C:${m.title}`, { width: 78, height: 3, fill: "accent/amber", sizingH: "fixed", sizingV: "fixed" }),
          rect(`V2SB_F:${m.title}`, { width: 42, height: 3, fill: "accent/rose", sizingH: "fixed", sizingV: "fixed" }),
        ]),
      ]),
      vbox(`V2MealKcal:${m.title}`, { gap: 0, crossAlign: "max", sizingH: "hug" }, [
        txt(m.kcal, { size: 15, weight: 700, numeric: true, color: "text/primary" }),
        txt("kcal", { size: 10, weight: 400, color: "text/muted" }),
      ]),
    ]),
    ...(isLast ? [] : [divider(`V2Div:${m.title}`)]),
  ]);

  return phoneScreen(name, x, y, [
    // 1. Clean Borderless Header
    hbox("V2Header", {
      height: 36,
      padding: [2, 0, 2, 0],
      mainAlign: "spaceBetween",
      crossAlign: "center",
      sizingH: "fill",
      sizingV: "fixed",
    }, [
      hbox("V2HeaderLeft", { gap: 8, crossAlign: "center", sizingH: "hug" }, [
        txt("พฤ. 17 ธ.ค. ▾", { size: 17, weight: 700, color: "text/primary" }),
      ]),
      hbox("V2HeaderRight", { gap: 6, crossAlign: "center", sizingH: "hug" }, [
        ellipse("V2QuotaDot", { width: 6, height: 6, fill: "accent/teal" }),
        txt("AI 2/3", { size: 12, weight: 600, numeric: true, color: "text/secondary" }),
      ]),
    ]),
    // 2. Borderless 7-Day Weekly Strip with < > week shift
    hbox("V2WeekStripWrap", {
      gap: 4,
      padding: [2, 0, 4, 0],
      mainAlign: "spaceBetween",
      crossAlign: "center",
      sizingH: "fill",
    }, [
      txt("‹", { size: 18, weight: 700, color: "text/secondary", width: 16, align: "center" }),
      hbox("V2WeekStrip", {
        gap: 2,
        mainAlign: "spaceBetween",
        crossAlign: "center",
        sizingH: "fill",
      }, weekDays.map((w) => vbox(`V2Day:${w.n}`, {
        gap: 4,
        width: 42,
        padding: [7, 0, 7, 0],
        fill: w.active ? "accent/primary" : "none",
        radius: 12,
        crossAlign: "center",
        sizingH: "fixed",
        sizingV: "hug",
        opacity: !w.logged && !w.active ? 0.55 : 1,
      }, [
        txt(w.d, { size: 10, weight: w.active ? 700 : 500, color: w.active ? "text/on-accent" : "text/muted" }),
        txt(w.n, { size: 14, weight: w.active ? 700 : 600, numeric: true, color: w.active ? "text/on-accent" : "text/secondary" }),
        ellipse(`V2Dot:${w.n}`, {
          width: 4,
          height: 4,
          fill: w.active ? "text/on-accent" : "text/muted",
          opacity: w.logged ? 1 : 0,
        }),
      ]))),
      txt("›", { size: 18, weight: 700, color: "text/secondary", width: 16, align: "center" }),
    ]),
    // 3. Single Calm Hero Calorie & Macro Card
    vbox("V2HeroCard", {
      gap: 14,
      padding: 18,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 18,
    }, [
      hbox("V2KcalRow", { mainAlign: "spaceBetween", crossAlign: "baseline", sizingH: "fill" }, [
        hbox("V2KcalMain", { gap: 6, crossAlign: "baseline", sizingH: "hug" }, [
          txt("1,640", { size: 34, weight: 700, numeric: true, color: "text/primary" }),
          txt("/ 2,200 kcal", { size: 13, weight: 500, numeric: true, color: "text/secondary" }),
        ]),
        txt("เหลือ 560", { size: 13, weight: 600, numeric: true, color: "accent/teal" }),
      ]),
      hbox("V2KcalTrack", {
        height: 7,
        fill: "bg/surface-elevated",
        radius: 99,
        sizingH: "fill",
        sizingV: "fixed",
        clip: true,
      }, [
        rect("V2KcalFill", { width: 242, height: 7, fill: "accent/primary", radius: 99, sizingH: "fixed", sizingV: "fixed" }),
      ]),
      divider("V2HeroDiv"),
      hbox("V2MacroRow", { gap: 14, sizingH: "fill" }, [
        macroCol("โปรตีน", "118", "140", "accent/teal", 0.84),
        macroCol("คาร์บ", "162", "220", "accent/amber", 0.74),
        macroCol("ไขมัน", "52", "70", "accent/rose", 0.74),
      ]),
    ]),
    // 4. Spacious Section Header + Borderless Hairline List
    vbox("V2MealsSection", { gap: 4, padding: [8, 0, 0, 0], sizingH: "fill" }, [
      hbox("V2MealsHeader", { padding: [0, 0, 4, 0], mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("มื้ออาหารวันนี้", { size: 14, weight: 700, color: "text/primary" }),
        txt("4 รายการ", { size: 12, weight: 500, numeric: true, color: "text/muted" }),
      ]),
      ...meals.map((m, idx) => mealRow(m, idx === meals.length - 1)),
    ]),
  ], { activeTab: "log" });
}

function buildScreen03AddFood(x, y) {
  return phoneScreen("03 Add Food Sheet (4 Channels)", x, y, [
    hbox("BgPeek", {
      height: 48,
      padding: [8, 12, 8, 12],
      fill: "bg/surface",
      radius: 14,
      mainAlign: "spaceBetween",
      opacity: 0.45,
    }, [
      txt("1,640 / 2,200 kcal", { size: 14, weight: 700, numeric: true, color: "text/primary" }),
      txt("AI 2/3", { size: 12, weight: 600, numeric: true, color: "text/secondary" }),
    ]),
    vbox("AddFoodSheet", {
      gap: 11,
      padding: 16,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 24,
      sizingH: "fill",
      sizingV: "fill",
    }, [
      hbox("SheetHandleWrap", { mainAlign: "center", sizingH: "fill" }, [
        rect("SheetHandle", { width: 40, height: 4, fill: "border/subtle", radius: 99 }),
      ]),
      hbox("SheetHeader", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("บันทึกมื้ออาหาร", { size: 18, weight: 700, color: "text/primary" }),
        hbox("SheetQuota", { gap: 6, crossAlign: "center", sizingH: "hug" }, [
          ellipse("SheetQDot", { width: 6, height: 6, fill: "accent/teal" }),
          txt("AI 2/3", { size: 12, weight: 600, numeric: true, color: "text/secondary" }),
        ]),
      ]),
      hbox("PastDateBanner", {
        padding: [7, 10, 7, 10],
        fill: "accent/amber-soft",
        stroke: "accent/amber",
        radius: 10,
        mainAlign: "spaceBetween",
        crossAlign: "center",
        sizingH: "fill",
      }, [
        txt("กำลังบันทึกให้ อ. 15 ธ.ค.", { size: 11, weight: 600, color: "accent/amber" }),
        txt("สลับเป็นวันนี้", { size: 10, weight: 700, color: "text/primary" }),
      ]),
      hbox("ChannelTabs", {
        gap: 3,
        padding: 4,
        fill: "bg/surface-elevated",
        radius: 12,
        sizingH: "fill",
      }, [
        hbox("TabPhoto", { padding: [7, 4, 7, 4], fill: "accent/primary", radius: 9, mainAlign: "center", sizingH: "fill" }, [
          txt("รูปภาพ", { size: 10, weight: 700, color: "text/on-accent" }),
        ]),
        hbox("TabBarcode", { padding: [7, 4, 7, 4], radius: 9, mainAlign: "center", sizingH: "fill" }, [
          txt("ฉลาก/โค้ด", { size: 10, weight: 600, color: "text/secondary" }),
        ]),
        hbox("TabText", { padding: [7, 4, 7, 4], radius: 9, mainAlign: "center", sizingH: "fill" }, [
          txt("พิมพ์ AI", { size: 10, weight: 600, color: "text/secondary" }),
        ]),
        hbox("TabManual", { padding: [7, 4, 7, 4], radius: 9, mainAlign: "center", sizingH: "fill" }, [
          txt("กรอกมือ", { size: 10, weight: 600, color: "text/secondary" }),
        ]),
        hbox("TabQuick", { padding: [7, 4, 7, 4], radius: 9, mainAlign: "center", sizingH: "fill" }, [
          txt("กินบ่อย ★", { size: 10, weight: 600, color: "text/secondary" }),
        ]),
      ]),
      vbox("PhotoPreviewCard", {
        gap: 8,
        padding: 10,
        fill: "bg/canvas",
        stroke: "border/accent",
        radius: 14,
        sizingH: "fill",
      }, [
        hbox("EncodedImgBanner", {
          height: 70,
          padding: 10,
          fill: "bg/surface-elevated",
          stroke: "border/subtle",
          radius: 10,
          mainAlign: "spaceBetween",
          crossAlign: "max",
          sizingH: "fill",
          sizingV: "fixed",
        }, [
          hbox("EncodedImgLeft", { gap: 8, crossAlign: "center", sizingH: "hug" }, [
            vec("EncodedCam", ICONS.camera, { width: 18, height: 18, stroke: "accent/teal" }),
            txt("ภาพที่ Encode แล้ว (WebP)", { size: 12, weight: 600, color: "text/primary" }),
          ]),
          badge("768×576 · 62 KB", { bg: "bg/surface", fg: "text/secondary", numeric: true, size: 10 }),
        ]),
        hbox("DateSourceRow", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
          txt("20 ธ.ค. · 12:14 น.", { size: 11, weight: 600, numeric: true, color: "text/primary" }),
          badge("จากวัน-เวลาในรูป (EXIF)", { bg: "accent/teal-soft", fg: "accent/teal", size: 10 }),
        ]),
      ]),
      hbox("BuffetToggleCard", {
        gap: 10,
        padding: 12,
        fill: "bg/surface-elevated",
        stroke: "border/subtle",
        radius: 12,
        mainAlign: "spaceBetween",
        crossAlign: "center",
      }, [
        vbox("BuffetTxt", { gap: 2, sizingH: "fill" }, [
          txt("โหมดมื้อบุฟเฟ่ต์ (Buffet)", { size: 13, weight: 600, color: "text/primary" }),
          txt("ข้าม AI ไม่เสียโควตา • ใช้ค่า Preset 4 Macro", { size: 11, color: "text/muted" }),
        ]),
        hbox("ToggleOff", {
          width: 40,
          height: 22,
          padding: 2,
          fill: "bg/canvas",
          stroke: "border/subtle",
          radius: 99,
          mainAlign: "min",
          crossAlign: "center",
          sizingH: "fixed",
          sizingV: "fixed",
        }, [
          ellipse("Knob", { width: 18, height: 18, fill: "text/secondary" }),
        ]),
      ]),
      vbox("NoteBox", { gap: 5, sizingH: "fill" }, [
        txt("หมายเหตุถึง AI (ไม่บังคับ)", { size: 12, weight: 600, color: "text/secondary" }),
        hbox("NoteInput", {
          padding: 10,
          fill: "bg/surface-elevated",
          stroke: "border/subtle",
          radius: 10,
          sizingH: "fill",
        }, [
          txt("ข้าวครึ่งจาน ไม่กินหนังไก่", { size: 12, color: "text/primary" }),
        ]),
      ]),
      vbox("QuickStrip", { gap: 6, sizingH: "fill" }, [
        txt("เพิ่มด่วน (ฟรี ไม่หักโควตา)", { size: 12, weight: 600, color: "text/secondary" }),
        hbox("QuickChips", { gap: 8, sizingH: "fill" }, [
          hbox("Q1", { padding: [8, 10, 8, 10], fill: "bg/surface-elevated", stroke: "border/subtle", radius: 10, sizingH: "fill" }, [
            txt("★ อกไก่ 7-11 · 110", { size: 11, weight: 600, numeric: true, color: "text/primary" }),
          ]),
          hbox("Q2", { padding: [8, 10, 8, 10], fill: "bg/surface-elevated", stroke: "border/subtle", radius: 10, sizingH: "fill" }, [
            txt("★ เวย์ 1 สกู๊ป · 120", { size: 11, weight: 600, numeric: true, color: "text/primary" }),
          ]),
        ]),
      ]),
      button("วิเคราะห์สารอาหารด้วย AI", {
        variant: "primary",
        height: 44,
        iconVec: vec("BtnSpark", ICONS.spark, { width: 16, height: 16, stroke: "text/on-accent" }),
      }),
    ]),
  ], { showNav: false });
}

function buildScreen04AIPreview(x, y, name = "04 AI Preview & Confirm") {
  const breakdownItems = [
    { item: "ข้าวสวยหอมมะลิ", portion: "150 กรัม", kcal: "195", meta: "P4 · C42 · F0.5" },
    { item: "อกไก่ผัดกะเพรา", portion: "140 กรัม", kcal: "235", meta: "P31 · C12 · F7" },
    { item: "ไข่ดาว (ทอดน้ำมันน้อย)", portion: "1 ฟอง", kcal: "105", meta: "P7 · C1 · F8" },
  ];

  return phoneScreen(name, x, y, [
    v2Header("‹ ตรวจสอบก่อนบันทึก", "12:14 · EXIF"),
    // Encoded Food Image Banner
    hbox("PreviewImageBanner", {
      height: 68,
      padding: 10,
      fill: "bg/surface-elevated",
      stroke: "border/subtle",
      radius: 16,
      mainAlign: "spaceBetween",
      crossAlign: "max",
      sizingH: "fill",
      sizingV: "fixed",
    }, [
      hbox("PreviewImgLabel", { gap: 8, crossAlign: "center", sizingH: "hug" }, [
        vec("PreviewImgCam", ICONS.camera, { width: 18, height: 18, stroke: "accent/teal" }),
        txt("รูปอาหารหลัง Encode (WebP)", { size: 12, weight: 600, color: "text/primary" }),
      ]),
      badge("แตะขยาย", { bg: "bg/surface", fg: "text/secondary", size: 10 }),
    ]),
    // Single Calm Dish Hero Card
    vbox("PreviewDishCard", {
      gap: 10,
      padding: 14,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 16,
    }, [
      hbox("DishTopRow", { mainAlign: "spaceBetween", crossAlign: "baseline", sizingH: "fill" }, [
        txt("ข้าวกะเพราอกไก่ไข่ดาว", { size: 16, weight: 700, color: "text/primary" }),
        hbox("DishKcal", { gap: 4, crossAlign: "baseline", sizingH: "hug" }, [
          txt("585", { size: 20, weight: 700, numeric: true, color: "text/primary" }),
          txt("kcal", { size: 11, color: "text/muted" }),
        ]),
      ]),
      hbox("DishMacrosInline", { gap: 16, sizingH: "fill" }, [
        txt("โปรตีน 42g", { size: 12, weight: 600, numeric: true, color: "accent/teal" }),
        txt("คาร์บ 58g", { size: 12, weight: 600, numeric: true, color: "accent/amber" }),
        txt("ไขมัน 18g", { size: 12, weight: 600, numeric: true, color: "accent/rose" }),
      ]),
      hbox("MultiRow", { gap: 6, sizingH: "fill" }, [
        hbox("M05", { height: 32, fill: "bg/surface-elevated", radius: 9, mainAlign: "center", crossAlign: "center", sizingH: "fill", sizingV: "fixed" }, [
          txt("0.5x", { size: 11, weight: 600, numeric: true, color: "text/secondary" }),
        ]),
        hbox("M10", { height: 32, fill: "accent/primary", radius: 9, mainAlign: "center", crossAlign: "center", sizingH: "fill", sizingV: "fixed" }, [
          txt("1x (เต็มจาน)", { size: 11, weight: 700, numeric: true, color: "text/on-accent" }),
        ]),
        hbox("M15", { height: 32, fill: "bg/surface-elevated", radius: 9, mainAlign: "center", crossAlign: "center", sizingH: "fill", sizingV: "fixed" }, [
          txt("1.5x", { size: 11, weight: 600, numeric: true, color: "text/secondary" }),
        ]),
      ]),
    ]),
    // AI Visual Explanation Card
    vbox("AiExplainCard", {
      gap: 4,
      padding: 10,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 14,
      sizingH: "fill",
    }, [
      hbox("AiExplainHead", { gap: 6, crossAlign: "center" }, [
        vec("AiExplainIcon", ICONS.spark, { width: 14, height: 14, stroke: "accent/teal" }),
        txt("AI อธิบายสิ่งที่เห็น", { size: 12, weight: 700, color: "text/primary" }),
      ]),
      txt("พบข้าวสวยประมาณ 1 ทัพพี คู่กับอกไก่ผัดกะเพราสับหยาบและไข่ดาว 1 ฟอง ปริมาณน้ำมันจากผัดและทอดอยู่ในระดับปานกลาง", {
        size: 11,
        color: "text/secondary",
        width: 330,
      }),
    ]),
    // Fix with AI Panel (Text-only refinement)
    vbox("FixWithAiBox", {
      gap: 6,
      padding: 10,
      fill: "bg/surface",
      stroke: "border/accent",
      radius: 14,
      sizingH: "fill",
    }, [
      hbox("FixAiHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("แก้ไขผลวิเคราะห์ด้วย AI", { size: 11, weight: 700, color: "text/primary" }),
        badge("ฟรี 1 ครั้ง", { bg: "accent/teal-soft", fg: "accent/teal", size: 10 }),
      ]),
      hbox("FixAiRow", { gap: 6, sizingH: "fill" }, [
        hbox("FixAiInput", {
          padding: [7, 10, 7, 10],
          fill: "bg/surface-elevated",
          radius: 9,
          sizingH: "fill",
        }, [
          txt("เช่น ข้าวครึ่งจาน เพิ่มไข่ต้ม 1 ฟอง", { size: 10, color: "text/muted" }),
        ]),
        badge("ให้ AI แก้", { bg: "accent/primary", fg: "text/on-accent", size: 10 }),
      ]),
    ]),
    // Borderless Hairline Breakdown List on Canvas (Editable + Auto-Sum)
    vbox("BreakdownSection", { gap: 2, padding: [2, 0, 0, 0], sizingH: "fill" }, [
      hbox("BDHead", { padding: [0, 0, 4, 0], mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("แยกส่วนประกอบ (Auto-Sum)", { size: 12, weight: 700, color: "text/primary" }),
        badge("+ เพิ่มวัตถุดิบ", { bg: "bg/surface-elevated", fg: "text/primary", size: 10 }),
      ]),
      hbox("BDDeltaStrip", {
        padding: [5, 10, 5, 10],
        fill: "accent/teal-soft",
        radius: 9,
        mainAlign: "spaceBetween",
        crossAlign: "center",
        sizingH: "fill",
      }, [
        txt("อัปเดต \"ไข่ดาว\" แล้ว · ยอดรวม +75 kcal", { size: 10, weight: 600, numeric: true, color: "accent/teal" }),
        txt("ย้อนกลับ", { size: 10, weight: 700, color: "text/primary" }),
      ]),
      ...breakdownItems.map((b, idx) => vbox(`BDWrap:${b.item}`, { gap: 0, sizingH: "fill" }, [
        hbox(`BD:${b.item}`, { padding: [6, 0, 6, 0], mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
          vbox("BDLeft", { gap: 1, sizingH: "fill" }, [
            hbox(`BDTitleRow:${b.item}`, { gap: 6, crossAlign: "center", sizingH: "hug" }, [
              txt(b.item, { size: 12, weight: 600, color: "text/primary" }),
              ...(idx === 1 ? [badge("เพิ่มใหม่", { bg: "accent/teal-soft", fg: "accent/teal", size: 9 })] : []),
              ...(idx === 2 ? [badge("แก้ไขแล้ว", { bg: "accent/amber-soft", fg: "accent/amber", size: 9 })] : []),
            ]),
            txt(`${b.portion}  ·  ${b.meta}`, { size: 10, numeric: true, color: "text/muted" }),
          ]),
          txt(`${b.kcal} kcal`, { size: 12, weight: 700, numeric: true, color: "text/primary" }),
        ]),
        ...(idx === breakdownItems.length - 1 ? [] : [divider(`BDDiv:${b.item}`)]),
      ])),
    ]),
    // 3-State Date & Time Strip
    vbox("MetaEditRow", {
      gap: 5,
      padding: 10,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 14,
      sizingH: "fill",
    }, [
      hbox("DateTagRow", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("20 ธ.ค. · 12:14 น.", { size: 12, weight: 700, numeric: true, color: "text/primary" }),
        badge("จากวัน-เวลาในรูป (EXIF)", { bg: "accent/teal-soft", fg: "accent/teal", size: 10 }),
      ]),
      hbox("DateQuickRow", { gap: 6, sizingH: "fill" }, [
        badge("ใช้เวลาจากรูป (EXIF)", { bg: "accent/primary-soft", fg: "text/primary", size: 10 }),
        badge("ใช้เวลาปัจจุบัน", { bg: "bg/surface-elevated", fg: "text/secondary", size: 10 }),
      ]),
    ]),
    button("ยืนยันและบันทึกรายการ", { variant: "primary", height: 42, size: 13 }),
  ], { showNav: false });
}

function buildScreen05BodyMetrics(x, y) {
  const rows = [
    { d: "17 ธ.ค.", w: "71.4", bf: "17.8%", lm: "58.7" },
    { d: "15 ธ.ค.", w: "71.6", bf: "—", lm: "—" },
    { d: "13 ธ.ค.", w: "71.8", bf: "18.0%", lm: "58.9" },
    { d: "10 ธ.ค.", w: "71.9", bf: "—", lm: "—" },
  ];

  return phoneScreen("05 Body Metrics", x, y, [
    v2Header("สัดส่วนร่างกาย", "สัปดาห์ที่ 50"),
    // Latest Summary Card
    hbox("BodyHeroCard", {
      gap: 12,
      padding: 16,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 18,
      mainAlign: "spaceBetween",
    }, [
      vbox("M1", { gap: 3, sizingH: "fill" }, [
        txt("น้ำหนักล่าสุด", { size: 11, color: "text/secondary" }),
        txt("71.4 kg", { size: 24, weight: 700, numeric: true, color: "text/primary" }),
        txt("-0.3 kg สัปดาห์นี้", { size: 11, weight: 600, numeric: true, color: "accent/teal" }),
      ]),
      vbox("M2", { gap: 3, crossAlign: "max", sizingH: "fill" }, [
        txt("Lean Mass (อัตโนมัติ)", { size: 11, color: "text/secondary" }),
        txt("58.7 kg", { size: 24, weight: 700, numeric: true, color: "text/primary" }),
        txt("Fat 17.8% · กล้าม 33.2", { size: 11, numeric: true, color: "text/muted" }),
      ]),
    ]),
    // Input Form Card
    vbox("BodyFormCard", {
      gap: 10,
      padding: 14,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 16,
    }, [
      txt("บันทึกค่าวัดวันนี้", { size: 13, weight: 700, color: "text/primary" }),
      hbox("InputsRow", { gap: 8, sizingH: "fill" }, [
        vbox("InWeight", { gap: 3, padding: 10, fill: "bg/surface-elevated", stroke: "border/accent", radius: 10, sizingH: "fill" }, [
          txt("น้ำหนัก (kg) *", { size: 10, weight: 600, color: "text/primary" }),
          txt("71.4", { size: 15, weight: 700, numeric: true, color: "text/primary" }),
        ]),
        vbox("InFat", { gap: 3, padding: 10, fill: "bg/surface-elevated", radius: 10, sizingH: "fill" }, [
          txt("% ไขมัน (ไม่บังคับ)", { size: 10, color: "text/muted" }),
          txt("17.8", { size: 15, weight: 600, numeric: true, color: "text/secondary" }),
        ]),
        vbox("InMuscle", { gap: 3, padding: 10, fill: "bg/surface-elevated", radius: 10, sizingH: "fill" }, [
          txt("กล้ามเนื้อ (ไม่บังคับ)", { size: 10, color: "text/muted" }),
          txt("33.2", { size: 15, weight: 600, numeric: true, color: "text/secondary" }),
        ]),
      ]),
      button("บันทึกสัดส่วนวันนี้", { variant: "primary", height: 40, size: 13 }),
    ]),
    // 4-Week Weight Trend Sparkline (migrated from old Weekly tab)
    vbox("BodyWeightTrendCard", {
      gap: 6,
      padding: [10, 14, 10, 14],
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 14,
    }, [
      hbox("BodyWTHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("แนวโน้มน้ำหนัก 4 สัปดาห์", { size: 12, weight: 700, color: "text/primary" }),
        txt("72.4 → 71.4 kg", { size: 11, weight: 600, numeric: true, color: "accent/teal" }),
      ]),
      vec("BodyTrendLine", "M4 6 L104 12 L212 18 L322 26", { width: 326, height: 28, stroke: "accent/teal", strokeWeight: 2.5 }),
    ]),
    // Borderless Hairline History Table on Canvas
    vbox("BodyHistorySection", { gap: 2, padding: [2, 0, 0, 0], sizingH: "fill" }, [
      txt("ประวัติการวัด (กรอกแค่น้ำหนักได้)", { size: 13, weight: 700, color: "text/primary" }),
      hbox("THead", { padding: [4, 0, 4, 0], mainAlign: "spaceBetween", sizingH: "fill" }, [
        txt("วันที่", { size: 11, weight: 500, color: "text/muted", width: 58 }),
        txt("น้ำหนัก", { size: 11, weight: 500, color: "text/muted", width: 58, align: "right" }),
        txt("% ไขมัน", { size: 11, weight: 500, color: "text/muted", width: 56, align: "right" }),
        txt("Lean Mass", { size: 11, weight: 500, color: "text/muted", width: 68, align: "right" }),
      ]),
      divider("THDiv"),
      ...rows.map((r, idx) => vbox(`TRWrap:${r.d}`, { gap: 0, sizingH: "fill" }, [
        hbox(`TR:${r.d}`, { padding: [7, 0, 7, 0], mainAlign: "spaceBetween", sizingH: "fill" }, [
          txt(r.d, { size: 12, weight: 500, numeric: true, color: "text/secondary", width: 58 }),
          txt(`${r.w} kg`, { size: 12, weight: 700, numeric: true, color: "text/primary", width: 58, align: "right" }),
          txt(r.bf, { size: 12, numeric: true, color: "text/secondary", width: 56, align: "right" }),
          txt(r.lm === "—" ? "—" : `${r.lm} kg`, { size: 12, weight: 600, numeric: true, color: "text/primary", width: 68, align: "right" }),
        ]),
        ...(idx === rows.length - 1 ? [] : [divider(`TRDiv:${r.d}`)]),
      ])),
    ]),
  ], { activeTab: "body" });
}

function buildScreen06HistoryCalendar(x, y, name = "06 History — Calendar & Weekly") {
  const dowLabels = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
  const weeks = [
    [
      { d: "30", k: "", st: "empty", dim: true },
      { d: "1", k: "2.1k", st: "on" },
      { d: "2", k: "1.9k", st: "on" },
      { d: "3", k: "2.5k", st: "over" },
      { d: "4", k: "1.4k", st: "under" },
      { d: "5", k: "2.0k", st: "on" },
      { d: "6", k: "2.2k", st: "on" },
    ],
    [
      { d: "7", k: "2.1k", st: "on" },
      { d: "8", k: "1.6k", st: "under" },
      { d: "9", k: "2.0k", st: "on" },
      { d: "10", k: "2.2k", st: "on" },
      { d: "11", k: "2.6k", st: "over" },
      { d: "12", k: "1.9k", st: "on" },
      { d: "13", k: "", st: "empty" },
    ],
    [
      { d: "14", k: "2.1k", st: "on" },
      { d: "15", k: "2.0k", st: "on" },
      { d: "16", k: "1.9k", st: "on" },
      { d: "17", k: "2.2k", st: "on", active: true },
      { d: "18", k: "2.4k", st: "over" },
      { d: "19", k: "1.5k", st: "under" },
      { d: "20", k: "2.0k", st: "on" },
    ],
    [
      { d: "21", k: "2.1k", st: "on" },
      { d: "22", k: "1.8k", st: "under" },
      { d: "23", k: "", st: "empty" },
      { d: "24", k: "", st: "empty" },
      { d: "25", k: "", st: "empty" },
      { d: "26", k: "", st: "empty" },
      { d: "27", k: "", st: "empty" },
    ],
  ];

  const cellStyle = (st) => {
    if (st === "on") return { fill: "accent/teal-soft", stroke: "accent/teal", fg: "accent/teal" };
    if (st === "under") return { fill: "accent/amber-soft", stroke: "accent/amber", fg: "accent/amber" };
    if (st === "over") return { fill: "accent/rose-soft", stroke: "accent/rose", fg: "accent/rose" };
    return { fill: "bg/surface-elevated", stroke: "border/subtle", fg: "text/muted" };
  };

  return phoneScreen(name, x, y, [
    v2Header("ประวัติ", "ธ.ค. 2026"),
    // Top Search Bar (typing auto-switches to List tab)
    hbox("HistSearchBar", {
      gap: 8,
      padding: [9, 12, 9, 12],
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 12,
      sizingH: "fill",
    }, [
      vec("HistSearchIcon", ICONS.search, { width: 14, height: 14, stroke: "text/muted" }),
      txt("ค้นหาชื่อเมนู, หมายเหตุ, คำอธิบาย AI…", { size: 12, color: "text/muted" }),
    ]),
    // Segmented Control: ปฏิทิน (Active) | รายการ
    hbox("HistSegTabs", {
      gap: 4,
      padding: 4,
      fill: "bg/surface-elevated",
      radius: 12,
      sizingH: "fill",
    }, [
      hbox("SegCalActive", { padding: [7, 8, 7, 8], fill: "accent/primary", radius: 9, mainAlign: "center", sizingH: "fill" }, [
        txt("ปฏิทิน", { size: 12, weight: 700, color: "text/on-accent" }),
      ]),
      hbox("SegListInactive", { padding: [7, 8, 7, 8], radius: 9, mainAlign: "center", sizingH: "fill" }, [
        txt("รายการ", { size: 12, weight: 600, color: "text/secondary" }),
      ]),
    ]),
    // Month Switcher
    hbox("HistMonthNav", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
      badge("‹", { bg: "bg/surface", fg: "text/primary", stroke: "border/subtle", size: 13 }),
      txt("ธันวาคม 2026", { size: 14, weight: 700, color: "text/primary" }),
      badge("›", { bg: "bg/surface", fg: "text/primary", stroke: "border/subtle", size: 13 }),
    ]),
    // Weekday headers
    hbox("HistDowRow", { gap: 4, sizingH: "fill" }, dowLabels.map((lbl) => (
      txt(lbl, { size: 10, weight: 600, color: "text/muted", align: "center", sizingH: "fill" })
    ))),
    // Compact Heatmap Grid (active week highlighted)
    vbox("HistCalGrid", { gap: 5, sizingH: "fill" }, weeks.map((wk, wi) => (
      hbox(`HistWeek:${wi}`, {
        gap: 4,
        padding: wi === 2 ? 3 : 0,
        fill: wi === 2 ? "accent/primary-soft" : "none",
        stroke: wi === 2 ? "border/accent" : undefined,
        radius: 12,
        sizingH: "fill",
      }, wk.map((c) => {
        const s = cellStyle(c.st);
        return vbox(`HCell:${c.d}`, {
          gap: 2,
          height: 44,
          padding: [4, 2, 4, 2],
          fill: s.fill,
          stroke: c.active ? "accent/primary" : s.stroke,
          strokeWeight: c.active ? 2 : 1,
          radius: 9,
          mainAlign: "center",
          crossAlign: "center",
          sizingH: "fill",
          sizingV: "fixed",
          opacity: c.dim ? 0.35 : 1,
        }, [
          txt(c.d, { size: 11, weight: c.active ? 700 : 600, numeric: true, color: c.active ? "text/primary" : "text/secondary" }),
          txt(c.k || "—", { size: 8, weight: 600, numeric: true, color: s.fg }),
        ]);
      }))
    ))),
    // Selected Week Summary Card (Food-only: NO weight/body metrics)
    vbox("HistWeekSummary", {
      gap: 10,
      padding: 14,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 16,
    }, [
      hbox("HWSHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("สรุปสัปดาห์ 14 – 20 ธ.ค.", { size: 12, weight: 700, color: "text/primary" }),
        badge("7 วัน", { bg: "accent/primary-soft", fg: "text/secondary", numeric: true, size: 10 }),
      ]),
      hbox("HWSRow1", { gap: 12, sizingH: "fill" }, [
        vbox("HWSKcal", { gap: 2, sizingH: "fill" }, [
          txt("Avg Kcal / วันจริง", { size: 10, color: "text/secondary" }),
          txt("1,920", { size: 20, weight: 700, numeric: true, color: "text/primary" }),
          txt("หาร 6 วันที่บันทึก", { size: 10, color: "text/muted" }),
        ]),
        vbox("HWSProt", { gap: 2, sizingH: "fill" }, [
          txt("Avg Protein / วัน", { size: 10, color: "text/secondary" }),
          txt("138 g", { size: 20, weight: 700, numeric: true, color: "accent/teal" }),
          txt("เป้า 140 g/วัน", { size: 10, color: "text/muted" }),
        ]),
      ]),
      divider("HWSDiv"),
      hbox("HWSRow2", { gap: 12, sizingH: "fill" }, [
        vbox("HWSLogged", { gap: 2, sizingH: "fill" }, [
          txt("บันทึกแล้ว", { size: 10, color: "text/secondary" }),
          txt("6/7 วัน", { size: 16, weight: 700, numeric: true, color: "text/primary" }),
        ]),
        vbox("HWSBuffet", { gap: 2, sizingH: "fill" }, [
          txt("มื้อ Buffet", { size: 10, color: "text/secondary" }),
          txt("1 มื้อ", { size: 16, weight: 700, numeric: true, color: "accent/amber" }),
        ]),
      ]),
    ]),
    // Compact Legend
    hbox("HistLegend", { gap: 6, padding: [8, 10, 8, 10], fill: "bg/surface", stroke: "border/subtle", radius: 10, mainAlign: "spaceBetween", sizingH: "fill" }, [
      hbox("HLegOn", { gap: 4, sizingH: "hug" }, [ellipse("HLO", { width: 7, height: 7, fill: "accent/teal" }), txt("ตรงเป้า 85–110%", { size: 9, color: "text/secondary" })]),
      hbox("HLegUn", { gap: 4, sizingH: "hug" }, [ellipse("HLU", { width: 7, height: 7, fill: "accent/amber" }), txt("ต่ำกว่าเป้า", { size: 9, color: "text/secondary" })]),
      hbox("HLegOv", { gap: 4, sizingH: "hug" }, [ellipse("HLV", { width: 7, height: 7, fill: "accent/rose" }), txt("เกินเป้า", { size: 9, color: "text/secondary" })]),
      hbox("HLegEm", { gap: 4, sizingH: "hug" }, [ellipse("HLE", { width: 7, height: 7, fill: "border/subtle" }), txt("ว่าง", { size: 9, color: "text/secondary" })]),
    ]),
  ], { activeTab: "history" });
}

function buildScreen07Settings(x, y) {
  return phoneScreen("07 Settings", x, y, [
    v2Header("ตั้งค่า", "User · AI 3/วัน"),
    // Borderless Account Row on Canvas
    vbox("AccWrap", { gap: 0, sizingH: "fill" }, [
      hbox("AccountRow", { gap: 12, padding: [6, 0, 12, 0], crossAlign: "center", sizingH: "fill" }, [
        hbox("Avatar", {
          width: 38,
          height: 38,
          fill: "bg/surface-elevated",
          stroke: "border/subtle",
          radius: 99,
          mainAlign: "center",
          crossAlign: "center",
          sizingH: "fixed",
          sizingV: "fixed",
        }, [txt("S", { size: 15, weight: 700, color: "text/primary" })]),
        vbox("AccMeta", { gap: 2, sizingH: "fill" }, [
          txt("supakronnn55@gmail.com", { size: 13, weight: 600, color: "text/primary" }),
          txt("สิทธิ์ User • โควตา AI 3 ครั้ง/วัน", { size: 11, color: "text/muted" }),
        ]),
      ]),
      divider("AccDiv"),
    ]),
    // Daily 4 Macro Targets (1 flat card, 4 columns — no nested sub-cards)
    vbox("TargetsSection", { gap: 8, padding: [4, 0, 0, 0], sizingH: "fill" }, [
      hbox("TgtHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("เป้าหมายรายวัน (4 Macro)", { size: 13, weight: 700, color: "text/primary" }),
        txt("คำนวณเป้าเริ่มต้น", { size: 11, weight: 600, color: "text/secondary" }),
      ]),
      hbox("TargetsCard", {
        gap: 10,
        padding: 14,
        fill: "bg/surface",
        stroke: "border/subtle",
        radius: 14,
        sizingH: "fill",
      }, [
        vbox("TKcal", { gap: 2, sizingH: "fill" }, [
          txt("Kcal", { size: 10, color: "text/muted" }),
          txt("2,200", { size: 15, weight: 700, numeric: true, color: "text/primary" }),
        ]),
        vbox("TProt", { gap: 2, sizingH: "fill" }, [
          txt("โปรตีน", { size: 10, color: "text/muted" }),
          txt("140g", { size: 15, weight: 700, numeric: true, color: "accent/teal" }),
        ]),
        vbox("TCarb", { gap: 2, sizingH: "fill" }, [
          txt("คาร์บ", { size: 10, color: "text/muted" }),
          txt("220g", { size: 15, weight: 700, numeric: true, color: "accent/amber" }),
        ]),
        vbox("TFat", { gap: 2, sizingH: "fill" }, [
          txt("ไขมัน", { size: 10, color: "text/muted" }),
          txt("70g", { size: 15, weight: 700, numeric: true, color: "accent/rose" }),
        ]),
      ]),
    ]),
    // Buffet Preset (1 flat card, 4 columns)
    vbox("BuffetSection", { gap: 8, padding: [4, 0, 0, 0], sizingH: "fill" }, [
      txt("ค่ากลางมื้อ Buffet (4 Macro)", { size: 13, weight: 700, color: "text/primary" }),
      hbox("BuffetPresetCard", {
        gap: 10,
        padding: 14,
        fill: "bg/surface",
        stroke: "border/subtle",
        radius: 14,
        sizingH: "fill",
      }, [
        vbox("BK", { gap: 2, sizingH: "fill" }, [
          txt("Kcal", { size: 10, color: "text/muted" }),
          txt("2,000", { size: 15, weight: 700, numeric: true, color: "accent/amber" }),
        ]),
        vbox("BP", { gap: 2, sizingH: "fill" }, [
          txt("โปรตีน", { size: 10, color: "text/muted" }),
          txt("90g", { size: 15, weight: 700, numeric: true, color: "text/primary" }),
        ]),
        vbox("BC", { gap: 2, sizingH: "fill" }, [
          txt("คาร์บ", { size: 10, color: "text/muted" }),
          txt("220g", { size: 15, weight: 700, numeric: true, color: "text/primary" }),
        ]),
        vbox("BF", { gap: 2, sizingH: "fill" }, [
          txt("ไขมัน", { size: 10, color: "text/muted" }),
          txt("85g", { size: 15, weight: 700, numeric: true, color: "text/primary" }),
        ]),
      ]),
    ]),
    // AI Provider & Model Settings Card (Hybrid + BYOK)
    vbox("AiSettingsSection", { gap: 6, padding: [2, 0, 0, 0], sizingH: "fill" }, [
      hbox("AiSetHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("ตั้งค่า AI (Provider & Model)", { size: 13, weight: 700, color: "text/primary" }),
        badge("Hybrid", { bg: "accent/teal-soft", fg: "accent/teal", size: 10 }),
      ]),
      vbox("AiSettingsCard", {
        gap: 10,
        padding: 12,
        fill: "bg/surface",
        stroke: "border/subtle",
        radius: 14,
        sizingH: "fill",
      }, [
        hbox("ProviderTabs", { gap: 4, padding: 3, fill: "bg/surface-elevated", radius: 10, sizingH: "fill" }, [
          hbox("PGemini", { padding: [6, 6, 6, 6], fill: "accent/primary", radius: 8, mainAlign: "center", sizingH: "fill" }, [
            txt("Gemini", { size: 11, weight: 700, color: "text/on-accent" }),
          ]),
          hbox("POpenAI", { padding: [6, 6, 6, 6], radius: 8, mainAlign: "center", sizingH: "fill" }, [
            txt("OpenAI", { size: 11, weight: 600, color: "text/secondary" }),
          ]),
          hbox("PClaude", { padding: [6, 6, 6, 6], radius: 8, mainAlign: "center", sizingH: "fill" }, [
            txt("Claude", { size: 11, weight: 600, color: "text/secondary" }),
          ]),
        ]),
        hbox("ModelSelectRow", {
          padding: [8, 10, 8, 10],
          fill: "bg/surface-elevated",
          stroke: "border/subtle",
          radius: 9,
          mainAlign: "spaceBetween",
          sizingH: "fill",
        }, [
          txt("Model: gemini-3.5-flash-lite", { size: 11, weight: 600, numeric: true, color: "text/primary" }),
          txt("▾", { size: 11, color: "text/muted" }),
        ]),
        hbox("ByokStatusRow", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
          txt("คีย์เซิร์ฟเวอร์ (3/วัน) · หรือใส่ BYOK", { size: 10, color: "text/muted" }),
          badge("ทดสอบการเชื่อมต่อ", { bg: "bg/surface-elevated", fg: "text/primary", size: 10 }),
        ]),
      ]),
    ]),
    // Theme Switcher + Export Backup Row
    vbox("ThemeSection", { gap: 6, padding: [2, 0, 0, 0], sizingH: "fill" }, [
      txt("สำรองข้อมูล & ธีมหน้าจอ", { size: 12, weight: 700, color: "text/primary" }),
      hbox("ExportBtns", { gap: 6, sizingH: "fill" }, [
        badge("Export CSV (Excel)", { bg: "bg/surface", fg: "text/primary", stroke: "border/subtle", size: 10 }),
        badge("Export JSON ทั้งหมด", { bg: "bg/surface", fg: "text/primary", stroke: "border/subtle", size: 10 }),
      ]),
      hbox("ThemeSeg", { gap: 4, padding: 4, fill: "bg/surface", stroke: "border/subtle", radius: 12, sizingH: "fill" }, [
        hbox("TSys", { padding: [8, 8, 8, 8], fill: "accent/primary", radius: 9, mainAlign: "center", sizingH: "fill" }, [
          txt("ตามระบบ", { size: 12, weight: 700, color: "text/on-accent" }),
        ]),
        hbox("TLight", { padding: [8, 8, 8, 8], radius: 9, mainAlign: "center", sizingH: "fill" }, [
          txt("สว่าง", { size: 12, weight: 600, color: "text/secondary" }),
        ]),
        hbox("TDark", { padding: [8, 8, 8, 8], radius: 9, mainAlign: "center", sizingH: "fill" }, [
          txt("มืด", { size: 12, weight: 600, color: "text/secondary" }),
        ]),
      ]),
    ]),
  ], { activeTab: "settings" });
}

function buildScreen08EdgeCases(x, y) {
  return phoneScreen("08 Edge-Case & Feedback States", x, y, [
    v2Header("สถานะแจ้งเตือน", "3 กรณีสำคัญ"),
    // 1. Soft Warning (2-min)
    vbox("StateSoftWarning", {
      gap: 10,
      padding: 16,
      fill: "bg/surface",
      stroke: "accent/amber",
      radius: 16,
    }, [
      hbox("SWHead", { gap: 8, crossAlign: "center" }, [
        vec("SWIcon", ICONS.warn, { width: 16, height: 16, stroke: "accent/amber" }),
        txt("ถ่ายห่างจากมื้อก่อนไม่เกิน 2 นาที", { size: 13, weight: 700, color: "accent/amber" }),
      ]),
      txt("พบรูปก่อนหน้าเวลา 12:14 น. (ข้าวกะเพราอกไก่) หากเป็นคนละจานในมื้อเดียวกันสามารถกดยืนยันต่อได้", {
        size: 12,
        color: "text/secondary",
        width: 322,
      }),
      hbox("SWBtns", { gap: 8, sizingH: "fill" }, [
        button("บันทึกเป็นอีกจาน", { variant: "amber", height: 36, size: 12 }),
        button("ยกเลิก", { variant: "secondary", height: 36, size: 12 }),
      ]),
    ]),
    // 2. Non-Food Rejection
    vbox("StateNonFood", {
      gap: 10,
      padding: 16,
      fill: "bg/surface",
      stroke: "accent/rose",
      radius: 16,
    }, [
      hbox("NFHead", { gap: 8, mainAlign: "spaceBetween", sizingH: "fill" }, [
        txt("ไม่พบอาหารในภาพนี้", { size: 13, weight: 700, color: "accent/rose" }),
        txt("ไม่หักโควตา AI", { size: 11, weight: 600, color: "accent/teal" }),
      ]),
      txt("ระบบตรวจพบว่าภาพที่อัปโหลดไม่ใช่อาหารหรือเครื่องดื่ม กรุณาเลือกรูปใหม่โดยยังคงโควตาเท่าเดิม", {
        size: 12,
        color: "text/secondary",
        width: 322,
      }),
      button("เลือกรูปอาหารใหม่", { variant: "danger", height: 36, size: 12 }),
    ]),
    // 3. Quota Reached 3/3
    vbox("StateQuotaReached", {
      gap: 10,
      padding: 16,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 16,
    }, [
      hbox("QRHead", { mainAlign: "spaceBetween", sizingH: "fill" }, [
        txt("โควตา AI วันนี้ครบ 3/3 ครั้งแล้ว", { size: 13, weight: 700, color: "text/primary" }),
        txt("รีเซ็ต 00:00", { size: 11, weight: 600, numeric: true, color: "text/muted" }),
      ]),
      txt("คุณยังสามารถบันทึกมื้ออาหารต่อได้ฟรีไม่จำกัดผ่านการกรอกมือ หรือเลือกจากเมนูกินบ่อย", {
        size: 12,
        color: "text/secondary",
        width: 322,
      }),
      hbox("QRBtns", { gap: 8, sizingH: "fill" }, [
        button("กรอกเองด้วยมือ", { variant: "secondary", height: 36, size: 12 }),
        button("เมนูกินบ่อย ★", { variant: "primary", height: 36, size: 12 }),
      ]),
    ]),
  ], { showNav: false });
}

function buildScreen09HistoryList(x, y, name = "09 History — List & Search") {
  const results = [
    { date: "20 ธ.ค. · 12:14", title: "ข้าวกะเพราอกไก่ไข่ดาว", kcal: "585", meta: "Photo AI · จากรูป EXIF" },
    { date: "18 ธ.ค. · 19:20", title: "นมโปรตีนเมจิ 350ml", kcal: "210", meta: "บาร์โค้ด" },
    { date: "16 ธ.ค. · 13:05", title: "อกไก่พริกไทยดำ 7-11", kcal: "110", meta: "ฉลาก AI" },
  ];

  return phoneScreen(name, x, y, [
    v2Header("ประวัติ", "84 รายการ"),
    hbox("ListSearchBar", {
      gap: 8,
      padding: [9, 12, 9, 12],
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 12,
      sizingH: "fill",
    }, [
      vec("ListSearchIcon", ICONS.search, { width: 14, height: 14, stroke: "text/muted" }),
      txt("ค้นหาชื่อเมนู, หมายเหตุ, คำอธิบาย AI…", { size: 12, color: "text/muted" }),
    ]),
    // Segmented Control: ปฏิทิน | รายการ (Active)
    hbox("ListSegTabs", {
      gap: 4,
      padding: 4,
      fill: "bg/surface-elevated",
      radius: 12,
      sizingH: "fill",
    }, [
      hbox("SegCalInactive", { padding: [7, 8, 7, 8], radius: 9, mainAlign: "center", sizingH: "fill" }, [
        txt("ปฏิทิน", { size: 12, weight: 600, color: "text/secondary" }),
      ]),
      hbox("SegListActive", { padding: [7, 8, 7, 8], fill: "accent/primary", radius: 9, mainAlign: "center", sizingH: "fill" }, [
        txt("รายการ", { size: 12, weight: 700, color: "text/on-accent" }),
      ]),
    ]),
    // Multi-select filter chips (NO date-range inputs)
    hbox("ListFilterChips", { gap: 5, sizingH: "fill" }, [
      badge("ทั้งหมด", { bg: "bg/surface", fg: "text/secondary", stroke: "border/subtle", size: 9 }),
      badge("Photo AI ✓", { bg: "accent/primary", fg: "text/on-accent", size: 9 }),
      badge("บาร์โค้ด ✓", { bg: "accent/primary", fg: "text/on-accent", size: 9 }),
      badge("ฉลาก AI", { bg: "bg/surface", fg: "text/secondary", stroke: "border/subtle", size: 9 }),
      badge("Buffet", { bg: "bg/surface", fg: "text/secondary", stroke: "border/subtle", size: 9 }),
      badge("★", { bg: "accent/amber-soft", fg: "accent/amber", size: 9 }),
    ]),
    // Paginated meal rows
    vbox("ListResults", { gap: 0, sizingH: "fill" }, results.map((r, idx) => vbox(`LRWrap:${r.title}`, { gap: 0, sizingH: "fill" }, [
      hbox(`LR:${r.title}`, { gap: 10, padding: [11, 0, 11, 0], mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        hbox(`LRThumb:${r.title}`, {
          width: 44,
          height: 44,
          fill: "bg/surface-elevated",
          stroke: "border/subtle",
          radius: 10,
          mainAlign: "center",
          crossAlign: "center",
          sizingH: "fixed",
          sizingV: "fixed",
        }, [
          vec(`LRIcon:${r.title}`, ICONS.camera, { width: 16, height: 16, stroke: "text/muted" }),
        ]),
        vbox(`LRBody:${r.title}`, { gap: 3, sizingH: "fill" }, [
          txt(r.title, { size: 13, weight: 600, color: "text/primary" }),
          txt(`${r.date}  ·  ${r.kcal} kcal`, { size: 10, numeric: true, color: "text/secondary" }),
          hbox(`LRBar:${r.title}`, { gap: 2, height: 3, sizingH: "fill", sizingV: "fixed", radius: 99, clip: true }, [
            rect(`LBP:${r.title}`, { width: 48, height: 3, fill: "accent/teal", sizingH: "fixed", sizingV: "fixed" }),
            rect(`LBC:${r.title}`, { width: 66, height: 3, fill: "accent/amber", sizingH: "fixed", sizingV: "fixed" }),
            rect(`LBF:${r.title}`, { width: 32, height: 3, fill: "accent/rose", sizingH: "fixed", sizingV: "fixed" }),
          ]),
          txt(r.meta, { size: 9, color: "text/muted" }),
        ]),
        vbox(`LRActions:${r.title}`, { gap: 6, crossAlign: "max", sizingH: "hug" }, [
          badge("+ กินซ้ำ", { bg: "accent/primary-soft", fg: "text/primary", size: 9 }),
          vec(`LRShare:${r.title}`, ICONS.share, { width: 13, height: 13, stroke: "text/muted" }),
        ]),
      ]),
      ...(idx === results.length - 1 ? [] : [divider(`LRDiv:${r.title}`)]),
    ]))),
    // Server-side pagination footer button
    button("โหลดเพิ่มเติม (20 / 84)", { variant: "secondary", height: 40, size: 12 }),
  ], { activeTab: "history" });
}

function buildScreen10IngredientEditor(x, y) {
  const labeledInput = (label, val, unit, labelColor = "text/secondary", width) => vbox(`Field:${label}`, {
    gap: 4,
    sizingH: width ? "fixed" : "fill",
    ...(width ? { width } : {}),
  }, [
    txt(label, { size: 10, weight: 600, color: labelColor }),
    hbox(`Box:${label}`, {
      height: 34,
      padding: [0, 10, 0, 10],
      fill: "bg/surface-elevated",
      stroke: "border/subtle",
      radius: 9,
      mainAlign: "spaceBetween",
      crossAlign: "center",
      sizingH: "fill",
      sizingV: "fixed",
    }, [
      txt(val, { size: 12, weight: 600, numeric: Boolean(unit), color: "text/primary" }),
      ...(unit ? [txt(unit, { size: 10, color: "text/muted" })] : []),
    ]),
  ]);

  const formCard = (modeTitle, itemVal, portionVal, kcalVal, pVal, cVal, fVal, deltaText, ctaLabel) => vbox(`FormCard:${modeTitle}`, {
    gap: 8,
    padding: 12,
    fill: "bg/surface",
    stroke: "border/accent",
    radius: 14,
    sizingH: "fill",
  }, [
    txt(modeTitle, { size: 12, weight: 700, color: "text/primary" }),
    hbox(`Row1:${modeTitle}`, { gap: 8, sizingH: "fill" }, [
      labeledInput("ชื่อวัตถุดิบ *", itemVal, undefined, "text/secondary"),
      labeledInput("ปริมาณ", portionVal, undefined, "text/secondary", 104),
    ]),
    hbox(`Row2A:${modeTitle}`, { gap: 8, sizingH: "fill" }, [
      labeledInput("แคลอรี่ *", kcalVal, "kcal", "text/primary"),
      labeledInput("โปรตีน", pVal, "g", "accent/teal"),
    ]),
    hbox(`Row2B:${modeTitle}`, { gap: 8, sizingH: "fill" }, [
      labeledInput("คาร์บ", cVal, "g", "accent/amber"),
      labeledInput("ไขมัน", fVal, "g", "accent/rose"),
    ]),
    hbox(`PreviewDelta:${modeTitle}`, {
      padding: [6, 10, 6, 10],
      fill: "bg/canvas",
      radius: 8,
      mainAlign: "spaceBetween",
      sizingH: "fill",
    }, [
      txt(deltaText, { size: 10, weight: 600, numeric: true, color: "accent/teal" }),
      txt("Auto-Sum", { size: 10, color: "text/muted" }),
    ]),
    hbox(`Actions:${modeTitle}`, { gap: 8, mainAlign: "max", sizingH: "fill" }, [
      badge("ยกเลิก", { bg: "bg/surface-elevated", fg: "text/secondary", size: 11 }),
      badge(ctaLabel, { bg: "accent/primary", fg: "text/on-accent", size: 11 }),
    ]),
  ]);

  return phoneScreen("10 Ingredient Editor (Inline Form)", x, y, [
    v2Header("แก้/เพิ่มวัตถุดิบ", "2×2 Form"),
    formCard("แก้ไขวัตถุดิบ: ไข่ไก่", "ไข่ไก่", "2 ฟอง", "210", "18", "1.5", "15", "ยอดรวมใหม่: 690 kcal (+105)", "บันทึกการแก้ไข"),
    formCard("เพิ่มวัตถุดิบใหม่", "อะโวคาโด", "0.5 ลูก", "120", "1.5", "6", "11", "ยอดรวมใหม่: 810 kcal (+120)", "เพิ่มวัตถุดิบ"),
  ], { showNav: false });
}

function buildScreen11LoadingSkeletons(x, y) {
  const skelRow = (idx) => vbox(`SkelMealWrap:${idx}`, { gap: 0, sizingH: "fill" }, [
    hbox(`SkelMeal:${idx}`, { gap: 10, padding: [12, 0, 12, 0], crossAlign: "center", sizingH: "fill" }, [
      rect(`SkelTime:${idx}`, { width: 34, height: 12, fill: "bg/surface-elevated", radius: 4 }),
      rect(`SkelThumb:${idx}`, { width: 48, height: 48, fill: "bg/surface-elevated", radius: 12 }),
      vbox(`SkelBody:${idx}`, { gap: 6, sizingH: "fill" }, [
        rect(`SkelT1:${idx}`, { width: idx === 1 ? 156 : 132, height: 12, fill: "bg/surface-elevated", radius: 4 }),
        rect(`SkelT2:${idx}`, { width: 104, height: 10, fill: "bg/surface-elevated", radius: 4, opacity: 0.75 }),
        rect(`SkelBar:${idx}`, { width: 140, height: 4, fill: "bg/surface-elevated", radius: 99, opacity: 0.6 }),
      ]),
      vbox(`SkelRight:${idx}`, { gap: 4, crossAlign: "max", sizingH: "hug" }, [
        rect(`SkelKcal:${idx}`, { width: 38, height: 14, fill: "bg/surface-elevated", radius: 4 }),
        rect(`SkelUnit:${idx}`, { width: 24, height: 8, fill: "bg/surface-elevated", radius: 4, opacity: 0.7 }),
      ]),
    ]),
    ...(idx === 2 ? [] : [divider(`SkelDiv:${idx}`)]),
  ]);

  return phoneScreen("11 Loading Skeletons", x, y, [
    // Header skeleton
    hbox("SkelHeader", { height: 36, mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill", sizingV: "fixed" }, [
      rect("SkelDate", { width: 112, height: 22, fill: "bg/surface-elevated", radius: 8 }),
      badge("loading.tsx · 0 CLS", { bg: "bg/surface-elevated", fg: "text/muted", size: 9 }),
    ]),
    // 7-day Week Strip skeleton
    hbox("SkelWeekStrip", { gap: 6, padding: [2, 0, 4, 0], mainAlign: "spaceBetween", sizingH: "fill" },
      [0, 1, 2, 3, 4, 5, 6].map((i) => (
        rect(`SkelDay:${i}`, { width: 42, height: 56, fill: "bg/surface-elevated", radius: 12, opacity: i === 3 ? 1 : 0.7 })
      ))
    ),
    // Hero Calorie/Macro Card skeleton
    vbox("SkelHeroCard", {
      gap: 14,
      padding: 18,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 18,
    }, [
      hbox("SkelKcalRow", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        rect("SkelHeroNum", { width: 148, height: 30, fill: "bg/surface-elevated", radius: 8 }),
        rect("SkelHeroDiff", { width: 64, height: 14, fill: "bg/surface-elevated", radius: 6, opacity: 0.8 }),
      ]),
      rect("SkelHeroTrack", { width: 320, height: 7, fill: "bg/surface-elevated", radius: 99, opacity: 0.7 }),
      divider("SkelHeroDiv"),
      hbox("SkelMacroRow", { gap: 14, sizingH: "fill" }, [0, 1, 2].map((i) => (
        vbox(`SkelMac:${i}`, { gap: 6, sizingH: "fill" }, [
          rect(`SkelML:${i}`, { width: 44, height: 10, fill: "bg/surface-elevated", radius: 4, opacity: 0.7 }),
          rect(`SkelMV:${i}`, { width: 62, height: 16, fill: "bg/surface-elevated", radius: 6 }),
          rect(`SkelMB:${i}`, { width: 88, height: 4, fill: "bg/surface-elevated", radius: 99, opacity: 0.6 }),
        ])
      ))),
    ]),
    // Meals section skeleton
    vbox("SkelMealsSection", { gap: 4, padding: [8, 0, 0, 0], sizingH: "fill" }, [
      hbox("SkelMealsHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        rect("SkelSectionTitle", { width: 108, height: 14, fill: "bg/surface-elevated", radius: 5 }),
        rect("SkelSectionCount", { width: 52, height: 12, fill: "bg/surface-elevated", radius: 5, opacity: 0.7 }),
      ]),
      divider("SkelTopDiv"),
      skelRow(0),
      skelRow(1),
      skelRow(2),
    ]),
  ], { activeTab: "log" });
}

function buildScreen12ShareCard(x, y) {
  return phoneScreen("12 Strava Share Card", x, y, [
    v2Header("แชร์เมนูอาหาร", "PNG 4:5"),
    // Mode switcher
    hbox("ShareModeSeg", { gap: 4, padding: 4, fill: "bg/surface", stroke: "border/subtle", radius: 12, sizingH: "fill" }, [
      hbox("ModePhoto", { padding: [7, 8, 7, 8], fill: "accent/primary", radius: 9, mainAlign: "center", sizingH: "fill" }, [
        txt("Photo Overlay (Strava)", { size: 11, weight: 700, color: "text/on-accent" }),
      ]),
      hbox("ModeStat", { padding: [7, 8, 7, 8], radius: 9, mainAlign: "center", sizingH: "fill" }, [
        txt("Stat Card (คลีน)", { size: 11, weight: 600, color: "text/secondary" }),
      ]),
    ]),
    // Strava-style Share Card Preview
    vbox("StravaCardCanvas", {
      gap: 14,
      height: 410,
      padding: 20,
      fill: "bg/surface-elevated",
      stroke: "border/accent",
      radius: 22,
      mainAlign: "spaceBetween",
      sizingH: "fill",
      sizingV: "fixed",
    }, [
      hbox("CardBrandTop", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        badge("MACROLENS", { bg: "accent/primary", fg: "text/on-accent", numeric: true, size: 10 }),
        txt("20 ธ.ค. 2026 · 12:14", { size: 11, numeric: true, color: "text/secondary" }),
      ]),
      vbox("CardTelemetryBottom", { gap: 10, sizingH: "fill" }, [
        txt("ข้าวกะเพราอกไก่ไข่ดาว", { size: 20, weight: 700, color: "text/primary" }),
        hbox("CardHeroKcal", { gap: 6, crossAlign: "baseline", sizingH: "hug" }, [
          txt("585", { size: 46, weight: 700, numeric: true, color: "text/primary" }),
          txt("kcal", { size: 15, weight: 600, color: "text/secondary" }),
        ]),
        hbox("CardMacroRow", { gap: 16, sizingH: "fill" }, [
          vbox("CM_P", { gap: 2, sizingH: "fill" }, [
            txt("โปรตีน", { size: 10, color: "accent/teal" }),
            txt("42g", { size: 20, weight: 700, numeric: true, color: "text/primary" }),
          ]),
          vbox("CM_C", { gap: 2, sizingH: "fill" }, [
            txt("คาร์บ", { size: 10, color: "accent/amber" }),
            txt("58g", { size: 20, weight: 700, numeric: true, color: "text/primary" }),
          ]),
          vbox("CM_F", { gap: 2, sizingH: "fill" }, [
            txt("ไขมัน", { size: 10, color: "accent/rose" }),
            txt("18g", { size: 20, weight: 700, numeric: true, color: "text/primary" }),
          ]),
        ]),
        hbox("CardSplitBar", { gap: 2, height: 6, sizingH: "fill", sizingV: "fixed", radius: 99, clip: true }, [
          rect("CSB_P", { width: 92, height: 6, fill: "accent/teal", sizingH: "fixed", sizingV: "fixed" }),
          rect("CSB_C", { width: 128, height: 6, fill: "accent/amber", sizingH: "fixed", sizingV: "fixed" }),
          rect("CSB_F", { width: 88, height: 6, fill: "accent/rose", sizingH: "fixed", sizingV: "fixed" }),
        ]),
      ]),
    ]),
    button("แชร์ลงแอป", { variant: "primary", height: 44, size: 13 }),
    hbox("ShareSubBtns", { gap: 8, sizingH: "fill" }, [
      button("บันทึก PNG", { variant: "secondary", height: 40, size: 12 }),
      button("คัดลอกข้อความ", { variant: "secondary", height: 40, size: 12 }),
    ]),
  ], { showNav: false });
}

function buildScreen13DateAndPreview(x, y) {
  const dowLabels = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
  const grid = [
    [
      { d: "30", dim: true }, { d: "1", dot: true }, { d: "2", dot: true }, { d: "3", dot: true },
      { d: "4", dot: true }, { d: "5", dot: true }, { d: "6", dot: true },
    ],
    [
      { d: "7", dot: true }, { d: "8", dot: true }, { d: "9", dot: true }, { d: "10", dot: true },
      { d: "11", dot: true }, { d: "12", dot: true }, { d: "13" },
    ],
    [
      { d: "14", dot: true }, { d: "15", dot: true, active: true }, { d: "16", dot: true }, { d: "17", dot: true },
      { d: "18", dot: true }, { d: "19", dot: true }, { d: "20", dot: true },
    ],
    [
      { d: "21", dot: true }, { d: "22", dot: true, today: true }, { d: "23" }, { d: "24" },
      { d: "25" }, { d: "26" }, { d: "27" },
    ],
  ];

  const previewRow = (time, title, kcal) => hbox(`DPPreview:${time}`, {
    gap: 10,
    padding: [9, 10, 9, 10],
    fill: "bg/canvas",
    stroke: "border/subtle",
    radius: 10,
    mainAlign: "spaceBetween",
    crossAlign: "center",
    sizingH: "fill",
  }, [
    hbox(`DPPLeft:${time}`, { gap: 8, crossAlign: "center", sizingH: "hug" }, [
      txt(time, { size: 11, weight: 500, numeric: true, color: "text/muted" }),
      txt(title, { size: 12, weight: 600, color: "text/primary" }),
    ]),
    txt(`${kcal} kcal`, { size: 11, weight: 700, numeric: true, color: "text/secondary" }),
  ]);

  return phoneScreen("13 Date Picker & Day Preview", x, y, [
    v2Header("ตัวเลือกวัน & พรีวิว", "2 Component"),
    // Top Card: Compact Date Picker Modal (Tab บันทึก)
    vbox("CompactDatePickerCard", {
      gap: 10,
      padding: 14,
      fill: "bg/surface",
      stroke: "border/accent",
      radius: 18,
    }, [
      hbox("CDPHeader", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        txt("เลือกวันที่ (บันทึก/แก้ไข)", { size: 13, weight: 700, color: "text/primary" }),
        badge("วันนี้", { bg: "accent/primary-soft", fg: "accent/primary", size: 10 }),
      ]),
      hbox("CDPMonthNav", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        badge("‹", { bg: "bg/surface-elevated", fg: "text/primary", size: 12 }),
        txt("ธันวาคม 2026", { size: 13, weight: 700, color: "text/primary" }),
        badge("›", { bg: "bg/surface-elevated", fg: "text/primary", size: 12 }),
      ]),
      hbox("CDPDow", { gap: 4, sizingH: "fill" }, dowLabels.map((lbl) => (
        txt(lbl, { size: 10, weight: 600, color: "text/muted", align: "center", sizingH: "fill" })
      ))),
      vbox("CDPGrid", { gap: 6, sizingH: "fill" }, grid.map((wk, wi) => (
        hbox(`CDPWk:${wi}`, { gap: 4, sizingH: "fill" }, wk.map((c) => vbox(`CDPCell:${c.d}`, {
          gap: 2,
          height: 36,
          fill: c.active ? "accent/primary" : "none",
          stroke: c.today && !c.active ? "border/accent" : undefined,
          radius: 10,
          mainAlign: "center",
          crossAlign: "center",
          sizingH: "fill",
          sizingV: "fixed",
          opacity: c.dim ? 0.35 : 1,
        }, [
          txt(c.d, {
            size: 12,
            weight: c.active || c.today ? 700 : 500,
            numeric: true,
            color: c.active ? "text/on-accent" : "text/primary",
          }),
          ellipse(`CDPDot:${c.d}`, {
            width: 4,
            height: 4,
            fill: c.active ? "text/on-accent" : "text/muted",
            opacity: c.dot ? 1 : 0,
          }),
        ])))
      ))),
    ]),
    // Bottom Card: History Day Preview Modal (Tab ประวัติ > ปฏิทิน)
    vbox("HistoryDayPreviewCard", {
      gap: 10,
      padding: 14,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 18,
    }, [
      hbox("HDPHeader", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
        vbox("HDPTitle", { gap: 2, sizingH: "hug" }, [
          txt("อ. 15 ธ.ค. 2026", { size: 14, weight: 700, color: "text/primary" }),
          txt("พรีวิวจากปฏิทินประวัติ · 2 รายการ", { size: 10, color: "text/muted" }),
        ]),
        badge("1,980 / 2,200 kcal", { bg: "accent/teal-soft", fg: "accent/teal", numeric: true, size: 10 }),
      ]),
      previewRow("08:30", "ลาเต้เย็นไม่หวาน", "95"),
      previewRow("12:20", "ข้าวกะเพราอกไก่", "585"),
      button("ไปแก้ไขในหน้าบันทึก →", { variant: "primary", height: 40, size: 12 }),
    ]),
  ], { showNav: false });
}

// ---------------------------------------------------------------------------
// 5. Design System Page Builder
// ---------------------------------------------------------------------------
function buildDesignSystemCommands() {
  const cmds = [];
  // Color Swatches Section
  const swatchCards = THEME_TOKENS.map((t) => vbox(`Token:${t.name}`, {
    gap: 6,
    padding: 10,
    fill: "bg/surface",
    stroke: "border/subtle",
    radius: 12,
    width: 190,
    sizingH: "fixed",
    sizingV: "hug",
  }, [
    hbox("SwatchPair", { gap: 6, sizingH: "fill" }, [
      rect("DarkSwatch", { width: 80, height: 36, fill: t.dark, stroke: "border/subtle", radius: 8 }),
      rect("LightSwatch", { width: 80, height: 36, fill: t.light, stroke: "border/subtle", radius: 8 }),
    ]),
    txt(t.name, { size: 12, weight: 700, numeric: true, color: "text/primary" }),
    txt(`D: ${t.dark} · L: ${t.light}`, { size: 10, numeric: true, color: "text/muted" }),
  ]));

  const rows = [];
  for (let i = 0; i < swatchCards.length; i += 5) {
    rows.push(hbox(`SwatchRow:${i}`, { gap: 12, sizingH: "hug" }, swatchCards.slice(i, i + 5)));
  }

  cmds.push({
    command: "node.create",
    params: {
      type: "frame",
      name: "01 — Color Tokens (Theme Variables)",
      x: 0,
      y: 0,
      width: 1080,
      props: {
        layout: "vertical",
        gap: 14,
        padding: 28,
        fill: V("bg/canvas"),
        stroke: V("border/subtle"),
        strokeWeight: 1,
        cornerRadius: 24,
        sizingH: "fixed",
        sizingV: "hug",
      },
      children: [
        hbox("DSHeader", { mainAlign: "spaceBetween", sizingH: "fill" }, [
          vbox("DSTitleGrp", { gap: 4 }, [
            txt("MacroLens — Design System", { size: 26, weight: 700, color: "text/primary" }),
            txt("True Graphite Monochrome · Dark & Light Variable Tokens (17 Tokens)", { size: 13, color: "text/secondary" }),
          ]),
          badge("Variables: Theme (Dark / Light)", { bg: "accent/primary-soft", fg: "accent/primary" }),
        ]),
        divider("DSDiv1"),
        ...rows,
      ],
    },
  });

  // Typography Specimen
  const typeRows = [
    { label: "Display Metric (32 / 700 / Inter tnum)", sample: "1,640 / 2,200 kcal", size: 32, weight: 700, numeric: true },
    { label: "Page Title (22 / 700 / Noto Sans Thai)", sample: "บันทึกอาหารรายวันและสัดส่วนร่างกาย", size: 22, weight: 700, numeric: false },
    { label: "Section Title (16 / 600)", sample: "แยกส่วนประกอบอาหาร (AI Breakdown)", size: 16, weight: 600, numeric: false },
    { label: "Body Text (14 / 400)", sample: "ระบบกันรูปซ้ำอัจฉริยะ 2 ระดับ (SHA-256 + Soft Warning 2 นาที)", size: 14, weight: 400, numeric: false },
    { label: "Caption & Badge (12 / 600)", sample: "โควตา AI วันนี้: 2/3 ครั้ง · บันทึก 6/7 วัน", size: 12, weight: 600, numeric: false },
  ];

  cmds.push({
    command: "node.create",
    params: {
      type: "frame",
      name: "02 — Typography Specimen",
      x: 0,
      y: 730,
      width: 1080,
      props: {
        layout: "vertical",
        gap: 14,
        padding: 28,
        fill: V("bg/canvas"),
        stroke: V("border/subtle"),
        strokeWeight: 1,
        cornerRadius: 24,
        sizingH: "fixed",
        sizingV: "hug",
      },
      children: [
        txt("Typography — Noto Sans Thai + Inter (Tabular Numerals)", { size: 18, weight: 700, color: "text/primary" }),
        divider("TypeDiv"),
        ...typeRows.map((tr) => vbox(`Type:${tr.label}`, {
          gap: 4,
          padding: 12,
          fill: "bg/surface",
          stroke: "border/subtle",
          radius: 12,
        }, [
          txt(tr.label, { size: 11, weight: 600, color: "accent/primary" }),
          txt(tr.sample, { size: tr.size, weight: tr.weight, numeric: tr.numeric, color: "text/primary" }),
        ])),
      ],
    },
  });

  // Core Components (each created as top-level or inside Components Frame; we create 5 top-level Component frames in a neat row so component.create turns them into clean Figma-style components!)
  cmds.push({
    command: "node.create",
    params: {
      type: "frame",
      name: "Component / Macro Precision Card",
      x: 1140,
      y: 0,
      width: 360,
      props: { layout: "vertical", gap: 0, padding: 0, fill: "none", sizingH: "fixed", sizingV: "hug" },
      children: [v2HeroSummaryCard()],
    },
  });

  cmds.push({
    command: "node.create",
    params: {
      type: "frame",
      name: "Component / Quota Pills",
      x: 1140,
      y: 230,
      width: 360,
      props: {
        layout: "horizontal",
        gap: 10,
        padding: 16,
        fill: V("bg/surface"),
        stroke: V("border/subtle"),
        cornerRadius: 16,
        sizingH: "fixed",
        sizingV: "hug",
      },
      children: [
        badge("โควตา AI: 2/3 ครั้ง", { bg: "accent/primary-soft", fg: "accent/primary", numeric: true, size: 12 }),
        badge("Admin (Unlimited)", { bg: "accent/teal-soft", fg: "accent/teal", size: 12 }),
      ],
    },
  });

  cmds.push({
    command: "node.create",
    params: {
      type: "frame",
      name: "Component / Food Timeline Card",
      x: 1140,
      y: 320,
      width: 360,
      props: { layout: "vertical", gap: 0, padding: [0, 14, 0, 14], fill: V("bg/canvas"), stroke: V("border/subtle"), strokeWeight: 1, cornerRadius: 16, sizingH: "fixed", sizingV: "hug" },
      children: [v2MealRow({ time: "12:14", title: "ข้าวกะเพราอกไก่ไข่ดาว", kcal: "585", meta: "P 42 · C 58 · F 18  ·  Photo AI", isFav: true }, true)],
    },
  });

  cmds.push({
    command: "node.create",
    params: {
      type: "frame",
      name: "Component / Buttons & Chips",
      x: 1140,
      y: 420,
      width: 360,
      props: {
        layout: "vertical",
        gap: 10,
        padding: 16,
        fill: V("bg/surface"),
        stroke: V("border/subtle"),
        cornerRadius: 16,
        sizingH: "fixed",
        sizingV: "hug",
      },
      children: [
        button("วิเคราะห์สารอาหารด้วย AI", { variant: "primary", height: 42 }),
        button("กรอกเองด้วยมือ (Manual)", { variant: "secondary", height: 42 }),
        button("ไม่พบอาหารในภาพนี้", { variant: "danger", height: 40 }),
      ],
    },
  });

  cmds.push({
    command: "node.create",
    params: {
      type: "frame",
      name: "Component / Bottom Navigation Bar",
      x: 1140,
      y: 620,
      width: 390,
      props: { layout: "vertical", gap: 0, padding: 0, fill: "none", sizingH: "fixed", sizingV: "hug" },
      children: [bottomNav("log")],
    },
  });

  return cmds;
}

// ---------------------------------------------------------------------------
// 5B. Desktop Screens (1440x900) — Dark Mode (7 Screens) & Light Showcase (2)
// ---------------------------------------------------------------------------
function desktopSidebar(activeKey = "log", { showAdmin = false } = {}) {
  const navItems = [
    { key: "log", label: "บันทึก", icon: ICONS.bowl },
    { key: "history", label: "ประวัติ", icon: ICONS.calendar },
    { key: "body", label: "สัดส่วน", icon: ICONS.scale },
    { key: "settings", label: "ตั้งค่า", icon: ICONS.gear },
  ];
  if (showAdmin || activeKey === "admin") {
    navItems.push({ key: "admin", label: "Admin", icon: ICONS.shield });
  }

  return vbox("DesktopSidebar", {
    width: 240,
    padding: [22, 16, 18, 16],
    fill: "bg/surface",
    stroke: "border/subtle",
    strokeWeight: 1,
    mainAlign: "spaceBetween",
    crossAlign: "min",
    sizingH: "fixed",
    sizingV: "fill",
  }, [
    vbox("SidebarTop", { gap: 20, sizingH: "fill" }, [
      hbox("BrandRow", { gap: 10, sizingH: "fill", crossAlign: "center" }, [
        hbox("BrandMark", {
          width: 34,
          height: 34,
          fill: "bg/surface-elevated",
          stroke: "border/subtle",
          radius: 10,
          mainAlign: "center",
          crossAlign: "center",
          sizingH: "fixed",
          sizingV: "fixed",
        }, [
          vec("LensLogo", ICONS.lens, { width: 18, height: 18, stroke: "text/primary", strokeWeight: 2 }),
        ]),
        vbox("BrandText", { gap: 0, sizingH: "hug" }, [
          txt("MacroLens", { size: 15, weight: 700, numeric: true, color: "text/primary" }),
          txt("Telemetry Tracker", { size: 10, weight: 500, color: "text/muted" }),
        ]),
      ]),

      hbox("SidebarAddCTA", {
        height: 42,
        padding: [0, 12, 0, 14],
        fill: "accent/primary",
        radius: 12,
        mainAlign: "spaceBetween",
        crossAlign: "center",
        sizingH: "fill",
        sizingV: "fixed",
      }, [
        hbox("AddCTALeft", { gap: 8, crossAlign: "center", sizingH: "hug" }, [
          vec("PlusIco", ICONS.plus, { width: 15, height: 15, stroke: "text/on-accent", strokeWeight: 2.3 }),
          txt("เพิ่มมื้ออาหาร", { size: 13, weight: 600, color: "text/on-accent" }),
        ]),
        hbox("KeyN", {
          padding: [2, 6, 2, 6],
          fill: "text/on-accent",
          opacity: 0.2,
          radius: 6,
          sizingH: "hug",
          sizingV: "hug",
        }, [
          txt("N", { size: 10, weight: 700, numeric: true, color: "text/on-accent" }),
        ]),
      ]),

      vbox("SidebarNav", { gap: 4, sizingH: "fill" }, navItems.map((item) => {
        const active = item.key === activeKey;
        return hbox(`NavItem:${item.key}`, {
          gap: 10,
          height: 40,
          padding: [0, 12, 0, 12],
          fill: active ? "accent/primary-soft" : "none",
          stroke: active ? "border/subtle" : undefined,
          radius: 11,
          crossAlign: "center",
          sizingH: "fill",
          sizingV: "fixed",
        }, [
          vec(`NavIco:${item.key}`, item.icon, {
            width: 17,
            height: 17,
            stroke: active ? "accent/primary" : "text/muted",
            strokeWeight: active ? 2.1 : 1.7,
          }),
          txt(item.label, {
            size: 13,
            weight: active ? 700 : 500,
            color: active ? "text/primary" : "text/secondary",
          }),
        ]);
      })),
    ]),

    vbox("SidebarFooter", { gap: 10, sizingH: "fill" }, [
      divider("FooterDiv"),
      hbox("QuotaPill", {
        padding: [6, 10, 6, 10],
        fill: "bg/surface-elevated",
        radius: 10,
        mainAlign: "spaceBetween",
        crossAlign: "center",
        sizingH: "fill",
      }, [
        hbox("QuotaDotLabel", { gap: 6, crossAlign: "center", sizingH: "hug" }, [
          ellipse("QuotaDot", { width: 6, height: 6, fill: "accent/teal" }),
          txt("โควตา AI วันนี้", { size: 11, weight: 500, color: "text/secondary" }),
        ]),
        txt("2/3", { size: 11, weight: 700, numeric: true, color: "text/primary" }),
      ]),
      hbox("ThemeCompact", {
        gap: 2,
        padding: 3,
        fill: "bg/canvas",
        stroke: "border/subtle",
        radius: 10,
        sizingH: "fill",
      }, [
        hbox("OptSys", { padding: [5, 0, 5, 0], radius: 7, mainAlign: "center", sizingH: "fill" }, [
          txt("ระบบ", { size: 10, weight: 500, color: "text/secondary" }),
        ]),
        hbox("OptLight", { padding: [5, 0, 5, 0], radius: 7, mainAlign: "center", sizingH: "fill" }, [
          txt("สว่าง", { size: 10, weight: 500, color: "text/secondary" }),
        ]),
        hbox("OptDark", { padding: [5, 0, 5, 0], fill: "accent/primary", radius: 7, mainAlign: "center", sizingH: "fill" }, [
          txt("มืด", { size: 10, weight: 700, color: "text/on-accent" }),
        ]),
      ]),
      hbox("ShortcutsHint", {
        padding: [6, 10, 6, 10],
        radius: 10,
        mainAlign: "spaceBetween",
        crossAlign: "center",
        sizingH: "fill",
      }, [
        txt("คีย์ลัด Desktop", { size: 11, weight: 500, color: "text/muted" }),
        hbox("KeyQ", {
          padding: [1, 6, 1, 6],
          fill: "bg/surface-elevated",
          stroke: "border/subtle",
          radius: 5,
          sizingH: "hug",
        }, [
          txt("?", { size: 10, weight: 700, numeric: true, color: "text/secondary" }),
        ]),
      ]),
    ]),
  ]);
}

function desktopShellFrame(name, x, y, activeKey, contentChildren, { gap = 24, showAdmin = false } = {}) {
  return {
    type: "frame",
    name,
    x,
    y,
    width: 1440,
    height: 900,
    props: {
      layout: "horizontal",
      gap: 0,
      padding: 0,
      fill: V("bg/canvas"),
      stroke: V("border/subtle"),
      strokeWeight: 1,
      strokeAlign: "inside",
      cornerRadius: 16,
      clip: true,
    },
    children: [
      desktopSidebar(activeKey, { showAdmin }),
      vbox("DesktopMain", {
        gap,
        padding: [34, 44, 32, 44],
        sizingH: "fill",
        sizingV: "fill",
        clip: true,
      }, contentChildren),
    ],
  };
}

function desktopMealRow(m, isLast = false) {
  return vbox(`DMealWrap:${m.title}`, { gap: 0, sizingH: "fill" }, [
    hbox(`DMeal:${m.title}`, {
      gap: 16,
      padding: [14, 0, 14, 0],
      mainAlign: "spaceBetween",
      crossAlign: "center",
      sizingH: "fill",
    }, [
      txt(m.time, { size: 12, weight: 500, numeric: true, color: "text/muted", width: 44 }),
      hbox(`DThumb:${m.title}`, {
        width: 56,
        height: 56,
        fill: "bg/surface-elevated",
        stroke: "border/subtle",
        radius: 12,
        mainAlign: "center",
        crossAlign: "center",
        sizingH: "fixed",
        sizingV: "fixed",
      }, [
        vec(`DThumbIco:${m.title}`, m.icon || ICONS.bowl, { width: 20, height: 20, stroke: "text/muted", strokeWeight: 1.6 }),
      ]),
      vbox(`DMealInfo:${m.title}`, { gap: 6, sizingH: "fill" }, [
        hbox(`DTitleRow:${m.title}`, { gap: 8, crossAlign: "center", sizingH: "fill" }, [
          txt(m.title, { size: 14, weight: 600, color: "text/primary" }),
          ...(m.isFav ? [vec(`DFav:${m.title}`, ICONS.star, { width: 12, height: 12, stroke: "accent/amber", fill: "accent/amber" })] : []),
          ...(m.isBuffet ? [badge("Buffet", { bg: "accent/amber-soft", fg: "accent/amber", size: 10 })] : []),
        ]),
        hbox(`DMacroLine:${m.title}`, { gap: 14, crossAlign: "center", sizingH: "hug" }, [
          txt(`P ${m.p}g`, { size: 11, weight: 600, numeric: true, color: "accent/teal" }),
          txt(`C ${m.c}g`, { size: 11, weight: 600, numeric: true, color: "accent/amber" }),
          txt(`F ${m.f}g`, { size: 11, weight: 600, numeric: true, color: "accent/rose" }),
          txt(`·  ${m.source}`, { size: 11, weight: 400, color: "text/muted" }),
        ]),
        hbox(`DSplitBar:${m.title}`, { gap: 2, height: 4, width: 260, radius: 99, clip: true, sizingH: "fixed", sizingV: "fixed" }, [
          rect("SP", { width: m.bp || 95, height: 4, fill: "accent/teal", sizingH: "fixed", sizingV: "fixed" }),
          rect("SC", { width: m.bc || 105, height: 4, fill: "accent/amber", sizingH: "fixed", sizingV: "fixed" }),
          rect("SF", { width: m.bf || 56, height: 4, fill: "accent/rose", sizingH: "fixed", sizingV: "fixed" }),
        ]),
      ]),
      hbox(`DMealRight:${m.title}`, { gap: 18, crossAlign: "center", sizingH: "hug" }, [
        vbox(`DKcal:${m.title}`, { gap: 1, crossAlign: "max", sizingH: "hug" }, [
          txt(m.kcal, { size: 18, weight: 700, numeric: true, color: "text/primary" }),
          txt("kcal", { size: 10, weight: 500, color: "text/muted" }),
        ]),
        hbox(`DActs:${m.title}`, { gap: 8, sizingH: "hug" }, [
          hbox("ShareBtn", { width: 32, height: 32, fill: "bg/surface-elevated", stroke: "border/subtle", radius: 8, mainAlign: "center", sizingH: "fixed", sizingV: "fixed" }, [
            vec("ShIco", ICONS.share, { width: 13, height: 13, stroke: "text/secondary" }),
          ]),
          hbox("StarBtn", { width: 32, height: 32, fill: "bg/surface-elevated", stroke: "border/subtle", radius: 8, mainAlign: "center", sizingH: "fixed", sizingV: "fixed" }, [
            vec("StIco", ICONS.star, { width: 13, height: 13, stroke: m.isFav ? "accent/amber" : "text/secondary", fill: m.isFav ? "accent/amber" : "none" }),
          ]),
        ]),
      ]),
    ]),
    ...(isLast ? [] : [divider(`DMealDiv:${m.title}`)]),
  ]);
}

function buildDesktop01Login(x, y) {
  const specs = [
    { num: "01", title: "AI Vision วิเคราะห์อาหารไทย", sub: "แยกส่วนประกอบ Breakdown + ตัวคูณ 0.5x / 1x / 1.5x" },
    { num: "02", title: "กันรูปซ้ำอัจฉริยะ 2 ระดับ", sub: "บล็อกไฟล์ซ้ำทันที และเตือนมื้อเดียวกันภายใน 2 นาที" },
    { num: "03", title: "Weekly Trend & Lean Mass", sub: "เฉลี่ยตามวันที่บันทึกจริง ลดความผันผวนรายวัน" },
  ];
  return {
    type: "frame",
    name: "01 Login (Desktop Split)",
    x,
    y,
    width: 1440,
    height: 900,
    props: {
      layout: "horizontal",
      gap: 72,
      padding: [80, 140, 80, 140],
      mainAlign: "center",
      crossAlign: "center",
      fill: V("bg/canvas"),
      stroke: V("border/subtle"),
      strokeWeight: 1,
      strokeAlign: "inside",
      cornerRadius: 16,
      clip: true,
    },
    children: [
      vbox("LoginLeft", { gap: 32, sizingH: "fill" }, [
        vbox("HeroBrand", { gap: 16, sizingH: "fill" }, [
          hbox("LogoBox", {
            width: 60,
            height: 60,
            fill: "bg/surface",
            stroke: "border/subtle",
            radius: 18,
            mainAlign: "center",
            crossAlign: "center",
            sizingH: "fixed",
            sizingV: "fixed",
          }, [
            vec("Lens", ICONS.lens, { width: 30, height: 30, stroke: "text/primary", strokeWeight: 2 }),
          ]),
          txt("MacroLens", { size: 42, weight: 700, numeric: true, color: "text/primary" }),
          txt("ติดตามโภชนาการจากรูปถ่ายด้วย AI และแนวโน้มสัดส่วนร่างกายรายสัปดาห์ — ใช้งานได้ทั้งมือถือและเดสก์ท็อป", {
            size: 16,
            weight: 400,
            color: "text/secondary",
            width: 520,
          }),
        ]),
        vbox("SpecList", { gap: 0, sizingH: "fill" }, [
          divider("SpecTop"),
          ...specs.flatMap((s) => [
            hbox(`Spec:${s.num}`, { gap: 16, padding: [18, 0, 18, 0], crossAlign: "min", sizingH: "fill" }, [
              txt(s.num, { size: 13, weight: 700, numeric: true, color: "text/muted", width: 28 }),
              vbox(`SpecCopy:${s.num}`, { gap: 3, sizingH: "fill" }, [
                txt(s.title, { size: 15, weight: 600, color: "text/primary" }),
                txt(s.sub, { size: 13, weight: 400, color: "text/secondary" }),
              ]),
            ]),
            divider(`SpecDiv:${s.num}`),
          ]),
        ]),
      ]),

      vbox("LoginCardRight", {
        gap: 20,
        width: 420,
        padding: 32,
        fill: "bg/surface",
        stroke: "border/subtle",
        radius: 20,
        sizingH: "fixed",
        sizingV: "hug",
      }, [
        vbox("CardHead", { gap: 6, sizingH: "fill" }, [
          txt("เข้าสู่ระบบ", { size: 22, weight: 700, color: "text/primary" }),
          txt("เชื่อมต่อบัญชี Google เพื่อซิงก์ข้อมูลระหว่างมือถือและคอมพิวเตอร์", {
            size: 13,
            color: "text/secondary",
            width: 356,
          }),
        ]),
        button("เข้าสู่ระบบด้วย Google", {
          variant: "primary",
          height: 48,
          iconVec: vec("G", ICONS.google, { width: 16, height: 16, stroke: "text/on-accent", fill: "text/on-accent", strokeWeight: 0 }),
        }),
        divider("CardDiv"),
        hbox("CardFoot", { mainAlign: "spaceBetween", sizingH: "fill" }, [
          txt("โควตา AI ฟรี 3 ครั้ง/วัน", { size: 11, color: "text/muted" }),
          txt("กรอกมือไม่จำกัด", { size: 11, color: "text/muted" }),
        ]),
      ]),
    ],
  };
}

function buildDesktop02DailyLog(x, y, name = "02 Daily Food Log (Desktop)") {
  const days = [
    { d: "จ", n: "16", dot: true },
    { d: "อ", n: "17", dot: true },
    { d: "พ", n: "18", dot: true },
    { d: "พฤ", n: "19", active: true, dot: true },
    { d: "ศ", n: "20", dot: false },
    { d: "ส", n: "21", dot: false },
    { d: "อา", n: "22", dot: false },
  ];
  const meals = [
    { time: "08:15", title: "กรีกโยเกิร์ต + เวย์โปรตีน + กล้วย", kcal: "340", p: 32, c: 42, f: 4, source: "Photo AI · EXIF", icon: ICONS.camera, isFav: true, bp: 110, bc: 120, bf: 26 },
    { time: "12:20", title: "ข้าวกะเพราอกไก่ไข่ดาว (ข้าวครึ่งจาน)", kcal: "585", p: 42, c: 58, f: 18, source: "Photo AI · EXIF", icon: ICONS.camera, isFav: true, bp: 102, bc: 98, bf: 56 },
    { time: "15:40", title: "นมถั่วเหลืองสูตรน้ำตาลน้อย", kcal: "145", p: 14, c: 12, f: 4, source: "บาร์โค้ด · กรอกเวลาเอง", icon: ICONS.lens, bp: 90, bc: 95, bf: 70 },
    { time: "19:05", title: "แซลมอนย่าง + ข้าวกล้อง + ผักลวก", kcal: "570", p: 30, c: 50, f: 26, source: "Text AI · เวลาอัปโหลด", icon: ICONS.spark, bp: 74, bc: 88, bf: 94 },
  ];

  return desktopShellFrame(name, x, y, "log", [
    hbox("DailyWorkspace", { gap: 36, crossAlign: "min", sizingH: "fill", sizingV: "fill" }, [
      // Left Sticky Telemetry Column (360px)
      vbox("DailyLeftCol", { gap: 18, width: 360, sizingH: "fixed", sizingV: "hug" }, [
        hbox("DateHeader", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
          hbox("DateBtn", { gap: 6, crossAlign: "center", sizingH: "hug" }, [
            txt("พฤ. 19 ธ.ค.", { size: 22, weight: 700, color: "text/primary" }),
            txt("▾", { size: 14, weight: 600, color: "text/muted" }),
          ]),
          badge("AI 2/3", { bg: "accent/teal-soft", fg: "accent/teal", numeric: true }),
        ]),

        hbox("WeekStrip", { gap: 4, padding: 6, fill: "bg/surface", stroke: "border/subtle", radius: 14, sizingH: "fill" }, days.map((dy) => (
          vbox(`Day:${dy.n}`, {
            gap: 4,
            padding: [8, 0, 8, 0],
            fill: dy.active ? "accent/primary" : "none",
            radius: 10,
            mainAlign: "center",
            crossAlign: "center",
            sizingH: "fill",
          }, [
            txt(dy.d, { size: 10, weight: dy.active ? 700 : 500, color: dy.active ? "text/on-accent" : "text/muted" }),
            txt(dy.n, { size: 14, weight: 700, numeric: true, color: dy.active ? "text/on-accent" : "text/primary" }),
            ellipse(`Dot:${dy.n}`, { width: 4, height: 4, fill: dy.dot ? (dy.active ? "text/on-accent" : "text/muted") : "none" }),
          ])
        ))),

        v2HeroSummaryCard(),

        hbox("KeyTip", { gap: 8, padding: [10, 14, 10, 14], fill: "bg/surface", stroke: "border/subtle", radius: 12, sizingH: "fill" }, [
          txt("คีย์ลัด:", { size: 11, weight: 600, color: "text/secondary" }),
          txt("← / → เปลี่ยนวัน  ·  N เพิ่มมื้ออาหาร", { size: 11, weight: 500, color: "text/muted" }),
        ]),
      ]),

      // Right Fluid Meal Timeline Column
      vbox("DailyRightCol", { gap: 12, sizingH: "fill" }, [
        hbox("TimelineHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
          hbox("TimelineTitleGrp", { gap: 10, crossAlign: "baseline", sizingH: "hug" }, [
            txt("มื้ออาหารวันนี้", { size: 18, weight: 700, color: "text/primary" }),
            txt("4 รายการ", { size: 12, weight: 500, numeric: true, color: "text/muted" }),
          ]),
          hbox("InlineAddBtn", {
            gap: 6,
            padding: [7, 14, 7, 14],
            fill: "bg/surface",
            stroke: "border/subtle",
            radius: 10,
            crossAlign: "center",
            sizingH: "hug",
          }, [
            vec("P", ICONS.plus, { width: 13, height: 13, stroke: "text/primary" }),
            txt("เพิ่มมื้อ", { size: 12, weight: 600, color: "text/primary" }),
          ]),
        ]),

        vbox("MealLedger", { gap: 0, sizingH: "fill" }, [
          divider("LedgerTop"),
          ...meals.map((m, idx) => desktopMealRow(m, idx === meals.length - 1)),
        ]),
      ]),
    ]),
  ]);
}

function buildDesktop03AddAIPreviewDialog(x, y) {
  const breakdown = [
    { item: "ข้าวสวยหอมมะลิ", portion: "1 ถ้วย (150g)", kcal: 195, p: 4, c: 42, f: 1, tag: "AI" },
    { item: "อกไก่ผัดกะเพรา", portion: "120g", kcal: 245, p: 32, c: 8, f: 9, tag: "แก้ไขแล้ว" },
    { item: "ไข่ดาวทอด", portion: "1 ฟอง", kcal: 145, p: 6, c: 1, f: 12, tag: "AI" },
  ];
  return {
    type: "frame",
    name: "03 Add Food & AI Preview Dialog (Desktop)",
    x,
    y,
    width: 1440,
    height: 900,
    props: {
      layout: "horizontal",
      mainAlign: "center",
      crossAlign: "center",
      padding: 40,
      fill: V("bg/canvas"),
      stroke: V("border/subtle"),
      strokeWeight: 1,
      strokeAlign: "inside",
      cornerRadius: 16,
      clip: true,
    },
    children: [
      vbox("AIPreviewDialog", {
        gap: 20,
        width: 960,
        padding: 28,
        fill: "bg/surface",
        stroke: "border/accent",
        radius: 20,
        sizingH: "fixed",
        sizingV: "hug",
      }, [
        hbox("DialogHeader", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
          hbox("DTitle", { gap: 10, crossAlign: "center", sizingH: "hug" }, [
            txt("ตรวจสอบผลวิเคราะห์ AI", { size: 18, weight: 700, color: "text/primary" }),
            badge("Photo AI · EXIF", { bg: "accent/teal-soft", fg: "accent/teal" }),
            badge("Drag & Drop / Ctrl+V", { bg: "bg/surface-elevated", fg: "text/secondary", stroke: "border/subtle" }),
          ]),
          txt("Esc เพื่อปิด", { size: 11, weight: 500, color: "text/muted" }),
        ]),

        divider("DlgDiv"),

        hbox("DlgTwoCol", { gap: 28, crossAlign: "min", sizingH: "fill" }, [
          // Left Column: Photo + AI Explanation + Date/Source
          vbox("DlgLeft", { gap: 14, width: 340, sizingH: "fixed" }, [
            vbox("PhotoFrame", {
              height: 220,
              fill: "bg/surface-elevated",
              stroke: "border/subtle",
              radius: 16,
              mainAlign: "center",
              crossAlign: "center",
              gap: 10,
              sizingH: "fill",
              sizingV: "fixed",
            }, [
              vec("CamBig", ICONS.camera, { width: 32, height: 32, stroke: "text/muted", strokeWeight: 1.5 }),
              txt("ภาพอาหารที่บีบอัดแล้ว (WebP 768px)", { size: 12, weight: 500, color: "text/secondary" }),
              txt("ลากรูปใหม่มาวาง หรือกด Ctrl+V เพื่อเปลี่ยน", { size: 11, color: "text/muted" }),
            ]),
            vbox("AIExplain", { gap: 6, padding: 14, fill: "bg/canvas", stroke: "border/subtle", radius: 14 }, [
              txt("สิ่งที่ AI เห็นในภาพ", { size: 12, weight: 700, color: "text/primary" }),
              txt("พบข้าวสวยประมาณ 1 ทัพพีครึ่ง ผัดกะเพราอกไก่สับน้ำมันน้อย และไข่ดาวขอบกรอบ 1 ฟอง คำนวณจากขนาดจานมาตรฐาน 9 นิ้ว", {
                size: 12,
                color: "text/secondary",
                width: 312,
              }),
            ]),
            hbox("DateSourceBox", { padding: [10, 12, 10, 12], fill: "bg/surface-elevated", radius: 12, mainAlign: "spaceBetween", sizingH: "fill" }, [
              txt("19 ธ.ค. · 12:20 น.", { size: 12, weight: 600, numeric: true, color: "text/primary" }),
              txt("จาก EXIF", { size: 11, weight: 600, color: "accent/teal" }),
            ]),
          ]),

          // Right Column: Menu Name + Multipliers + Macro Grid + Ingredient Editor + Save
          vbox("DlgRight", { gap: 16, sizingH: "fill" }, [
            hbox("MenuNameRow", { gap: 10, crossAlign: "center", sizingH: "fill" }, [
              hbox("MenuInput", { padding: [10, 14, 10, 14], fill: "bg/surface-elevated", stroke: "border/subtle", radius: 12, sizingH: "fill" }, [
                txt("ข้าวกะเพราอกไก่ไข่ดาว", { size: 15, weight: 700, color: "text/primary" }),
              ]),
              hbox("MultRow", { gap: 4, padding: 4, fill: "bg/canvas", stroke: "border/subtle", radius: 10, sizingH: "hug" }, [
                badge("0.5x", { bg: "none", fg: "text/secondary", numeric: true }),
                badge("1x", { bg: "accent/primary", fg: "text/on-accent", numeric: true }),
                badge("1.5x", { bg: "none", fg: "text/secondary", numeric: true }),
              ]),
            ]),

            hbox("MacroSummary4", { gap: 10, sizingH: "fill" }, [
              vbox("M1", { padding: 12, fill: "bg/canvas", stroke: "border/subtle", radius: 12, gap: 2, sizingH: "fill" }, [
                txt("แคลอรี่", { size: 10, color: "text/muted" }),
                txt("585", { size: 22, weight: 700, numeric: true, color: "text/primary" }),
              ]),
              vbox("M2", { padding: 12, fill: "bg/canvas", stroke: "border/subtle", radius: 12, gap: 2, sizingH: "fill" }, [
                txt("โปรตีน (g)", { size: 10, color: "text/muted" }),
                txt("42", { size: 22, weight: 700, numeric: true, color: "accent/teal" }),
              ]),
              vbox("M3", { padding: 12, fill: "bg/canvas", stroke: "border/subtle", radius: 12, gap: 2, sizingH: "fill" }, [
                txt("คาร์บ (g)", { size: 10, color: "text/muted" }),
                txt("51", { size: 22, weight: 700, numeric: true, color: "accent/amber" }),
              ]),
              vbox("M4", { padding: 12, fill: "bg/canvas", stroke: "border/subtle", radius: 12, gap: 2, sizingH: "fill" }, [
                txt("ไขมัน (g)", { size: 10, color: "text/muted" }),
                txt("22", { size: 22, weight: 700, numeric: true, color: "accent/rose" }),
              ]),
            ]),

            vbox("FixBox", { gap: 8, padding: 12, fill: "bg/canvas", stroke: "border/accent", radius: 12 }, [
              hbox("FixHead", { mainAlign: "spaceBetween", sizingH: "fill" }, [
                txt("ปรับผลด้วย AI (ฟรี 1 ครั้ง)", { size: 12, weight: 600, color: "text/primary" }),
                txt("Single-use token", { size: 10, color: "text/muted" }),
              ]),
              hbox("FixInputRow", { gap: 8, sizingH: "fill" }, [
                hbox("FixInp", { height: 36, padding: [0, 12, 0, 12], fill: "bg/surface-elevated", stroke: "border/subtle", radius: 9, sizingH: "fill", sizingV: "fixed" }, [
                  txt("เช่น เปลี่ยนเป็นข้าวครึ่งจาน ไม่ใส่ไข่แดง...", { size: 11, color: "text/muted" }),
                ]),
                hbox("FixBtn", { height: 36, padding: [0, 14, 0, 14], fill: "bg/surface-elevated", stroke: "border/accent", radius: 9, sizingH: "hug", sizingV: "fixed" }, [
                  txt("ปรับด้วย AI", { size: 11, weight: 600, color: "text/primary" }),
                ]),
              ]),
            ]),

            vbox("IngredientsBox", { gap: 0, sizingH: "fill" }, [
              hbox("IngHead", { mainAlign: "spaceBetween", padding: [0, 0, 6, 0], sizingH: "fill" }, [
                txt("ส่วนประกอบ (Auto-Sum)", { size: 12, weight: 700, color: "text/primary" }),
                txt("+ เพิ่มวัตถุดิบ", { size: 11, weight: 600, color: "accent/teal" }),
              ]),
              divider("IngTop"),
              ...breakdown.flatMap((b) => [
                hbox(`Ing:${b.item}`, { padding: [9, 0, 9, 0], mainAlign: "spaceBetween", sizingH: "fill" }, [
                  hbox(`IngL:${b.item}`, { gap: 8, crossAlign: "center", sizingH: "hug" }, [
                    txt(b.item, { size: 12, weight: 600, color: "text/primary" }),
                    txt(b.portion, { size: 11, color: "text/muted" }),
                    ...(b.tag === "แก้ไขแล้ว" ? [badge("แก้ไขแล้ว", { bg: "accent/amber-soft", fg: "accent/amber", size: 9 })] : []),
                  ]),
                  txt(`${b.kcal} kcal  ·  P${b.p} C${b.c} F${b.f}`, { size: 11, weight: 600, numeric: true, color: "text/secondary" }),
                ]),
                divider(`IngD:${b.item}`),
              ]),
            ]),

            hbox("DlgActions", { gap: 10, sizingH: "fill" }, [
              hbox("BackBtn", { height: 44, padding: [0, 20, 0, 20], fill: "bg/surface-elevated", stroke: "border/subtle", radius: 12, sizingH: "hug", sizingV: "fixed" }, [
                txt("ย้อนกลับ", { size: 13, weight: 600, color: "text/primary" }),
              ]),
              button("ยืนยันบันทึกมื้ออาหาร", { variant: "primary", height: 44 }),
            ]),
          ]),
        ]),
      ]),
    ],
  };
}

function buildDesktop04HistoryCalendar(x, y, name = "04 History — Calendar Split (Desktop)") {
  const dow = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
  const weeks = [
    [
      { n: "9", k: "2.1k", s: "ok" }, { n: "10", k: "1.9k", s: "ok" }, { n: "11", k: "2.5k", s: "over" },
      { n: "12", k: "2.0k", s: "ok" }, { n: "13", k: "1.5k", s: "under" }, { n: "14", k: "2.1k", s: "ok" }, { n: "15", k: "—", s: "empty" },
    ],
    [
      { n: "16", k: "2.0k", s: "ok" }, { n: "17", k: "2.2k", s: "ok" }, { n: "18", k: "1.8k", s: "under" },
      { n: "19", k: "1.6k", s: "ok", sel: true }, { n: "20", k: "—", s: "empty" }, { n: "21", k: "—", s: "empty" }, { n: "22", k: "—", s: "empty" },
    ],
    [
      { n: "23", k: "—", s: "empty" }, { n: "24", k: "—", s: "empty" }, { n: "25", k: "—", s: "empty" },
      { n: "26", k: "—", s: "empty" }, { n: "27", k: "—", s: "empty" }, { n: "28", k: "—", s: "empty" }, { n: "29", k: "—", s: "empty" },
    ],
  ];
  const stStyle = {
    ok: { bg: "accent/teal-soft", fg: "accent/teal", br: "accent/teal" },
    under: { bg: "accent/amber-soft", fg: "accent/amber", br: "accent/amber" },
    over: { bg: "accent/rose-soft", fg: "accent/rose", br: "accent/rose" },
    empty: { bg: "bg/surface-elevated", fg: "text/muted", br: "border/subtle" },
  };
  const previewMeals = [
    { t: "08:15", name: "กรีกโยเกิร์ต + เวย์โปรตีน", kcal: "340 kcal" },
    { t: "12:20", name: "ข้าวกะเพราอกไก่ไข่ดาว", kcal: "585 kcal" },
    { t: "15:40", name: "นมถั่วเหลืองน้ำตาลน้อย", kcal: "145 kcal" },
    { t: "19:05", name: "แซลมอนย่าง + ข้าวกล้อง", kcal: "570 kcal" },
  ];

  return desktopShellFrame(name, x, y, "history", [
    hbox("HistTopBar", { mainAlign: "spaceBetween", crossAlign: "center", gap: 20, sizingH: "fill" }, [
      txt("ประวัติ", { size: 22, weight: 700, color: "text/primary" }),
      hbox("HistControls", { gap: 12, crossAlign: "center", sizingH: "hug" }, [
        hbox("SearchInp", { width: 280, height: 40, gap: 8, padding: [0, 12, 0, 12], fill: "bg/surface", stroke: "border/subtle", radius: 11, sizingH: "fixed", sizingV: "fixed" }, [
          vec("SIco", ICONS.search, { width: 15, height: 15, stroke: "text/muted" }),
          txt("ค้นหาชื่อเมนู...", { size: 12, color: "text/muted" }),
        ]),
        hbox("SegTabs", { gap: 2, padding: 3, fill: "bg/surface-elevated", radius: 11, sizingH: "hug" }, [
          hbox("SegCal", { padding: [7, 16, 7, 16], fill: "accent/primary", radius: 8, sizingH: "hug" }, [
            txt("ปฏิทิน", { size: 12, weight: 700, color: "text/on-accent" }),
          ]),
          hbox("SegList", { padding: [7, 16, 7, 16], radius: 8, sizingH: "hug" }, [
            txt("รายการ", { size: 12, weight: 600, color: "text/secondary" }),
          ]),
        ]),
      ]),
    ]),

    hbox("CalSplit", { gap: 32, crossAlign: "min", sizingH: "fill", sizingV: "fill" }, [
      // Left: Heatmap + Weekly Summary + Legend
      vbox("CalLeft", { gap: 16, sizingH: "fill" }, [
        hbox("MonthNav", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
          hbox("PrevM", { width: 34, height: 34, fill: "bg/surface", stroke: "border/subtle", radius: 9, mainAlign: "center", sizingH: "fixed", sizingV: "fixed" }, [
            txt("‹", { size: 16, weight: 600, color: "text/primary" }),
          ]),
          txt("ธันวาคม 2026", { size: 16, weight: 700, color: "text/primary" }),
          hbox("NextM", { width: 34, height: 34, fill: "bg/surface", stroke: "border/subtle", radius: 9, mainAlign: "center", sizingH: "fixed", sizingV: "fixed" }, [
            txt("›", { size: 16, weight: 600, color: "text/primary" }),
          ]),
        ]),

        hbox("DowRow", { gap: 6, sizingH: "fill" }, dow.map((d) => (
          hbox(`Dow:${d}`, { mainAlign: "center", sizingH: "fill" }, [
            txt(d, { size: 11, weight: 600, color: "text/muted" }),
          ])
        ))),

        vbox("WeeksWrap", { gap: 6, sizingH: "fill" }, weeks.map((wk, wIdx) => (
          hbox(`Wk:${wIdx}`, {
            gap: 6,
            padding: 5,
            fill: wIdx === 1 ? "accent/primary-soft" : "none",
            stroke: wIdx === 1 ? "border/accent" : undefined,
            radius: 14,
            sizingH: "fill",
          }, wk.map((c) => {
            const st = stStyle[c.s];
            return vbox(`Cell:${c.n}`, {
              gap: 3,
              height: 60,
              fill: st.bg,
              stroke: c.sel ? "accent/primary" : st.br,
              strokeWeight: c.sel ? 2 : 1,
              radius: 10,
              mainAlign: "center",
              crossAlign: "center",
              sizingH: "fill",
              sizingV: "fixed",
            }, [
              txt(c.n, { size: 13, weight: 700, numeric: true, color: c.sel ? "text/primary" : st.fg }),
              txt(c.k, { size: 10, weight: 600, numeric: true, color: st.fg }),
            ]);
          }))
        ))),

        vbox("WeekSummaryCard", { gap: 12, padding: 20, fill: "bg/surface", stroke: "border/subtle", radius: 16 }, [
          hbox("WSHead", { mainAlign: "spaceBetween", sizingH: "fill" }, [
            txt("สรุปสัปดาห์ 16 ธ.ค. – 22 ธ.ค.", { size: 13, weight: 700, color: "text/primary" }),
            badge("7 วัน", { bg: "bg/surface-elevated", fg: "text/secondary", numeric: true }),
          ]),
          hbox("WSKpis", { gap: 24, sizingH: "fill" }, [
            vbox("WS1", { gap: 2, sizingH: "fill" }, [
              txt("Avg Kcal / วันจริง", { size: 11, color: "text/secondary" }),
              txt("1,920", { size: 22, weight: 700, numeric: true, color: "text/primary" }),
            ]),
            vbox("WS2", { gap: 2, sizingH: "fill" }, [
              txt("Avg Protein / วัน", { size: 11, color: "text/secondary" }),
              txt("126 g", { size: 22, weight: 700, numeric: true, color: "accent/teal" }),
            ]),
            vbox("WS3", { gap: 2, sizingH: "fill" }, [
              txt("บันทึกแล้ว", { size: 11, color: "text/secondary" }),
              txt("4/7 วัน", { size: 22, weight: 700, numeric: true, color: "text/primary" }),
            ]),
            vbox("WS4", { gap: 2, sizingH: "fill" }, [
              txt("มื้อ Buffet", { size: 11, color: "text/secondary" }),
              txt("1 มื้อ", { size: 22, weight: 700, numeric: true, color: "accent/amber" }),
            ]),
          ]),
        ]),

        hbox("LegendRow", { gap: 20, padding: [10, 16, 10, 16], fill: "bg/surface", stroke: "border/subtle", radius: 12, sizingH: "fill" }, [
          txt("● ตรงเป้า 85–110%", { size: 11, color: "accent/teal" }),
          txt("● ต่ำกว่าเป้า", { size: 11, color: "accent/amber" }),
          txt("● เกินเป้า", { size: 11, color: "accent/rose" }),
          txt("● ไม่มีบันทึก", { size: 11, color: "text/muted" }),
        ]),
      ]),

      // Right: Inline Day Preview Panel (380px)
      vbox("InlinePreviewPanel", { gap: 16, width: 380, padding: 22, fill: "bg/surface", stroke: "border/subtle", radius: 18, sizingH: "fixed" }, [
        hbox("PrevHead", { mainAlign: "spaceBetween", crossAlign: "min", sizingH: "fill" }, [
          vbox("PrevTitles", { gap: 2, sizingH: "hug" }, [
            txt("พฤ. 19 ธ.ค.", { size: 18, weight: 700, color: "text/primary" }),
            txt("พรีวิววันที่เลือก · 4 รายการ", { size: 11, color: "text/muted" }),
          ]),
          badge("1,640 / 2,200", { bg: "accent/teal-soft", fg: "accent/teal", numeric: true }),
        ]),
        divider("PrevDiv"),
        vbox("PrevMeals", { gap: 8, sizingH: "fill" }, previewMeals.map((pm) => (
          hbox(`PM:${pm.t}`, { padding: [11, 12, 11, 12], fill: "bg/canvas", stroke: "border/subtle", radius: 12, mainAlign: "spaceBetween", sizingH: "fill" }, [
            hbox(`PML:${pm.t}`, { gap: 10, sizingH: "hug" }, [
              txt(pm.t, { size: 11, weight: 500, numeric: true, color: "text/muted" }),
              txt(pm.name, { size: 12, weight: 600, color: "text/primary" }),
            ]),
            txt(pm.kcal, { size: 12, weight: 700, numeric: true, color: "text/secondary" }),
          ])
        ))),
        button("ไปแก้ไขในหน้าบันทึก", { variant: "primary", height: 42 }),
      ]),
    ]),
  ]);
}

function buildDesktop05HistoryList(x, y) {
  const chips = ["ทั้งหมด", "Photo AI", "บาร์โค้ด", "ฉลาก AI", "พิมพ์ AI", "กรอกมือ", "Buffet", "ปักดาว"];
  const rows = [
    { time: "19 ธ.ค. · 12:20", title: "ข้าวกะเพราอกไก่ไข่ดาว", kcal: "585", p: 42, c: 58, f: 18, source: "Photo AI · EXIF", isFav: true, bp: 102, bc: 98, bf: 56 },
    { time: "18 ธ.ค. · 19:05", title: "แซลมอนย่าง + ข้าวกล้อง", kcal: "570", p: 30, c: 50, f: 26, source: "Text AI · เวลาอัปโหลด", bp: 74, bc: 88, bf: 94 },
    { time: "17 ธ.ค. · 13:10", title: "ชาบูบุฟเฟ่ต์ (ค่ากลาง)", kcal: "2,000", p: 90, c: 220, f: 85, source: "Manual · Buffet", isBuffet: true, bp: 60, bc: 110, bf: 86 },
  ];
  return desktopShellFrame("05 History — List & Filters (Desktop)", x, y, "history", [
    hbox("HistListTop", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
      txt("ประวัติ", { size: 22, weight: 700, color: "text/primary" }),
      hbox("HistListControls", { gap: 12, sizingH: "hug" }, [
        hbox("SearchBox", { width: 320, height: 40, gap: 8, padding: [0, 12, 0, 12], fill: "bg/surface", stroke: "border/subtle", radius: 11, sizingH: "fixed", sizingV: "fixed" }, [
          vec("SIco2", ICONS.search, { width: 15, height: 15, stroke: "text/muted" }),
          txt("ค้นหาชื่อเมนู หรือวัตถุดิบ...", { size: 12, color: "text/muted" }),
        ]),
        hbox("SegTabs2", { gap: 2, padding: 3, fill: "bg/surface-elevated", radius: 11, sizingH: "hug" }, [
          hbox("SegCal2", { padding: [7, 16, 7, 16], radius: 8, sizingH: "hug" }, [
            txt("ปฏิทิน", { size: 12, weight: 600, color: "text/secondary" }),
          ]),
          hbox("SegList2", { padding: [7, 16, 7, 16], fill: "accent/primary", radius: 8, sizingH: "hug" }, [
            txt("รายการ", { size: 12, weight: 700, color: "text/on-accent" }),
          ]),
        ]),
      ]),
    ]),

    hbox("ChipToolbar", { gap: 8, sizingH: "fill" }, chips.map((ch, idx) => (
      badge(ch, {
        bg: idx === 0 ? "accent/primary" : "bg/surface",
        fg: idx === 0 ? "text/on-accent" : "text/secondary",
        stroke: idx === 0 ? undefined : "border/subtle",
        size: 12,
      })
    ))),

    vbox("ListLedger", { gap: 0, sizingH: "fill" }, [
      divider("LTop"),
      ...rows.map((r, idx) => desktopMealRow(r, idx === rows.length - 1)),
    ]),

    hbox("PaginationRow", { mainAlign: "center", padding: [8, 0, 0, 0], sizingH: "fill" }, [
      hbox("LoadMoreBtn", { padding: [10, 28, 10, 28], fill: "bg/surface", stroke: "border/subtle", radius: 12, sizingH: "hug" }, [
        txt("โหลดเพิ่มเติม (20 / 128 รายการ)", { size: 12, weight: 600, numeric: true, color: "text/primary" }),
      ]),
    ]),
  ]);
}

function buildDesktop06BodyMetrics(x, y) {
  const hist = [
    { d: "19 ธ.ค.", w: "71.4 kg", f: "17.8%", l: "58.7 kg", note: "หลังตื่นนอน" },
    { d: "15 ธ.ค.", w: "71.8 kg", f: "18.1%", l: "58.8 kg", note: "หลังวันบุฟเฟ่ต์" },
    { d: "11 ธ.ค.", w: "72.0 kg", f: "18.3%", l: "58.8 kg", note: "—" },
    { d: "07 ธ.ค.", w: "72.3 kg", f: "18.5%", l: "58.9 kg", note: "เริ่มสัปดาห์ใหม่" },
  ];
  return desktopShellFrame("06 Body Metrics (Desktop)", x, y, "body", [
    hbox("BodyHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
      txt("สัดส่วนร่างกาย", { size: 22, weight: 700, color: "text/primary" }),
      txt("4 รายการ", { size: 12, weight: 600, numeric: true, color: "text/secondary" }),
    ]),

    hbox("BodySplit", { gap: 36, crossAlign: "min", sizingH: "fill", sizingV: "fill" }, [
      // Left: Summary + 4-week Chart + Hairline History Table with Note
      vbox("BodyLeft", { gap: 18, sizingH: "fill" }, [
        hbox("LatestSummary", { padding: 22, fill: "bg/surface", stroke: "border/subtle", radius: 18, mainAlign: "spaceBetween", sizingH: "fill" }, [
          vbox("LS1", { gap: 4, sizingH: "hug" }, [
            txt("น้ำหนักล่าสุด", { size: 12, color: "text/secondary" }),
            txt("71.4 kg", { size: 30, weight: 700, numeric: true, color: "text/primary" }),
            txt("-0.4 kg เทียบครั้งก่อน", { size: 12, weight: 600, numeric: true, color: "accent/teal" }),
          ]),
          vbox("LS2", { gap: 4, crossAlign: "max", sizingH: "hug" }, [
            txt("Lean Mass (อัตโนมัติ)", { size: 12, color: "text/secondary" }),
            txt("58.7 kg", { size: 30, weight: 700, numeric: true, color: "text/primary" }),
            txt("Fat 17.8% · กล้าม 33.2 kg", { size: 12, numeric: true, color: "text/muted" }),
          ]),
        ]),

        vbox("TrendChartCard", { gap: 12, padding: 22, fill: "bg/surface", stroke: "border/subtle", radius: 18 }, [
          hbox("TrendHead", { mainAlign: "spaceBetween", sizingH: "fill" }, [
            txt("แนวโน้มน้ำหนัก 4 สัปดาห์", { size: 14, weight: 700, color: "text/primary" }),
            txt("72.3 → 71.4 kg", { size: 13, weight: 700, numeric: true, color: "accent/teal" }),
          ]),
          vec("SparkLine", "M10 48 L180 38 L350 28 L520 14", { width: 530, height: 60, stroke: "accent/teal", strokeWeight: 2.5 }),
        ]),

        vbox("BodyTable", { gap: 0, sizingH: "fill" }, [
          txt("ประวัติการวัด", { size: 14, weight: 700, color: "text/primary" }),
          hbox("THead", { padding: [10, 0, 10, 0], mainAlign: "spaceBetween", sizingH: "fill" }, [
            txt("วันที่", { size: 11, weight: 600, color: "text/muted", width: 90 }),
            txt("น้ำหนัก", { size: 11, weight: 600, color: "text/muted", width: 90 }),
            txt("% ไขมัน", { size: 11, weight: 600, color: "text/muted", width: 80 }),
            txt("Lean Mass", { size: 11, weight: 600, color: "text/muted", width: 90 }),
            txt("หมายเหตุ", { size: 11, weight: 600, color: "text/muted", width: 160 }),
          ]),
          divider("THDiv"),
          ...hist.flatMap((h) => [
            hbox(`TR:${h.d}`, { padding: [12, 0, 12, 0], mainAlign: "spaceBetween", sizingH: "fill" }, [
              txt(h.d, { size: 12, numeric: true, color: "text/secondary", width: 90 }),
              txt(h.w, { size: 12, weight: 700, numeric: true, color: "text/primary", width: 90 }),
              txt(h.f, { size: 12, numeric: true, color: "text/secondary", width: 80 }),
              txt(h.l, { size: 12, weight: 600, numeric: true, color: "text/primary", width: 90 }),
              txt(h.note, { size: 12, color: "text/muted", width: 160 }),
            ]),
            divider(`TRDiv:${h.d}`),
          ]),
        ]),
      ]),

      // Right: Sticky Log Form (360px)
      vbox("BodyFormCard", { gap: 14, width: 360, padding: 22, fill: "bg/surface", stroke: "border/subtle", radius: 18, sizingH: "fixed" }, [
        hbox("BFHead", { mainAlign: "spaceBetween", sizingH: "fill" }, [
          txt("บันทึกค่าวัด", { size: 15, weight: 700, color: "text/primary" }),
          badge("19 ธ.ค. 2026", { bg: "bg/surface-elevated", fg: "text/secondary", numeric: true }),
        ]),
        hbox("BFGrid", { gap: 10, sizingH: "fill" }, [
          vbox("InW", { gap: 4, padding: 12, fill: "bg/surface-elevated", stroke: "border/accent", radius: 12, sizingH: "fill" }, [
            txt("น้ำหนัก (kg) *", { size: 10, weight: 600, color: "text/primary" }),
            txt("71.4", { size: 18, weight: 700, numeric: true, color: "text/primary" }),
          ]),
          vbox("InF", { gap: 4, padding: 12, fill: "bg/surface-elevated", stroke: "border/subtle", radius: 12, sizingH: "fill" }, [
            txt("% ไขมัน", { size: 10, color: "text/muted" }),
            txt("17.8", { size: 18, weight: 600, numeric: true, color: "text/primary" }),
          ]),
        ]),
        vbox("InM", { gap: 4, padding: 12, fill: "bg/surface-elevated", stroke: "border/subtle", radius: 12, sizingH: "fill" }, [
          txt("กล้ามเนื้อ (kg · ไม่บังคับ)", { size: 10, color: "text/muted" }),
          txt("33.2", { size: 16, weight: 600, numeric: true, color: "text/primary" }),
        ]),
        vbox("InNote", { gap: 4, padding: 12, fill: "bg/surface-elevated", stroke: "border/subtle", radius: 12, sizingH: "fill" }, [
          txt("หมายเหตุ (เช่น หลังวันบุฟเฟ่ต์)", { size: 12, color: "text/muted" }),
        ]),
        button("บันทึกสัดส่วนวันนี้", { variant: "primary", height: 44 }),
      ]),
    ]),
  ]);
}

function buildDesktop07Settings(x, y) {
  return desktopShellFrame("07 Settings (Desktop)", x, y, "settings", [
    hbox("SetHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
      txt("ตั้งค่า", { size: 22, weight: 700, color: "text/primary" }),
      badge("Admin · Unlimited", { bg: "accent/teal-soft", fg: "accent/teal", numeric: true }),
    ]),

    // Account Banner
    hbox("AcctBanner", { mainAlign: "spaceBetween", padding: [14, 20, 14, 20], fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fill" }, [
      hbox("AcctL", { gap: 14, sizingH: "hug" }, [
        hbox("Avatar", { width: 42, height: 42, fill: "bg/surface-elevated", stroke: "border/subtle", radius: 99, mainAlign: "center", sizingH: "fixed", sizingV: "fixed" }, [
          txt("M", { size: 16, weight: 700, color: "text/primary" }),
        ]),
        vbox("AcctInfo", { gap: 2, sizingH: "hug" }, [
          txt("admin@macrolens.app", { size: 14, weight: 600, color: "text/primary" }),
          txt("สิทธิ์ Admin · วิเคราะห์ AI ไม่จำกัด", { size: 11, color: "text/muted" }),
        ]),
      ]),
      hbox("SignOutBtn", { padding: [8, 16, 8, 16], fill: "bg/surface-elevated", stroke: "border/subtle", radius: 10, sizingH: "hug" }, [
        txt("ออกจากระบบ", { size: 12, weight: 600, color: "text/secondary" }),
      ]),
    ]),

    // Admin Dashboard Entry Card (visible to Admin only)
    hbox("AdminEntryCard", { mainAlign: "spaceBetween", crossAlign: "center", padding: [12, 20, 12, 20], fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fill" }, [
      hbox("AdminEntryL", { gap: 12, crossAlign: "center", sizingH: "hug" }, [
        hbox("ShieldBox", { width: 34, height: 34, fill: "accent/teal-soft", radius: 10, mainAlign: "center", crossAlign: "center", sizingH: "fixed", sizingV: "fixed" }, [
          vec("ShieldIco", ICONS.shield, { width: 16, height: 16, stroke: "accent/teal", strokeWeight: 1.9 }),
        ]),
        vbox("AdminEntryTxt", { gap: 2, sizingH: "hug" }, [
          txt("Admin Dashboard", { size: 13, weight: 700, color: "text/primary" }),
          txt("ดูภาพรวมระบบ โควตา AI จัดการผู้ใช้ และ Audit Log", { size: 11, color: "text/muted" }),
        ]),
      ]),
      txt("เปิดดู →", { size: 12, weight: 600, color: "text/secondary" }),
    ]),

    // 2-Column Settings Workspace
    hbox("SetTwoCol", { gap: 32, crossAlign: "min", sizingH: "fill" }, [
      // Left Column: Targets + Buffet + Theme
      vbox("SetLeft", { gap: 18, sizingH: "fill" }, [
        vbox("TargetCard", { gap: 12, padding: 20, fill: "bg/surface", stroke: "border/subtle", radius: 16 }, [
          hbox("TH", { mainAlign: "spaceBetween", sizingH: "fill" }, [
            txt("เป้าหมายรายวัน (4 Macro)", { size: 14, weight: 700, color: "text/primary" }),
            txt("คำนวณเป้าเริ่มต้น", { size: 11, weight: 600, color: "text/secondary" }),
          ]),
          hbox("TGrid", { gap: 12, sizingH: "fill" }, [
            vbox("TG1", { gap: 2, sizingH: "fill" }, [txt("Kcal", { size: 10, color: "text/muted" }), txt("2,200", { size: 18, weight: 700, numeric: true, color: "text/primary" })]),
            vbox("TG2", { gap: 2, sizingH: "fill" }, [txt("โปรตีน(g)", { size: 10, color: "text/muted" }), txt("140", { size: 18, weight: 700, numeric: true, color: "accent/teal" })]),
            vbox("TG3", { gap: 2, sizingH: "fill" }, [txt("คาร์บ(g)", { size: 10, color: "text/muted" }), txt("220", { size: 18, weight: 700, numeric: true, color: "accent/amber" })]),
            vbox("TG4", { gap: 2, sizingH: "fill" }, [txt("ไขมัน(g)", { size: 10, color: "text/muted" }), txt("70", { size: 18, weight: 700, numeric: true, color: "accent/rose" })]),
          ]),
        ]),

        vbox("BuffetCard", { gap: 12, padding: 20, fill: "bg/surface", stroke: "border/subtle", radius: 16 }, [
          txt("ค่ากลางมื้อ Buffet (4 Macro)", { size: 14, weight: 700, color: "text/primary" }),
          hbox("BGrid", { gap: 12, sizingH: "fill" }, [
            vbox("BG1", { gap: 2, sizingH: "fill" }, [txt("Kcal", { size: 10, color: "text/muted" }), txt("2,000", { size: 18, weight: 700, numeric: true, color: "accent/amber" })]),
            vbox("BG2", { gap: 2, sizingH: "fill" }, [txt("โปรตีน(g)", { size: 10, color: "text/muted" }), txt("90", { size: 18, weight: 700, numeric: true, color: "text/primary" })]),
            vbox("BG3", { gap: 2, sizingH: "fill" }, [txt("คาร์บ(g)", { size: 10, color: "text/muted" }), txt("220", { size: 18, weight: 700, numeric: true, color: "text/primary" })]),
            vbox("BG4", { gap: 2, sizingH: "fill" }, [txt("ไขมัน(g)", { size: 10, color: "text/muted" }), txt("85", { size: 18, weight: 700, numeric: true, color: "text/primary" })]),
          ]),
        ]),

        button("บันทึกการตั้งค่าเป้าหมาย", { variant: "primary", height: 42 }),

        vbox("ThemeBox", { gap: 8, sizingH: "fill" }, [
          txt("ธีมหน้าจอ (Light / Dark Mode)", { size: 13, weight: 700, color: "text/primary" }),
          hbox("ThemeBar", { gap: 4, padding: 4, fill: "bg/surface", stroke: "border/subtle", radius: 12, sizingH: "fill" }, [
            hbox("T1", { padding: [8, 0, 8, 0], mainAlign: "center", sizingH: "fill" }, [txt("ตามระบบ", { size: 12, color: "text/secondary" })]),
            hbox("T2", { padding: [8, 0, 8, 0], mainAlign: "center", sizingH: "fill" }, [txt("สว่าง", { size: 12, color: "text/secondary" })]),
            hbox("T3", { padding: [8, 0, 8, 0], fill: "accent/primary", radius: 8, mainAlign: "center", sizingH: "fill" }, [txt("มืด", { size: 12, weight: 700, color: "text/on-accent" })]),
          ]),
        ]),
      ]),

      // Right Column: Multi-AI BYOK + Export
      vbox("SetRight", { gap: 18, sizingH: "fill" }, [
        vbox("AICard", { gap: 14, padding: 20, fill: "bg/surface", stroke: "border/subtle", radius: 16 }, [
          hbox("AIH", { mainAlign: "spaceBetween", sizingH: "fill" }, [
            txt("ตั้งค่า AI (Provider & Model)", { size: 14, weight: 700, color: "text/primary" }),
            badge("Hybrid", { bg: "accent/teal-soft", fg: "accent/teal" }),
          ]),
          hbox("ProvTabs", { gap: 4, padding: 4, fill: "bg/surface-elevated", radius: 11, sizingH: "fill" }, [
            hbox("P1", { padding: [8, 0, 8, 0], fill: "accent/primary", radius: 8, mainAlign: "center", sizingH: "fill" }, [txt("Gemini", { size: 12, weight: 700, color: "text/on-accent" })]),
            hbox("P2", { padding: [8, 0, 8, 0], mainAlign: "center", sizingH: "fill" }, [txt("OpenAI", { size: 12, color: "text/secondary" })]),
            hbox("P3", { padding: [8, 0, 8, 0], mainAlign: "center", sizingH: "fill" }, [txt("Claude", { size: 12, color: "text/secondary" })]),
          ]),
          hbox("ModelSel", { padding: [10, 12, 10, 12], fill: "bg/surface-elevated", stroke: "border/subtle", radius: 10, mainAlign: "spaceBetween", sizingH: "fill" }, [
            txt("gemini-3.5-flash-lite (Default)", { size: 12, weight: 600, numeric: true, color: "text/primary" }),
            txt("▾", { size: 12, color: "text/muted" }),
          ]),
          hbox("ByokInp", { padding: [10, 12, 10, 12], fill: "bg/surface-elevated", stroke: "border/subtle", radius: 10, sizingH: "fill" }, [
            txt("วาง API Key ส่วนตัว (เข้ารหัส AES-256-GCM)", { size: 12, color: "text/muted" }),
          ]),
          hbox("AIBtns", { gap: 10, sizingH: "fill" }, [
            button("ทดสอบการเชื่อมต่อ", { variant: "secondary", height: 40 }),
            button("บันทึกการตั้งค่า AI", { variant: "primary", height: 40 }),
          ]),
        ]),

        vbox("ExportCard", { gap: 12, padding: 20, fill: "bg/surface", stroke: "border/subtle", radius: 16 }, [
          txt("สำรองและส่งออกข้อมูล (Export)", { size: 14, weight: 700, color: "text/primary" }),
          hbox("ExpCsvRow", { gap: 10, sizingH: "fill" }, [
            button("CSV อาหาร (Excel)", { variant: "secondary", height: 38 }),
            button("CSV สัดส่วน (Excel)", { variant: "secondary", height: 38 }),
          ]),
          button("ดาวน์โหลด JSON สำรองข้อมูลทั้งหมด", { variant: "primary", height: 42 }),
        ]),
      ]),
    ]),
  ], { gap: 18, showAdmin: true });
}

function adminHeaderAndTabs(activeTab = "overview") {
  const tabs = [
    { key: "overview", label: "ภาพรวม & AI" },
    { key: "users", label: "ผู้ใช้" },
    { key: "system", label: "ระบบ & Audit Log" },
  ];

  return vbox("AdminTop", { gap: 16, sizingH: "fill" }, [
    hbox("AdminHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
      hbox("AdminHeadL", { gap: 12, crossAlign: "center", sizingH: "hug" }, [
        hbox("AdminShieldMark", {
          width: 38,
          height: 38,
          fill: "bg/surface",
          stroke: "border/subtle",
          radius: 12,
          mainAlign: "center",
          crossAlign: "center",
          sizingH: "fixed",
          sizingV: "fixed",
        }, [
          vec("ShieldLogo", ICONS.shield, { width: 18, height: 18, stroke: "accent/teal", strokeWeight: 2 }),
        ]),
        vbox("AdminTitleBox", { gap: 1, sizingH: "hug" }, [
          txt("Admin Dashboard", { size: 22, weight: 700, color: "text/primary" }),
          txt("วันที่ระบบ (BKK): 2026-12-24", { size: 11, color: "text/muted", numeric: true }),
        ]),
      ]),
      hbox("RefreshBtn", {
        height: 36,
        padding: [0, 14, 0, 14],
        fill: "bg/surface",
        stroke: "border/subtle",
        radius: 10,
        crossAlign: "center",
        sizingH: "hug",
        sizingV: "fixed",
      }, [
        txt("รีเฟรช", { size: 12, weight: 600, color: "text/secondary" }),
      ]),
    ]),

    hbox("AdminTabBar", {
      width: 500,
      gap: 4,
      padding: 4,
      fill: "bg/surface",
      stroke: "border/subtle",
      radius: 12,
      sizingH: "fixed",
      sizingV: "hug",
    }, tabs.map((t) => {
      const isActive = t.key === activeTab;
      return hbox(`AdminTab:${t.key}`, {
        height: 34,
        fill: isActive ? "accent/primary" : "none",
        radius: 8,
        mainAlign: "center",
        crossAlign: "center",
        sizingH: "fill",
        sizingV: "fixed",
      }, [
        txt(t.label, {
          size: 12,
          weight: 600,
          color: isActive ? "text/on-accent" : "text/secondary",
        }),
      ]);
    })),
  ]);
}

function buildDesktop08AdminOverview(x, y, name = "08 Admin — Overview & AI (Desktop)") {
  const trendBars = [
    { d: "11/12", v: 18 }, { d: "12/12", v: 26 }, { d: "13/12", v: 12 }, { d: "14/12", v: 34 },
    { d: "15/12", v: 22 }, { d: "16/12", v: 40 }, { d: "17/12", v: 28 }, { d: "18/12", v: 31 },
    { d: "19/12", v: 16 }, { d: "20/12", v: 36 }, { d: "21/12", v: 29 }, { d: "22/12", v: 38 },
    { d: "23/12", v: 24 }, { d: "24/12", v: 42 },
  ];
  const maxVal = 42;

  const sources = [
    { label: "Photo AI", count: "1,420 (41.5%)", pct: 41.5, color: "accent/teal" },
    { label: "บาร์โค้ด", count: "680 (19.9%)", pct: 19.9, color: "accent/amber" },
    { label: "ฉลาก AI", count: "210 (6.1%)", pct: 6.1, color: "accent/rose" },
    { label: "Text AI", count: "540 (15.8%)", pct: 15.8, color: "text/primary" },
    { label: "Manual", count: "390 (11.4%)", pct: 11.4, color: "text/secondary" },
    { label: "Quick Add", count: "180 (5.3%)", pct: 5.3, color: "text/muted" },
  ];

  return desktopShellFrame(name, x, y, "admin", [
    adminHeaderAndTabs("overview"),

    // 4 KPI Cards
    hbox("AdminKpis", { gap: 16, sizingH: "fill" }, [
      vbox("KpiUsers", { gap: 6, padding: 18, fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fill" }, [
        txt("ผู้ใช้ทั้งหมด", { size: 11, weight: 500, color: "text/muted" }),
        txt("128", { size: 28, weight: 700, numeric: true, color: "text/primary" }),
      ]),
      vbox("KpiActive", { gap: 6, padding: 18, fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fill" }, [
        txt("Active 7 วัน", { size: 11, weight: 500, color: "text/muted" }),
        txt("46", { size: 28, weight: 700, numeric: true, color: "text/primary" }),
      ]),
      vbox("KpiAiToday", { gap: 8, padding: 18, fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fill" }, [
        txt("Server AI วันนี้", { size: 11, weight: 500, color: "text/muted" }),
        hbox("KpiAiNum", { gap: 4, crossAlign: "max", sizingH: "hug" }, [
          txt("42", { size: 28, weight: 700, numeric: true, color: "text/primary" }),
          txt("/ 100", { size: 13, weight: 500, numeric: true, color: "text/muted" }),
        ]),
        hbox("CapTrack", { height: 6, fill: "bg/surface-elevated", radius: 99, sizingH: "fill", sizingV: "fixed", clip: true }, [
          rect("CapFill", { width: 100, height: 6, fill: "accent/teal", radius: 99 }),
        ]),
      ]),
      vbox("KpiLogs", { gap: 6, padding: 18, fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fill" }, [
        txt("มื้ออาหารทั้งหมด", { size: 11, weight: 500, color: "text/muted" }),
        txt("3,420", { size: 28, weight: 700, numeric: true, color: "text/primary" }),
      ]),
    ]),

    // 2-Column Body: 14-day AI Chart | Sources + Storage
    hbox("AdminOvGrid", { gap: 24, crossAlign: "min", sizingH: "fill" }, [
      vbox("TrendCard", { width: 640, gap: 18, padding: 22, fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fixed" }, [
        hbox("TrendHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
          vbox("TrendT", { gap: 2, sizingH: "hug" }, [
            txt("ยอดใช้ Server AI ย้อนหลัง 14 วัน", { size: 15, weight: 700, color: "text/primary" }),
            txt("Global Daily Cap: 100 ครั้ง/วัน", { size: 11, color: "text/muted", numeric: true }),
          ]),
          badge("วันนี้ 42%", { bg: "bg/surface-elevated", fg: "text/secondary", numeric: true }),
        ]),
        hbox("TrendBars", { height: 220, gap: 8, crossAlign: "max", sizingH: "fill", sizingV: "fixed" }, trendBars.map((pt, idx) => {
          const isToday = idx === trendBars.length - 1;
          const barH = Math.max(12, Math.round((pt.v / maxVal) * 165));
          return vbox(`BarCol:${pt.d}`, { gap: 6, mainAlign: "max", crossAlign: "center", sizingH: "fill", sizingV: "fill" }, [
            txt(String(pt.v), { size: 9, color: "text/muted", numeric: true }),
            rect(`Bar:${pt.d}`, { width: 26, height: barH, fill: isToday ? "accent/teal" : "accent/primary", radius: 5, opacity: isToday ? 1 : 0.72 }),
            txt(pt.d, { size: 9, weight: isToday ? 700 : 400, color: isToday ? "text/primary" : "text/muted", numeric: true }),
          ]);
        })),
      ]),

      vbox("AdminOvRight", { gap: 16, sizingH: "fill" }, [
        vbox("SourceCard", { gap: 12, padding: 20, fill: "bg/surface", stroke: "border/subtle", radius: 16 }, [
          txt("สัดส่วนช่องทางบันทึกอาหาร", { size: 14, weight: 700, color: "text/primary" }),
          ...sources.map((s) => vbox(`Src:${s.label}`, { gap: 5, sizingH: "fill" }, [
            hbox(`SrcRow:${s.label}`, { mainAlign: "spaceBetween", sizingH: "fill" }, [
              txt(s.label, { size: 12, weight: 500, color: "text/secondary" }),
              txt(s.count, { size: 12, weight: 600, numeric: true, color: "text/primary" }),
            ]),
            hbox(`SrcTrack:${s.label}`, { height: 6, fill: "bg/surface-elevated", radius: 99, sizingH: "fill", sizingV: "fixed", clip: true }, [
              rect(`SrcFill:${s.label}`, { width: Math.max(18, Math.round(s.pct * 3.8)), height: 6, fill: s.color, radius: 99 }),
            ]),
          ])),
        ]),

        hbox("StorageCard", { mainAlign: "spaceBetween", crossAlign: "center", padding: 18, fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fill" }, [
          vbox("StorL", { gap: 2, sizingH: "hug" }, [
            txt("Storage: food-images", { size: 13, weight: 700, color: "text/primary" }),
            txt("1,180 ไฟล์", { size: 11, color: "text/muted", numeric: true }),
          ]),
          txt("118.40 MB", { size: 18, weight: 700, numeric: true, color: "text/primary" }),
        ]),
      ]),
    ]),
  ], { gap: 20, showAdmin: true });
}

function buildDesktop09AdminUsers(x, y, name = "09 Admin — Users & Audit (Desktop)") {
  const users = [
    { email: "admin@macrolens.app", sub: "Primary Admin · สมัคร 1 พ.ย.", role: "ADMIN", roleBg: "accent/teal-soft", roleFg: "accent/teal", quota: "ไม่จำกัด", byok: "OPENAI", logs: "214 มื้อ · 96 รูป (9.8 MB)", locked: true },
    { email: "co-admin@macrolens.app", sub: "สมัคร 10 พ.ย.", role: "ADMIN", roleBg: "accent/teal-soft", roleFg: "accent/teal", quota: "ไม่จำกัด", byok: "GEMINI", logs: "88 มื้อ · 41 รูป (4.1 MB)", locked: false },
    { email: "supakorn@example.com", sub: "สมัคร 15 พ.ย.", role: "USER", roleBg: "bg/surface-elevated", roleFg: "text/secondary", quota: "2/3", byok: "OPENAI", logs: "142 มื้อ · 64 รูป (6.4 MB)", locked: false },
    { email: "alice.k@example.com", sub: "สมัคร 20 พ.ย.", role: "USER", roleBg: "bg/surface-elevated", roleFg: "text/secondary", quota: "3/3", byok: "—", logs: "39 มื้อ · 12 รูป (1.2 MB)", locked: false },
  ];

  const audits = [
    { action: "รีเซ็ตโควตา", actor: "โดย admin@macrolens.app → alice.k@example.com", time: "24 ธ.ค. · 14:22" },
    { action: "เปลี่ยน Role", actor: "โดย admin@macrolens.app → co-admin@macrolens.app (user → admin)", time: "24 ธ.ค. · 11:05" },
    { action: "ล้าง Token หมดอายุ", actor: "โดย admin@macrolens.app · ลบ 14 รายการ", time: "23 ธ.ค. · 23:40" },
  ];

  return desktopShellFrame(name, x, y, "admin", [
    adminHeaderAndTabs("users"),

    // Search + Filter Chips
    hbox("UsersToolbar", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
      hbox("UsersSearch", { gap: 8, sizingH: "hug", crossAlign: "center" }, [
        hbox("SearchInput", { width: 320, height: 38, padding: [0, 12, 0, 12], fill: "bg/surface", stroke: "border/subtle", radius: 10, gap: 8, crossAlign: "center", sizingH: "fixed", sizingV: "fixed" }, [
          vec("SrchIco", ICONS.search, { width: 14, height: 14, stroke: "text/muted", strokeWeight: 1.8 }),
          txt("ค้นหาอีเมลผู้ใช้...", { size: 12, color: "text/muted" }),
        ]),
        hbox("SrchBtn", { height: 38, padding: [0, 14, 0, 14], fill: "bg/surface-elevated", radius: 10, crossAlign: "center", sizingH: "hug", sizingV: "fixed" }, [
          txt("ค้นหา", { size: 12, weight: 600, color: "text/primary" }),
        ]),
      ]),
      hbox("RoleChips", { gap: 6, sizingH: "hug" }, [
        badge("ทั้งหมด", { bg: "accent/primary", fg: "text/on-accent", size: 11 }),
        badge("Admin", { bg: "bg/surface", fg: "text/secondary", stroke: "border/subtle", size: 11 }),
        badge("User", { bg: "bg/surface", fg: "text/secondary", stroke: "border/subtle", size: 11 }),
      ]),
    ]),

    // Users Table
    vbox("UsersTable", { gap: 0, fill: "bg/surface", stroke: "border/subtle", radius: 16, clip: true }, [
      hbox("TblHead", { padding: [10, 18, 10, 18], fill: "bg/surface-elevated", sizingH: "fill" }, [
        txt("ผู้ใช้", { size: 11, weight: 600, color: "text/muted", width: 280 }),
        txt("Role", { size: 11, weight: 600, color: "text/muted", width: 90 }),
        txt("โควตาวันนี้", { size: 11, weight: 600, color: "text/muted", width: 100 }),
        txt("BYOK", { size: 11, weight: 600, color: "text/muted", width: 95 }),
        txt("มื้อ / รูป", { size: 11, weight: 600, color: "text/muted", width: 195 }),
        txt("จัดการ", { size: 11, weight: 600, color: "text/muted", align: "right", sizingH: "fill" }),
      ]),
      ...users.map((u, idx) => hbox(`URow:${idx}`, {
        padding: [13, 18, 13, 18],
        stroke: idx < users.length - 1 ? "border/subtle" : undefined,
        crossAlign: "center",
        sizingH: "fill",
      }, [
        vbox(`UInfo:${idx}`, { gap: 2, width: 280, sizingH: "fixed" }, [
          txt(u.email, { size: 12, weight: 600, color: "text/primary" }),
          txt(u.sub, { size: 10, color: "text/muted" }),
        ]),
        hbox(`URole:${idx}`, { width: 90, sizingH: "fixed" }, [
          badge(u.role, { bg: u.roleBg, fg: u.roleFg, size: 10 }),
        ]),
        txt(u.quota, { size: 12, weight: 600, numeric: true, color: "text/primary", width: 100 }),
        hbox(`UByok:${idx}`, { width: 95, sizingH: "fixed" }, [
          u.byok === "—"
            ? txt("—", { size: 12, color: "text/muted" })
            : badge(u.byok, { bg: "bg/surface-elevated", fg: "text/secondary", size: 10 }),
        ]),
        txt(u.logs, { size: 11, numeric: true, color: "text/secondary", width: 195 }),
        hbox(`UAct:${idx}`, { gap: 6, mainAlign: "max", sizingH: "fill" }, [
          badge("ดู", { bg: "bg/canvas", fg: "text/secondary", stroke: "border/subtle", size: 10 }),
          badge("รีเซ็ต", { bg: "bg/canvas", fg: u.role === "ADMIN" ? "text/muted" : "text/secondary", stroke: "border/subtle", size: 10 }),
          badge(u.role === "ADMIN" ? "ลดเป็น User" : "ตั้ง Admin", { bg: "bg/canvas", fg: u.locked ? "text/muted" : "text/secondary", stroke: "border/subtle", size: 10 }),
        ]),
      ])),
    ]),

    // Bottom Split: Maintenance + Audit Log Preview
    hbox("AdminSysPreview", { gap: 18, crossAlign: "min", sizingH: "fill" }, [
      vbox("MaintCard", { width: 340, gap: 12, padding: 18, fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fixed" }, [
        hbox("MaintHead", { mainAlign: "spaceBetween", crossAlign: "center", sizingH: "fill" }, [
          txt("บำรุงรักษา Token", { size: 13, weight: 700, color: "text/primary" }),
          badge("14 หมดอายุ", { bg: "bg/surface-elevated", fg: "text/primary", numeric: true, size: 10 }),
        ]),
        txt("ลบ nonce ที่หมดอายุใน consumed_fix_tokens", { size: 11, color: "text/muted" }),
        button("ล้าง Token หมดอายุ", { variant: "primary", height: 36 }),
      ]),

      vbox("AuditCard", { gap: 0, fill: "bg/surface", stroke: "border/subtle", radius: 16, sizingH: "fill", clip: true }, [
        hbox("AuditHead", { padding: [11, 18, 11, 18], fill: "bg/surface-elevated", sizingH: "fill" }, [
          txt("Audit Log ล่าสุด (admin_audit_logs)", { size: 12, weight: 700, color: "text/primary" }),
        ]),
        ...audits.map((a, idx) => hbox(`AudRow:${idx}`, {
          padding: [10, 18, 10, 18],
          mainAlign: "spaceBetween",
          crossAlign: "center",
          sizingH: "fill",
        }, [
          hbox(`AudL:${idx}`, { gap: 8, crossAlign: "center", sizingH: "hug" }, [
            badge(a.action, { bg: "bg/surface-elevated", fg: "text/primary", size: 10 }),
            txt(a.actor, { size: 11, color: "text/secondary" }),
          ]),
          txt(a.time, { size: 10, numeric: true, color: "text/muted" }),
        ])),
      ]),
    ]),
  ], { gap: 18, showAdmin: true });
}

// ---------------------------------------------------------------------------
// 6. Execute Pass 1 (Build All Pages & Nodes) & Pass 2 (Components & Light Mode)
// ---------------------------------------------------------------------------
function runFigcraft(args) {
  return execFileSync(FIGCRAFT_CLI, args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
}

function main() {
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  fs.mkdirSync(path.join(PREVIEW_DIR, "dark"), { recursive: true });
  fs.mkdirSync(path.join(PREVIEW_DIR, "light"), { recursive: true });
  fs.mkdirSync(path.join(PREVIEW_DIR, "desktop", "dark"), { recursive: true });
  fs.mkdirSync(path.join(PREVIEW_DIR, "desktop", "light"), { recursive: true });

  const pass1 = [];

  // Variables
  pass1.push({ command: "variable.createCollection", params: { name: "Theme", modes: ["Dark", "Light"] } });
  for (const t of THEME_TOKENS) {
    pass1.push({
      command: "variable.create",
      params: {
        collection: "Theme",
        name: t.name,
        type: "color",
        values: { Dark: t.dark, Light: t.light },
        description: t.desc,
      },
    });
  }

  // Page 1: Design System
  pass1.push({ command: "page.rename", params: { name: "01 — Design System" } });
  pass1.push({ command: "page.setBackground", params: { color: "#050506" } });
  const dsStartIdx = pass1.length;
  pass1.push(...buildDesignSystemCommands());
  const dsEndIdx = pass1.length;

  // Page 2: App Screens (Dark Mode)
  pass1.push({ command: "page.add", params: { name: "02 — App Screens (Dark Mode)" } });
  pass1.push({ command: "page.setBackground", params: { color: "#050506" } });
  pass1.push({ command: "page.setOpening", params: {} });

  const colGap = 64;
  const rowGap = 96;
  const colX = (c) => c * (390 + colGap);
  const rowY = (r) => r * (844 + rowGap);

  pass1.push({ command: "node.create", params: buildScreen01Login(colX(0), rowY(0)) });
  pass1.push({ command: "node.create", params: buildScreen02DailyLog(colX(1), rowY(0)) });
  pass1.push({ command: "node.create", params: buildScreen03AddFood(colX(2), rowY(0)) });
  pass1.push({ command: "node.create", params: buildScreen04AIPreview(colX(3), rowY(0)) });
  pass1.push({ command: "node.create", params: buildScreen05BodyMetrics(colX(0), rowY(1)) });
  pass1.push({ command: "node.create", params: buildScreen06HistoryCalendar(colX(1), rowY(1)) });
  pass1.push({ command: "node.create", params: buildScreen07Settings(colX(2), rowY(1)) });
  pass1.push({ command: "node.create", params: buildScreen08EdgeCases(colX(3), rowY(1)) });
  pass1.push({ command: "node.create", params: buildScreen09HistoryList(colX(4), rowY(0)) });
  pass1.push({ command: "node.create", params: buildScreen10IngredientEditor(colX(4), rowY(1)) });
  pass1.push({ command: "node.create", params: buildScreen11LoadingSkeletons(colX(0), rowY(2)) });
  pass1.push({ command: "node.create", params: buildScreen12ShareCard(colX(1), rowY(2)) });
  pass1.push({ command: "node.create", params: buildScreen13DateAndPreview(colX(2), rowY(2)) });

  // Page 3: Light Mode Showcase
  pass1.push({ command: "page.add", params: { name: "03 — Light Mode Showcase" } });
  pass1.push({ command: "page.setBackground", params: { color: "#E5E5E8" } });
  const lightStartIdx = pass1.length;
  pass1.push({ command: "node.create", params: buildScreen02DailyLog(colX(0), 0, "02 Daily Food Log (Light)") });
  pass1.push({ command: "node.create", params: buildScreen06HistoryCalendar(colX(1), 0, "06 History — Calendar (Light)") });
  pass1.push({ command: "node.create", params: buildScreen09HistoryList(colX(2), 0, "09 History — List (Light)") });
  const lightEndIdx = pass1.length;

    // Page 4: Desktop Screens (Dark Mode, 1440x900)
  pass1.push({ command: "page.add", params: { name: "04 — Desktop Screens (Dark Mode)" } });
  pass1.push({ command: "page.setBackground", params: { color: "#050506" } });
  const dColGap = 96;
  const dRowGap = 112;
  const dColX = (c) => c * (1440 + dColGap);
  const dRowY = (r) => r * (900 + dRowGap);

  pass1.push({ command: "node.create", params: buildDesktop01Login(dColX(0), dRowY(0)) });
  pass1.push({ command: "node.create", params: buildDesktop02DailyLog(dColX(1), dRowY(0)) });
  pass1.push({ command: "node.create", params: buildDesktop03AddAIPreviewDialog(dColX(2), dRowY(0)) });
  pass1.push({ command: "node.create", params: buildDesktop04HistoryCalendar(dColX(0), dRowY(1)) });
  pass1.push({ command: "node.create", params: buildDesktop05HistoryList(dColX(1), dRowY(1)) });
  pass1.push({ command: "node.create", params: buildDesktop06BodyMetrics(dColX(2), dRowY(1)) });
  pass1.push({ command: "node.create", params: buildDesktop07Settings(dColX(0), dRowY(2)) });
  pass1.push({ command: "node.create", params: buildDesktop08AdminOverview(dColX(1), dRowY(2)) });
  pass1.push({ command: "node.create", params: buildDesktop09AdminUsers(dColX(2), dRowY(2)) });

  // Page 5: Desktop Light Showcase (1440x900)
  pass1.push({ command: "page.add", params: { name: "05 — Desktop Light Showcase" } });
  pass1.push({ command: "page.setBackground", params: { color: "#E5E5E8" } });
  const dLightStartIdx = pass1.length;
  pass1.push({ command: "node.create", params: buildDesktop02DailyLog(dColX(0), 0, "02 Daily Food Log (Desktop Light)") });
  pass1.push({ command: "node.create", params: buildDesktop04HistoryCalendar(dColX(1), 0, "04 History — Calendar Split (Desktop Light)") });
  pass1.push({ command: "node.create", params: buildDesktop08AdminOverview(dColX(2), 0, "08 Admin — Overview & AI (Desktop Light)") });
  const dLightEndIdx = pass1.length;

  fs.writeFileSync(TMP_PASS1, JSON.stringify(pass1, null, 2), "utf8");
  const out1 = runFigcraft(["run", "--no-system-fonts", "--out", OUT_FIGCRAFT, TMP_PASS1]);

  // Parse created IDs from JSON lines
  const stepResults = new Map();
  for (const line of out1.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) continue;
    const obj = JSON.parse(trimmed);
    if (!obj.ok) throw new Error(`Pass 1 failed at step ${obj.step}: ${line}`);
    stepResults.set(obj.step, obj.result);
  }

  // Pass 2: Convert Design System Component frames -> Components, and set Light mode on Page 3 & Page 5 frames
  const pass2 = [];
  // Component frames are the last 5 node.create calls in DS section
  for (let s = dsStartIdx + 2; s < dsEndIdx; s++) {
    const res = stepResults.get(s);
    if (res?.id) {
      pass2.push({ command: "component.create", params: { ids: [res.id] } });
    }
  }
  const lightIds = [];
  for (let s = lightStartIdx; s < lightEndIdx; s++) {
    const res = stepResults.get(s);
    if (res?.id) lightIds.push(res.id);
  }
  for (let s = dLightStartIdx; s < dLightEndIdx; s++) {
    const res = stepResults.get(s);
    if (res?.id) lightIds.push(res.id);
  }
  if (lightIds.length > 0) {
    pass2.push({ command: "variable.setMode", params: { ids: lightIds, collection: "Theme", mode: "Light" } });
  }

  fs.writeFileSync(TMP_PASS2, JSON.stringify(pass2, null, 2), "utf8");
  runFigcraft(["run", "--no-system-fonts", "--in", OUT_FIGCRAFT, "--out", OUT_FIGCRAFT, "--in-place", TMP_PASS2]);

  // Cleanup temp JSON files
  fs.unlinkSync(TMP_PASS1);
  fs.unlinkSync(TMP_PASS2);

  // Render Page Overviews & Export Screen PNGs
  runFigcraft(["render", "--no-system-fonts", "--page", "01 — Design System", "--scale", "1", "-o", path.join(PREVIEW_DIR, "overview-01-design-system.png"), OUT_FIGCRAFT]);
  runFigcraft(["render", "--no-system-fonts", "--page", "02 — App Screens (Dark Mode)", "--scale", "1", "-o", path.join(PREVIEW_DIR, "overview-02-dark-screens.png"), OUT_FIGCRAFT]);
  runFigcraft(["render", "--no-system-fonts", "--page", "03 — Light Mode Showcase", "--scale", "1", "-o", path.join(PREVIEW_DIR, "overview-03-light-showcase.png"), OUT_FIGCRAFT]);
  runFigcraft(["render", "--no-system-fonts", "--page", "04 — Desktop Screens (Dark Mode)", "--scale", "0.5", "-o", path.join(PREVIEW_DIR, "overview-04-desktop-screens.png"), OUT_FIGCRAFT]);
  runFigcraft(["render", "--no-system-fonts", "--page", "05 — Desktop Light Showcase", "--scale", "0.6", "-o", path.join(PREVIEW_DIR, "overview-05-desktop-light.png"), OUT_FIGCRAFT]);
  runFigcraft(["export", "--no-system-fonts", "--page", "02 — App Screens (Dark Mode)", "--scale", "2", "-o", path.join(PREVIEW_DIR, "dark"), OUT_FIGCRAFT]);
  runFigcraft(["export", "--no-system-fonts", "--page", "03 — Light Mode Showcase", "--scale", "2", "-o", path.join(PREVIEW_DIR, "light"), OUT_FIGCRAFT]);
  runFigcraft(["export", "--no-system-fonts", "--page", "04 — Desktop Screens (Dark Mode)", "--scale", "1", "-o", path.join(PREVIEW_DIR, "desktop", "dark"), OUT_FIGCRAFT]);
  runFigcraft(["export", "--no-system-fonts", "--page", "05 — Desktop Light Showcase", "--scale", "1", "-o", path.join(PREVIEW_DIR, "desktop", "light"), OUT_FIGCRAFT]);

  const infoOut = runFigcraft(["info", OUT_FIGCRAFT]);
  console.log("=== FIGCRAFT INFO ===");
  console.log(infoOut);
}

main();
