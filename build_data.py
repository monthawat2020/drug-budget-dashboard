# -*- coding: utf-8 -*-
"""
สร้างไฟล์ข้อมูล JSON สำหรับ Dashboard งบประมาณยาเสพติด
จากไฟล์ CSV ของสำนักงบประมาณ ปี 2569 และ 2570
"""
import csv, json, re, os

BASE = os.path.dirname(os.path.abspath(__file__))

def clean_num(s):
    if s is None:
        return 0
    s = str(s).replace(",", "").replace('"', "").strip()
    if s == "" or s == "-":
        return 0
    try:
        return int(float(s))
    except ValueError:
        return 0

def norm(s):
    if s is None:
        return ""
    return re.sub(r"\s+", " ", str(s)).strip()

def read_csv(path, year):
    rows = []
    with open(path, encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for r in reader:
            min_name = norm(r.get("min_name"))
            if not min_name:
                continue
            amt = clean_num(r.get("p_total_bud"))
            # objc column name differs between files
            objc = norm(r.get("objc") or r.get("objc_5") or "")
            objc8 = norm(r.get("objc_8_name") or r.get("objc_8") or "")
            rows.append({
                "year": year,
                "min": norm(r.get("min")),
                "min_name": min_name,
                "agc": norm(r.get("agc")),
                "agc_name": norm(r.get("agc_name")),
                "group_budget": norm(r.get("group_budget")),
                "plan_name": norm(r.get("plan_name")),
                "output_name": norm(r.get("output_name")),
                "act_name": norm(r.get("act_name")),
                "objc": objc,
                "objc8": objc8,
                "cap_ncap": norm(r.get("cap_ncap")),
                "item_name": norm(r.get("item_name")),
                "amount": amt,
            })
    return rows

# ----- categorize strategy (ป้องกัน/ปราบปราม/บำบัด/บริหาร) -----
def classify_strategy(row):
    text = (row["output_name"] + " " + row["act_name"] + " " + row["item_name"]).lower()
    proj = row["output_name"]
    # ปราบปราม
    if any(k in text for k in ["ปราบปราม", "สืบสวน", "จับกุม", "สกัดกั้น", "การข่าว", "หาข่าว", "คดียาเสพติด", "คุ้มครองพยาน"]):
        return "ปราบปราม"
    # บำบัดรักษา/ฟื้นฟู
    if any(k in text for k in ["บำบัด", "ฟื้นฟู", "รักษา", "ผู้เสพ", "ผู้ติด", "พฤตินิสัย", "ปรับเปลี่ยนพฤติกรรม", "คัดกรอง"]):
        return "บำบัดรักษา/ฟื้นฟู"
    # ป้องกัน/สร้างภูมิคุ้มกัน
    if any(k in text for k in ["ป้องกัน", "ภูมิคุ้มกัน", "รณรงค์", "to be number one", "เยาวชน", "กองทุนแม่", "ชุมชน", "หมู่บ้าน", "สถานศึกษา"]):
        return "ป้องกัน/สร้างภูมิคุ้มกัน"
    return "บริหารจัดการ/อื่นๆ"

rows_70 = read_csv(os.path.join(BASE, "excel งบประมาณ 2570 ของสำนักงบประมาณ.csv"), 2570)
rows_69 = read_csv(os.path.join(BASE, "excel งบประมาณ 2569 ของสำนักงบประมาณ.csv"), 2569)

for r in rows_70 + rows_69:
    r["strategy"] = classify_strategy(r)

def summarize(rows):
    total = sum(r["amount"] for r in rows)
    return {
        "total": total,
        "count": len(rows),
        "n_min": len(set(r["min_name"] for r in rows)),
        "n_agc": len(set(r["agc_name"] for r in rows)),
    }

s70 = summarize(rows_70)
s69 = summarize(rows_69)

print("=== 2570 ===")
print(json.dumps(s70, ensure_ascii=False, indent=2))
print("=== 2569 ===")
print(json.dumps(s69, ensure_ascii=False, indent=2))

# top ministries 2570
from collections import defaultdict
def by_key(rows, key):
    d = defaultdict(float)
    for r in rows:
        d[r[key]] += r["amount"]
    return dict(sorted(d.items(), key=lambda x: -x[1]))

print("\n=== Top Ministry 2570 ===")
for k, v in list(by_key(rows_70, "min_name").items())[:15]:
    print(f"{v:>16,.0f}  {k}")

print("\n=== Strategy 2570 ===")
for k, v in by_key(rows_70, "strategy").items():
    print(f"{v:>16,.0f}  {k}")

print("\n=== Budget type (cap_ncap) 2570 ===")
for k, v in by_key(rows_70, "cap_ncap").items():
    print(f"{v:>16,.0f}  {k}")

# Output data file as JS (avoid CORS on file://)
out = {
    "meta": {
        "title": "งบประมาณแผนงานยุทธศาสตร์ป้องกัน ปราบปราม และแก้ไขปัญหายาเสพติด",
        "source": "ร่าง พ.ร.บ. งบประมาณรายจ่ายประจำปีงบประมาณ พ.ศ. 2570 (สำนักงบประมาณ)",
        "years": [2569, 2570],
        "summary": {"2569": s69, "2570": s70},
    },
    "rows2570": rows_70,
    "rows2569": rows_69,
}

with open(os.path.join(BASE, "data.js"), "w", encoding="utf-8") as f:
    f.write("// Auto-generated data file. Do not edit by hand.\n")
    f.write("window.BUDGET_DATA = ")
    json.dump(out, f, ensure_ascii=False)
    f.write(";\n")

print("\n[OK] wrote data.js  ({} rows 2570, {} rows 2569)".format(len(rows_70), len(rows_69)))
