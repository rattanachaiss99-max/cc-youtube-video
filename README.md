# Game Voice Studio

ระบบจัดการสคริปต์พูด (Voiceover Script) และเตรียมข้อความสำหรับสร้างเสียงพากย์ด้วย **ElevenLabs** แบบ **Multi-Game** รองรับทั้ง **ภาษาไทย (TH)** และ **ภาษาอังกฤษ (EN)** ทั้งคลิปสั้นแนวตั้ง (30–60 วินาที) และคลิปยาวแนวนอน (YouTube 3–10 นาที)

---

## โครงสร้างโฟลเดอร์

```text
game-voice-studio/
├── README.md                          # คู่มือการใช้งานนี้
├── core/                              # เครื่องมือและเทมเพลตกลาง (ใช้ร่วมกันทุกเกม)
│   ├── elevenlabs-web-guide.md        # แนวทางตั้งค่าและวางสคริปต์บนเว็บ ElevenLabs
│   ├── cardboard-workflow.md          # ชุด Prompt & คู่มือทำงานคู่ Cardboard AI (ขาเข้า + ขาออก)
│   ├── import_reference.ps1           # แปลงผลถอดฉากจาก Cardboard / .srt / .txt -> โครงสคริปต์ .md
│   ├── prepare_tts.ps1                # แปลงสคริปต์ .md -> .txt พร้อมก๊อปวาง ElevenLabs + คำนวณเครดิต/เวลา
│   ├── build_cardboard_prompt.ps1     # สร้าง Prompt สั่งตัดต่อกลับเข้า Cardboard AI จากสคริปต์ที่เสร็จแล้ว
│   └── templates/
│       ├── short-script-template.md   # เทมเพลตคลิปสั้น 30–60 วิ (Shorts / TikTok / Reels)
│       └── long-script-template.md    # เทมเพลตคลิปยาว YouTube 3–10 นาที
└── games/
    └── silver-palace/                 # โปรเจกต์เกมแรก (เพิ่มเกมใหม่แค่สร้างโฟลเดอร์ใหม่ใต้ games/)
        ├── game-profile.md            # โปรไฟล์เกม โทนเสียง และเสาหลักคอนเทนต์
        ├── facts.md                   # คลังข้อมูลจริงของเกม (อ้างอิงเวลาเขียนสคริปต์)
        ├── glossary.json              # พจนานุกรมคำอ่านเฉพาะเกม (ป้องกัน ElevenLabs อ่านเพี้ยน)
        ├── inbox/                     # วางผลถอดฉาก/ซับจาก Cardboard AI หรือ YouTube เพื่อเรียบเรียงใหม่
        ├── scripts/                   # สคริปต์ต้นฉบับ (.md) แยกตามตอนและภาษา
        ├── exports/                   # ไฟล์ข้อความสะอาด (.txt) สำหรับ ElevenLabs + Edit Prompt สำหรับ Cardboard
        └── media/                     # ไฟล์เสียงจาก ElevenLabs, ฟุตเทจเกม, และคลิปที่เรนเดอร์แล้ว
```

---

## ขั้นตอนการทำงาน (Workflow ครบวงจร — Cardboard AI + ElevenLabs)

1. **ดึงโครงสร้างคลิปตัวอย่างจาก Cardboard AI (ขาเข้า):**
   - โยน URL คลิป YouTube / Shorts / Trailer ลงเว็บ Cardboard AI แล้วใช้ Prompt ใน `core/cardboard-workflow.md` ถอด Scene Breakdown + Transcript
   - เซฟผลลัพธ์ลง `games/<game>/inbox/` แล้วรัน `core/import_reference.ps1` เพื่อสร้างโครงสคริปต์ `.md` ที่มี Beat Map อัตโนมัติ
2. **เรียบเรียงสคริปต์พูดใหม่** ใน `games/<game>/scripts/` โดยอิงข้อมูลจาก `facts.md` และเขียนบทพูดใหม่ของเราเองไว้ในบล็อก `<!-- TTS:START --> ... <!-- TTS:END -->`
3. **เตรียมข้อความและสร้างเสียงบน ElevenLabs (`prepare_tts.ps1`):**
   - ดึงเฉพาะข้อความพูด (ตัดคำสั่งภาพ/ตัดต่อออก)
   - แปลงคำทับศัพท์ตาม `glossary.json` ของเกมนั้นอัตโนมัติ
   - คำนวณจำนวนตัวอักษร (เครดิต ElevenLabs) และเวลาพูดโดยประมาณ พร้อมก๊อปลง Clipboard ให้กด `Ctrl+V` บนเว็บ ElevenLabs
4. **ส่งกลับไปตัดต่อบน Cardboard AI (ขาออก — `build_cardboard_prompt.ps1`):**
   - สร้าง Edit Prompt สำเร็จรูปจาก Beat Map ในสคริปต์ `.md`
   - อัปโหลดฟุตเทจ + ไฟล์เสียง `.mp3` จาก ElevenLabs ลง Cardboard AI แล้วกด `Ctrl+V` วาง Prompt เพื่อสั่งตัดภาพให้ตรงจังหวะเสียงพากย์!

---

## ตัวอย่างคำสั่งแปลงสคริปต์พร้อมก๊อปวาง ElevenLabs

รันจากโฟลเดอร์ `c:\Users\ratta\gta-agent\game-voice-studio\`:

```powershell
# แปลงสคริปต์คลิปสั้นภาษาไทย + ก๊อปเข้า Clipboard ทันที
.\core\prepare_tts.ps1 `
  -ScriptPath ".\games\silver-palace\scripts\short_01_combat_parry_th.md" `
  -GlossaryPath ".\games\silver-palace\glossary.json" `
  -Lang "th" `
  -CopyToClipboard

# แปลงสคริปต์คลิปสั้นภาษาอังกฤษ (เก็บไฟล์ .txt ลง exports อัตโนมัติ)
.\core\prepare_tts.ps1 `
  -ScriptPath ".\games\silver-palace\scripts\short_01_combat_parry_en.md" `
  -GlossaryPath ".\games\silver-palace\glossary.json" `
  -Lang "en"
```

---

## วิธีเพิ่มเกมใหม่ในอนาคต

1. สร้างโฟลเดอร์ `games/<ชื่อเกม>/`
2. สร้างไฟล์ 3 ไฟล์: `game-profile.md`, `facts.md`, `glossary.json` (ก๊อปจาก `silver-palace` มาแก้ได้เลย)
3. สร้างสคริปต์ใน `games/<ชื่อเกม>/scripts/` โดยใช้เทมเพลตจาก `core/templates/`
4. รัน `prepare_tts.ps1` เหมือนเดิมได้เลยทันที
