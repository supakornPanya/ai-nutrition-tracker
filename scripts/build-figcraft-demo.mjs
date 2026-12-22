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
// 6. Execute Pass 1 (Build All Pages & Nodes) & Pass 2 (Components & Light Mode)
// ---------------------------------------------------------------------------
function runFigcraft(args) {
  return execFileSync(FIGCRAFT_CLI, args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
}

function main() {
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  fs.mkdirSync(path.join(PREVIEW_DIR, "dark"), { recursive: true });
  fs.mkdirSync(path.join(PREVIEW_DIR, "light"), { recursive: true });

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

  // Pass 2: Convert Design System Component frames -> Components, and set Light mode on Page 3 frames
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
  if (lightIds.length > 0) {
    pass2.push({ command: "variable.setMode", params: { ids: lightIds, collection: "Theme", mode: "Light" } });
  }

  fs.writeFileSync(TMP_PASS2, JSON.stringify(pass2, null, 2), "utf8");
  runFigcraft(["run", "--no-system-fonts", "--in", OUT_FIGCRAFT, "--out", OUT_FIGCRAFT, "--in-place", TMP_PASS2]);

  // Cleanup temp JSON files
  fs.unlinkSync(TMP_PASS1);
  fs.unlinkSync(TMP_PASS2);

  // Render Page Overviews & Export 2x Screen PNGs
  runFigcraft(["render", "--no-system-fonts", "--page", "01 — Design System", "--scale", "1", "-o", path.join(PREVIEW_DIR, "overview-01-design-system.png"), OUT_FIGCRAFT]);
  runFigcraft(["render", "--no-system-fonts", "--page", "02 — App Screens (Dark Mode)", "--scale", "1", "-o", path.join(PREVIEW_DIR, "overview-02-dark-screens.png"), OUT_FIGCRAFT]);
  runFigcraft(["render", "--no-system-fonts", "--page", "03 — Light Mode Showcase", "--scale", "1", "-o", path.join(PREVIEW_DIR, "overview-03-light-showcase.png"), OUT_FIGCRAFT]);
  runFigcraft(["export", "--no-system-fonts", "--page", "02 — App Screens (Dark Mode)", "--scale", "2", "-o", path.join(PREVIEW_DIR, "dark"), OUT_FIGCRAFT]);
  runFigcraft(["export", "--no-system-fonts", "--page", "03 — Light Mode Showcase", "--scale", "2", "-o", path.join(PREVIEW_DIR, "light"), OUT_FIGCRAFT]);

  const infoOut = runFigcraft(["info", OUT_FIGCRAFT]);
  console.log("=== FIGCRAFT INFO ===");
  console.log(infoOut);
}

main();
