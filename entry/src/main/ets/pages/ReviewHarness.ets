import { fileIo } from "@kit.CoreFileKit";
import { util } from "@kit.ArkTS";

export interface ReviewSample {
  key: string;
  evidence: string;
  entities: string[];
  verdict: string;
}

export function validateAdvice(raw: string, sample: ReviewSample): string {
  let response = raw.trim();
  if (response.startsWith("```") && response.endsWith("```")) {
    response = response.slice(response.indexOf(String.fromCharCode(10)) + 1, -3).trim();
  }
  const prefix = "root = ReviewAdvice(";
  if (!response.startsWith(prefix) || !response.endsWith(")")) throw new Error("回复格式不完整");
  const fields = JSON.parse("[" + response.slice(prefix.length, -1) + "]") as string[];
  if (!Array.isArray(fields) || fields.length !== 3 || fields.some((field: string) =>
    typeof field !== "string" || field.trim().length < 2 || field.length > 130)) {
    throw new Error("需要三个简短的复核字段");
  }
  const entities = fields.join(" ").match(/#[0-9]+/g);
  if (entities?.some((entity: string) => !sample.entities.includes(entity))) {
    throw new Error("回复引用的 STEP 实体不在当前证据里");
  }
  if (sample.key === "r19" && (!fields[0].includes("0.25") || !/低于|低了|公差带外/.test(fields[0]))) {
    throw new Error("回复遗漏 R19 低于下限 0.25 mm");
  }
  if (sample.key === "pin" && (!/待复核|无法|不能|不唯一|歧义/.test(fields[1]) || /已判合格|确认合格|无需复核/.test(fields.join(" ")))) {
    throw new Error("回复需要保留导向销的关联歧义");
  }
  const evidence = fields[0].trim() + "（本机核验实体 " + sample.entities.join(" / ") + "）";
  return prefix + [evidence, fields[1].trim(), fields[2].trim()].map((field: string) => JSON.stringify(field)).join(", ") + ")";
}

export function saveReviewRecord(directory: string, sample: ReviewSample, answer: string, attempts: number): void {
  if (sample.key !== "r19" && sample.key !== "pin") throw new Error("写入范围无效");
  const target = directory + "/review-" + sample.key + ".json";
  const journal = target + ".tmp";
  const record = JSON.stringify({ sample: sample.key, verdict: sample.verdict, attempts, answer });
  const data = new util.TextEncoder().encodeInto(record);
  const file = fileIo.openSync(journal, fileIo.OpenMode.CREATE | fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.TRUNC);
  try {
    if (fileIo.writeSync(file.fd, data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer) !== data.byteLength) {
      throw new Error("复核记录未完整写入");
    }
  } finally { fileIo.closeSync(file); }
  fileIo.renameSync(journal, target);
}

interface ReviewReference { id: string; title: string; text: string; source: string; license: string }

export function reviewReferencePack(raw: string): ReviewReference[] {
  const items = JSON.parse(raw) as ReviewReference[];
  if (!Array.isArray(items) || items.length < 1 || items.length > 300) throw new Error("资料包需包含 1–300 条资料");
  const ids = new Set<string>();
  for (const item of items) {
    if (!item || typeof item.id !== "string" || !/^[a-zA-Z0-9._-]{1,64}$/.test(item.id) || ids.has(item.id) ||
        typeof item.title !== "string" || item.title.length < 1 || item.title.length > 120 ||
        typeof item.text !== "string" || item.text.length < 1 || item.text.length > 12000 ||
        typeof item.source !== "string" || item.source.length > 400 || !/^https:[/][/][a-zA-Z0-9.-]+([/][^?#]*)?$/.test(item.source) ||
        typeof item.license !== "string" || item.license.length < 1 || item.license.length > 200) {
      throw new Error("资料必须有唯一编号、标题、正文、HTTPS 来源和许可");
    }
    ids.add(item.id);
  }
  return items;
}

export function findReviewReferences(raw: string, sample: ReviewSample): string {
  const keys = sample.key === "pin" ? ["导向销", "同轴", "引线", "剖视", "外径"] : ["半径", "圆柱", "公差", "下限", "版本"];
  const items = reviewReferencePack(raw);
  const picks = items.filter((item: ReviewReference) => keys.some((key: string) => (item.title + item.text).includes(key))).slice(0, 2);
  if (!picks.length) return "";
  const nl = String.fromCharCode(10);
  return nl + "本地方法参考，仅用于复核建议" + nl + picks.map((item: ReviewReference) =>
    item.title + "｜" + item.text.slice(0, 180) + "｜来源 " + item.source).join(nl);
}

interface ScoredReviewReference { item: ReviewReference; score: number }

export function searchEngineeringReferences(raw: string, term: string): string {
  const needle = term.trim().toLowerCase();
  if (!needle || needle.length > 160) return "";
  const tokens = needle.match(/[a-z0-9]+|[一-龥]+/g) || [];
  const terms: string[] = [];
  for (const token of tokens) {
    if (token.length < 2) continue;
    if (/^[a-z0-9]+$/.test(token)) terms.push(token);
    else for (let offset = 0; offset + 1 < token.length; offset++) terms.push(token.slice(offset, offset + 2));
  }
  const unique = Array.from(new Set<string>(terms)).slice(0, 60);
  const results = reviewReferencePack(raw).map((item: ReviewReference): ScoredReviewReference => {
    const title = item.title.toLowerCase();
    const body = (title + " " + item.text).toLowerCase();
    const score = unique.filter((word: string) => body.includes(word)).length +
      2 * unique.filter((word: string) => title.includes(word)).length + (body.includes(needle) ? 4 : 0);
    return { item, score };
  });
  const nl = String.fromCharCode(10);
  return results.filter(row => row.score > 0).sort((a,b) => b.score - a.score).slice(0, 2).map(row =>
    row.item.title + "｜" + row.item.text.slice(0, 200) + "｜来源 " + row.item.source + "｜许可 " + row.item.license).join(nl);
}


