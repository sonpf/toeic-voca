#!/usr/bin/env python3
"""Extract all 30 Days of TOEIC vocabulary from 토익_노랭이.pdf using pdftotext -bbox
and cross-check every entry against the DAY N TEST pages."""

import json
import os
import re
import subprocess
import unicodedata
import xml.etree.ElementTree as ET
from collections import defaultdict


def find_pdf():
    dl = os.path.expanduser("~/Downloads")
    for fname in os.listdir(dl):
        nfc = unicodedata.normalize("NFC", fname)
        if "노랭" in nfc and nfc.lower().endswith(".pdf"):
            return os.path.join(dl, fname)
    raise FileNotFoundError("토익_노랭이.pdf를 ~/Downloads에서 찾지 못했어요.")


def normalize_text(s: str) -> str:
    s = unicodedata.normalize("NFC", s)
    s = s.replace("\u302e", "·").replace("ㆍ", "·")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def parse_page_words(page_el, ns):
    out = []
    for w in page_el.findall(".//x:word", ns):
        txt = (w.text or "").strip()
        if not txt:
            continue
        x0 = float(w.attrib["xMin"])
        y0 = float(w.attrib["yMin"])
        x1 = float(w.attrib["xMax"])
        y1 = float(w.attrib["yMax"])
        out.append({
            "text": txt,
            "x0": x0,
            "y0": y0,
            "x1": x1,
            "y1": y1,
            "xc": (x0 + x1) / 2.0,
            "yc": (y0 + y1) / 2.0,
        })
    return out


def detect_page_header(words):
    top = [w for w in words if w["y0"] < 75]
    if not top:
        return None
    top.sort(key=lambda w: (round(w["y0"] / 8), w["x0"]))
    header = normalize_text(" ".join(w["text"] for w in top))
    m_test = re.search(r"DAY\s*(\d+)\s*TEST", header, re.I)
    if m_test:
        return ("test", int(m_test.group(1)), header)
    m_day = re.search(r"DAY\s*(\d+)\s*\.\s*(.+)", header, re.I)
    if m_day:
        return ("day", int(m_day.group(1)), normalize_text(m_day.group(2)))
    return None


def join_tokens_by_line(toks):
    if not toks:
        return ""
    by_y = sorted(toks, key=lambda w: w["yc"])
    lines = [[by_y[0]]]
    for t in by_y[1:]:
        if abs(t["yc"] - lines[-1][0]["yc"]) <= 4.5:
            lines[-1].append(t)
        else:
            lines.append([t])
    parts = []
    for line in lines:
        line.sort(key=lambda w: w["x0"])
        parts.append(" ".join(t["text"] for t in line))
    return normalize_text(" ".join(parts))


def parse_half_column(words, is_test=False):
    if not words:
        return {}

    int_tokens = [w for w in words if re.fullmatch(r"\d{1,2}", w["text"]) and 1 <= int(w["text"]) <= 85]
    if not int_tokens:
        return {}

    min_x = min(w["x0"] for w in int_tokens)
    num_tokens = [w for w in int_tokens if w["x0"] <= min_x + 12.0]
    num_tokens.sort(key=lambda w: w["yc"])

    rows = []
    seen = set()
    for nt in num_tokens:
        n = int(nt["text"])
        if n in seen:
            continue
        seen.add(n)
        rows.append({"num": n, "yc": nt["yc"], "y0": nt["y0"], "y1": nt["y1"], "x1": nt["x1"], "tokens": []})

    if not rows:
        return {}

    num_x_max = max(r["x1"] for r in rows)
    num_ids = set(id(nt) for nt in num_tokens)
    rest = [w for w in words if id(w) not in num_ids and w["x0"] > num_x_max - 2.0]

    for w in rest:
        best_r = min(rows, key=lambda r: abs(r["yc"] - w["yc"]))
        if abs(best_r["yc"] - w["yc"]) <= 24.0:
            best_r["tokens"].append(w)

    if is_test:
        result = {}
        for r in rows:
            word_str = join_tokens_by_line(r["tokens"])
            if word_str:
                result[r["num"]] = word_str
        return result

    ko_starts = []
    for r in rows:
        for t in r["tokens"]:
            if re.search(r"[가-힣~]", t["text"]):
                ko_starts.append(t["x0"])
                break
    if ko_starts:
        ko_starts.sort()
        meaning_x = ko_starts[max(0, len(ko_starts) // 10)] - 6.0
    else:
        meaning_x = num_x_max + 95.0

    result = {}
    for r in rows:
        en_toks = [t for t in r["tokens"] if t["x0"] < meaning_x]
        ko_toks = [t for t in r["tokens"] if t["x0"] >= meaning_x]
        en_str = join_tokens_by_line(en_toks)
        ko_str = join_tokens_by_line(ko_toks)
        if en_str or ko_str:
            result[r["num"]] = {"word": en_str, "meaning": ko_str}
    return result


def main():
    pdf_path = find_pdf()
    xml_str = subprocess.check_output(["pdftotext", "-bbox", pdf_path, "-"], text=True)
    root = ET.fromstring(xml_str)
    ns = {"x": "http://www.w3.org/1999/xhtml"}
    pages = root.findall(".//x:page", ns)

    days_meta = {}
    days_words = defaultdict(dict)
    test_words = defaultdict(dict)
    current_day = None

    for idx, pg in enumerate(pages, start=1):
        width = float(pg.attrib["width"])
        words = parse_page_words(pg, ns)
        if not words:
            continue

        hdr = detect_page_header(words)
        is_test = False
        if hdr:
            kind, day_num, title = hdr
            if kind == "day":
                current_day = day_num
                days_meta[day_num] = title
            elif kind == "test":
                is_test = True
                test_day = day_num
        else:
            if current_day is None:
                continue

        body = [w for w in words if w["y0"] >= 75] if hdr else words

        mid_x = width * 0.50 if not is_test else width * 0.48
        if not is_test and width > 700:
            mid_x = 445.0
        elif is_test and width < 700:
            mid_x = 295.0

        left = [w for w in body if w["x0"] < mid_x]
        right = [w for w in body if w["x0"] >= mid_x]

        l_parsed = parse_half_column(left, is_test=is_test)
        r_parsed = parse_half_column(right, is_test=is_test)

        if is_test:
            test_words[test_day].update(l_parsed)
            test_words[test_day].update(r_parsed)
        else:
            days_words[current_day].update(l_parsed)
            days_words[current_day].update(r_parsed)

    mismatches = []
    missing_meanings = []
    dataset = []
    total_words = 0

    for d in range(1, 31):
        title = days_meta.get(d, f"DAY {d}")
        wmap = days_words.get(d, {})
        tmap = test_words.get(d, {})
        # Use vocab table (wmap) as source of truth; TEST pages may contain copy-paste leftovers (e.g. DAY 12 #70-73 from DAY 11).
        all_nums = sorted(wmap.keys())

        entries = []
        for n in all_nums:
            item = wmap[n]
            w_en = item["word"]
            w_ko = item["meaning"]
            t_en = tmap.get(n, "")
            if w_en.lower() != t_en.lower():
                mismatches.append((d, n, w_en, t_en))
            if not w_ko or not w_en:
                missing_meanings.append((d, n, w_en, w_ko))
            entries.append({
                "id": f"d{d:02d}-{n:02d}",
                "day": d,
                "num": n,
                "word": w_en,
                "meaning": w_ko,
            })
        total_words += len(entries)
        dataset.append({
            "day": d,
            "title": title,
            "count": len(entries),
            "words": entries,
        })

    # Quality check: any Korean in word, or empty fields, or truncated punctuation
    suspicious = []
    for day in dataset:
        for e in day["words"]:
            if re.search(r"[가-힣]", e["word"]):
                suspicious.append(("KO_IN_WORD", e["id"], e["word"], e["meaning"]))
            if not re.search(r"[가-힣]", e["meaning"]):
                suspicious.append(("NO_KO_IN_MEANING", e["id"], e["word"], e["meaning"]))
            if len(e["word"]) < 2 or len(e["meaning"]) < 1:
                suspicious.append(("TOO_SHORT", e["id"], e["word"], e["meaning"]))

    out_dir = os.path.expanduser("~/CLI/dev/toeic-voca/data")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "voca-raw.json")
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"source": "토익_노랭이.pdf", "totalDays": len(dataset), "totalWords": total_words, "days": dataset}, f, ensure_ascii=False, indent=2)

    print(f"Extracted {len(dataset)} days, {total_words} words -> {out_path}")
    print(f"Day counts: {[d['count'] for d in dataset]}")
    print(f"Mismatches with TEST pages (on vocab entries): {len(mismatches)}")
    for m in mismatches[:20]:
        print("  MISMATCH:", m)
    print(f"Missing fields: {len(missing_meanings)}")
    print(f"Suspicious entries: {len(suspicious)}")
    for s in suspicious[:30]:
        print("  SUSPICIOUS:", s)


if __name__ == "__main__":
    main()
