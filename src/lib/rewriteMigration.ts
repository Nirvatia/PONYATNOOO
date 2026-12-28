import type { RewriteRecord } from "./progress";

// Part IDs include position and text. Map the 576b32a edition explicitly so
// future edits cannot attach an old draft to an unrelated paragraph by index.
// Ticket 15 gained a new part at position 18, without a previous submission.
const replacements: Record<number, Record<string, string>> = {
  "2": {
    "1-mxt2l0": "1-117gf17",
  },
  "5": {
    "22-1k1z4pr": "22-1v7kpl1",
    "23-1hkrvsc": "23-1oruv5o",
  },
  "6": {
    "14-62xt45": "14-1et0gm0",
    "15-1j07hfq": "15-v0qt07",
  },
  "7": {
    "11-189o3p": "11-1kkhyyo",
    "12-izfa6n": "12-1mtoycc",
  },
  "11": {
    "13-18dtgke": "13-14vlyrm",
  },
  "12": {
    "12-cwn38c": "12-1xtn35y",
    "14-bc99d7": "14-1ygv0wo",
  },
  "14": {
    "1-gwt5s5": "1-jctn05",
    "2-71aey5": "2-t7b38",
    "10-1a21ycy": "10-i9iaqe",
    "17-1efy027": "17-1j4x5li",
    "19-19yv5n4": "19-1861ke9",
    "22-1btzz0k": "22-tpe1lm",
  },
  "15": {
    "1-198j7ag": "1-710j74",
    "9-1yps3b3": "9-xgouuo",
    "10-ik4rf4": "10-mhnqkl",
    "12-18zqou6": "12-1wft1hz",
    "15-rnb3o8": "15-1egoiqa",
    "18-2s7xtn": "19-2s7xtn",
    "19-tgy4bx": "20-tgy4bx",
    "20-1r3ejx9": "21-1r3ejx9",
  },
};

export function migrateRewrite(
  ticket: number,
  record: RewriteRecord,
): RewriteRecord {
  const ids = replacements[ticket];
  if (!ids) return record;
  const remap = (id: string) => (Object.hasOwn(ids, id) ? ids[id] : id);
  const drafts = { ...record.drafts };
  for (const [from, to] of Object.entries(ids)) {
    if (Object.hasOwn(drafts, from) && !Object.hasOwn(drafts, to)) {
      drafts[to] = drafts[from];
      delete drafts[from];
    }
  }
  return {
    active: remap(record.active),
    completed: [...new Set(record.completed.map(remap))],
    drafts,
  };
}
