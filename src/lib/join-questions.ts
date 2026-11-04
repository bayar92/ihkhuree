// The questions asked when someone joins. The keys are what the form posts.
// Staff labels (Mongolian) go into the application note; topic labels are the
// short, comma-free phrases stored on the member's profile (seeks / offers).

export const INDUSTRIES = [
  "agriculture",
  "manufacturing",
  "trade",
  "finance",
  "tech",
  "construction",
  "logistics",
  "tourism",
  "education",
  "health",
  "energy",
  "other",
  "undecided",
] as const;

export const EXPERIENCE = [
  "none",
  "lt1",
  "y1_2",
  "y3_5",
  "y6_10",
  "y11p",
] as const;

export const NEEDS = [
  "network",
  "partners",
  "advice",
  "training",
  "market",
  "events",
  "other",
] as const;
export const MAX_NEEDS = 3;

export const SUPPORT = [
  "share",
  "advice",
  "project",
  "offer",
  "other",
  "undecided",
] as const;

export const POSITIONS = [
  "founder",
  "manager",
  "specialist",
  "student",
  "other",
] as const;

export const MEMBER_KINDS = ["individual", "representative"] as const;

export type Industry = (typeof INDUSTRIES)[number];
export type Experience = (typeof EXPERIENCE)[number];
export type Need = (typeof NEEDS)[number];
export type Support = (typeof SUPPORT)[number];
export type Position = (typeof POSITIONS)[number];
export type MemberKind = (typeof MEMBER_KINDS)[number];

export const STAFF_LABELS = {
  industry: {
    agriculture: "Хөдөө аж ахуй, хүнс",
    manufacturing: "Үйлдвэрлэл",
    trade: "Худалдаа, экспорт-импорт",
    finance: "Санхүү, банк, даатгал",
    tech: "Технологи, мэдээлэл",
    construction: "Барилга, үл хөдлөх хөрөнгө",
    logistics: "Тээвэр, логистик",
    tourism: "Аялал жуулчлал",
    education: "Боловсрол, соёл",
    health: "Эрүүл мэнд",
    energy: "Эрчим хүч, уул уурхай",
    other: "Бусад",
    undecided: "Одоогоор салбараа сонгоогүй",
  },
  experience: {
    none: "Туршлагагүй / Шинээр эхэлж байгаа",
    lt1: "1 жил хүрэхгүй",
    y1_2: "1–2 жил",
    y3_5: "3–5 жил",
    y6_10: "6–10 жил",
    y11p: "11 жил ба түүнээс дээш",
  },
  needs: {
    network: "Салбарын хүмүүстэй танилцаж, холбоо тогтоох",
    partners: "Бизнесийн түнш олох",
    advice: "Мэргэжлийн зөвлөгөө авах",
    training: "Сургалтад хамрагдаж, мэдлэгээ нэмэгдүүлэх",
    market: "Олон улсын зах зээлд гарах боломж судлах",
    events: "Салбарын арга хэмжээнд оролцох",
    other: "Бусад",
  },
  support: {
    share: "Мэдлэг, туршлагаа хуваалцах",
    advice: "Мэргэжлийн зөвлөгөө өгөх",
    project: "Хамтарсан төсөл хэрэгжүүлэх",
    offer: "Бүтээгдэхүүн, үйлчилгээ санал болгох",
    other: "Бусад",
    undecided: "Одоогоор тодорхойгүй",
  },
  position: {
    founder: "Үүсгэн байгуулагч / Бизнес эрхлэгч",
    manager: "Удирдах ажилтан",
    specialist: "Мэргэжилтэн",
    student: "Оюутан",
    other: "Бусад",
  },
  kind: {
    individual: "Хувь хүн",
    representative: "Байгууллагын төлөөлөгч",
  },
} as const;

// Short phrases (no commas, <= 40 chars) for MemberProfile.seeks / offers, so
// they survive the comma-separated profile editor.
const NEED_TOPICS: Record<Exclude<Need, "other">, string> = {
  network: "Салбарын хүмүүстэй танилцах",
  partners: "Бизнесийн түнш олох",
  advice: "Мэргэжлийн зөвлөгөө авах",
  training: "Сургалтаар мэдлэг нэмэх",
  market: "Олон улсын зах зээлд гарах",
  events: "Салбарын арга хэмжээнд оролцох",
};
const SUPPORT_TOPICS: Record<
  Exclude<Support, "other" | "undecided">,
  string
> = {
  share: "Мэдлэг туршлага хуваалцах",
  advice: "Мэргэжлийн зөвлөгөө өгөх",
  project: "Хамтарсан төсөл хэрэгжүүлэх",
  offer: "Бүтээгдэхүүн үйлчилгээ санал болгох",
};

const topic = (s: string) =>
  s.replace(/[,\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);

export function needTopics(needs: Need[], other?: string) {
  const out: string[] = needs
    .filter((n): n is Exclude<Need, "other"> => n !== "other")
    .map((n) => NEED_TOPICS[n]);
  if (needs.includes("other") && other) out.push(topic(other));
  return out.filter(Boolean);
}

export function supportTopics(support: Support[], other?: string) {
  const out: string[] = support
    .filter(
      (s): s is Exclude<Support, "other" | "undecided"> =>
        s !== "other" && s !== "undecided",
    )
    .map((s) => SUPPORT_TOPICS[s]);
  if (support.includes("other") && other) out.push(topic(other));
  return out.filter(Boolean);
}

export type JoinAnswers = {
  kind: MemberKind;
  industry: Industry;
  industryOther?: string;
  experience: Experience;
  needs: Need[];
  needsOther?: string;
  support: Support[];
  supportOther?: string;
  goal?: string;
  city?: string;
  newsletter: boolean;
};

/** The answers as labelled lines, for the application note staff review. */
export function formatApplicationNote(a: JoinAnswers) {
  const list = <K extends string>(
    keys: K[],
    labels: Record<K, string>,
    other?: string,
  ) =>
    keys
      .map((k) =>
        k === "other" && other ? `${labels[k]} (${other})` : labels[k],
      )
      .join("; ");

  const industry =
    a.industry === "other" && a.industryOther
      ? `${STAFF_LABELS.industry.other} (${a.industryOther})`
      : STAFF_LABELS.industry[a.industry];

  const lines = [
    `Гишүүнчлэлийн хэлбэр: ${STAFF_LABELS.kind[a.kind]}`,
    `Салбар: ${industry}`,
    `Туршлага: ${STAFF_LABELS.experience[a.experience]}`,
    `Холбооноос хүсэж буй боломж: ${list(a.needs, STAFF_LABELS.needs, a.needsOther)}`,
    `Үзүүлж чадах дэмжлэг: ${list(a.support, STAFF_LABELS.support, a.supportOther)}`,
  ];
  if (a.goal) lines.push(`Зорилго: ${a.goal}`);
  if (a.city) lines.push(`Хот / аймаг: ${a.city}`);
  lines.push(`Мэдээ хүлээн авах: ${a.newsletter ? "Тийм" : "Үгүй"}`);
  return lines.join("\n");
}
