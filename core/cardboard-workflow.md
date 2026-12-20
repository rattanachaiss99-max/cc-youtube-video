# คู่มือใช้งาน Cardboard AI (Hybrid Workflow) — ดึงคลิปตัวอย่าง + เรียบเรียงสคริปต์ + สั่งตัดต่อ

เอกสารนี้เป็น **ชุด Prompt มาตรฐาน** สำหรับทำงานร่วมกับ **Cardboard AI (`cardboard.ai`)** บนเว็บ ควบคู่กับโฟลเดอร์ `inbox/` และสคริปต์ใน `core/` ของระบบ `game-voice-studio`

---

## ภาพรวมการทำงาน 4 ขั้น (Closed-Loop Hybrid)

```text
[1] Cardboard AI (ขาเข้า) : โยน URL คลิป YouTube / Shorts / Trailer -> ใช้ Prompt A หรือ B ถอดฉาก & บทพูด
          ↓
[2] โฟลเดอร์ inbox/       : เซฟผลลัพธ์ลง games/<game>/inbox/<ชื่ออ้างอิง>.md (หรือ .txt / .srt)
                             -> รัน .\core\import_reference.ps1 เพื่อสร้างโครงสคริปต์ + Brief สำหรับเรียบเรียงใหม่
          ↓
[3] เรียบเรียง & ElevenLabs : เขียนสคริปต์พูดใหม่ (TH / EN) ในสไตล์เรา เทียบ facts.md
                             -> รัน .\core\prepare_tts.ps1 -> ก๊อปวางบนเว็บ ElevenLabs -> โหลดไฟล์เสียง .mp3
          ↓
[4] Cardboard AI (ขาออก)  : รัน .\core\build_cardboard_prompt.ps1 -> ได้ Prompt สั่งตัดต่อสำเร็จรูป
                             -> โยนฟุตเทจ + ไฟล์เสียง .mp3 ลง Cardboard AI -> วาง Prompt สั่งตัดตามจังหวะเสียง!
```

---

## ขั้นที่ 1: ชุด Prompt สำหรับก๊อปไปวางใน Cardboard AI (ขาเข้า — ดึงโครงสร้างคลิปตัวอย่าง)

### Prompt A: ถอดโครงสร้างคลิปไกด์ / คลิปที่มีคนพูด (YouTube Guide / Shorts)
ใช้เมื่อคลิปตัวอย่างเป็น **คลิปไกด์หรือรีวิวที่มีเสียงพากย์** (ก๊อปไปวางในแชท Cardboard หลังนำคลิป/URL เข้าโปรเจกต์):

```text
Analyze this video as a reference for creating an original gaming guide. Please output in clean Markdown with these exact sections:

1. ## Video Summary
- Source URL / Title:
- Total Duration:
- Format: (9:16 Short or 16:9 Long)
- Core Angle / Why it works:

2. ## Hook Analysis (First 3-5 seconds)
- Visual Hook:
- Spoken Hook:

3. ## Scene & Transcript Breakdown
List each beat/scene in chronological order using this exact format:
- [MM:SS - MM:SS] | Visual: <what happens on screen> | Spoken/Key Point: <transcript or main point>

4. ## Pacing & Retention Notes
- Average cut length:
- Best visual moments worth recreating with our own gameplay footage:
```

---

### Prompt B: ถอดฉากเทรลเลอร์ / คลิปเกมเพลย์ที่ไม่มีคนพูด (Official Trailer / Raw Gameplay)
ใช้เมื่อคลิปตัวอย่างเป็น **Official Trailer หรือฟุตเทจเกมเพลย์** ที่อยากดึงจังหวะฉากเด็ดมาแต่งสคริปต์พูดทับ:

```text
Detect the key visual scenes in this gameplay/trailer video so I can write a fast-paced gamer guide voiceover over it. Output in clean Markdown:

1. ## Footage Overview
- Title / Source:
- Total Duration:
- Overall Mood / Visual Highlights:

2. ## Scene Breakdown (Action Beats)
List each notable gameplay moment in chronological order using this exact format:
- [MM:SS - MM:SS] | Visual: <exact action, e.g., yellow flash parry, character swap, boss execution, UI zoom, city wide shot> | Suggested Talking Point: <what mechanic or tip this clip illustrates>

3. ## Top 5 Clip Picks for Shorts (9:16)
List the 5 most eye-catching 2-to-5 second timestamps that would work best as a visual hook or B-roll.
```

---

## ขั้นที่ 2: นำผลลัพธ์จาก Cardboard เข้า `inbox/` แล้วแปลงเป็นโครงสคริปต์

1. ก๊อปข้อความ Markdown ที่ Cardboard AI ตอบกลับมา เซฟลงใน:
   `games/<game>/inbox/<ชื่อคลิปอ้างอิง>.md`
   *(รองรับทั้งไฟล์ Markdown จาก Prompt ด้านบน, ไฟล์ `.srt` / `.vtt` ซับไตเติล YouTube, หรือไฟล์ `.txt` ธรรมดา)*
2. รันสคริปต์นำเข้าเพื่อสร้าง **โครงสคริปต์พร้อม Beat Map และจุดเรียบเรียงใหม่**:

```powershell
cd c:\Users\ratta\gta-agent\game-voice-studio

# ตัวอย่าง: แปลงไฟล์จาก inbox เป็นโครงสคริปต์คลิปสั้นภาษาไทย
.\core\import_reference.ps1 `
  -InputPath ".\games\silver-palace\inbox\sample_ref_trailer_breakdown.md" `
  -Game "silver-palace" `
  -Format "short" `
  -Lang "th" `
  -OutputName "short_02_from_ref_th"
```

3. จากนั้นเปิดไฟล์โครงสคริปต์ที่สร้างขึ้น (หรือสั่งให้ AI Agent ช่วยเรียบเรียงโดยอิง [facts.md](file:///c:/Users/ratta/gta-agent/game-voice-studio/games/silver-palace/facts.md)) เพื่อเขียนบทพูดใหม่ในบล็อก `<!-- TTS:START -->` ให้เป็นภาษาพูดของเราเอง 100%

---

## ขั้นที่ 3: สร้างเสียงบน ElevenLabs

รันคำสั่งเดิมจากส่วนที่ 1 เพื่อแปลงสคริปต์ที่เรียบเรียงเสร็จแล้วเป็นข้อความสะอาดพร้อมคำอ่านจาก `glossary.json`:

```powershell
.\core\prepare_tts.ps1 `
  -ScriptPath ".\games\silver-palace\scripts\short_02_from_ref_th.md" `
  -Lang "th" `
  -CopyToClipboard
```

นำไปวางบนเว็บ ElevenLabs → เจนเสียง → ดาวน์โหลดไฟล์ `.mp3` เก็บไว้ใน `games/<game>/media/audio/`

---

## ขั้นที่ 4: สร้าง Prompt สั่งตัดต่อกลับเข้า Cardboard AI (ขาออก)

เมื่อได้ไฟล์เสียงพากย์ `.mp3` จาก ElevenLabs แล้ว ให้รันสคริปต์สร้าง **Cardboard AI Edit Prompt** จากสคริปต์ `.md` ของเรา:

```powershell
.\core\build_cardboard_prompt.ps1 `
  -ScriptPath ".\games\silver-palace\scripts\short_01_combat_parry_th.md" `
  -AudioFileName "short_01_combat_parry_th.mp3" `
  -CopyToClipboard
```

จากนั้นบนเว็บ **Cardboard AI**:
1. อัปโหลด **ฟุตเทจเกมเพลย์** + **ไฟล์เสียงพากย์ `.mp3` จาก ElevenLabs**
2. กด `Ctrl+V` วาง Prompt ที่ก๊อปไว้ลงในแชท Cardboard
3. Cardboard AI จะตัดเรียงภาพตาม Beat Map, ลดเสียงเกมตอนคนพูด (Audio Ducking), วางข้อความ On-Screen ใน Safe Zone, และใส่ Dynamic Captions ให้อัตโนมัติ!

---

## กฎการดัดแปลงสคริปต์จากคลิปตัวอย่าง (Originality & Copyright Safety)

1. **ห้ามแปล/พูดตามคลิปตัวอย่างแบบคำต่อคำ:** ใช้เฉพาะ *จังหวะการเล่า (Hook / โครงสร้าง / ปม)* แล้วนำข้อมูลจริงจาก `facts.md` ของเกมมาเขียนใหม่ด้วยสำนวนของเราเอง
2. **ระบุแหล่งที่มาในส่วน Reference Metadata เสมอ:** เก็บ URL และชื่อช่องต้นทางไว้ในหัวไฟล์สคริปต์เพื่อตรวจสอบย้อนหลังและให้เครดิตหากมีการใช้ภาพอ้างอิง
3. **แยก Reference กับ Footage ที่ใช้เผยแพร่:** คลิปครีเอเตอร์ใช้เป็น *Reference การเล่าเรื่อง* ส่วนภาพจริงในคลิปเราแนะนำให้ใช้ฟุตเทจที่เราอัดเองหรือ Official Trailer เพื่อความปลอดภัยสูงสุด
