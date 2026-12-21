# AGENTS.md — Game Voice Studio

คู่มือและกฎหลักของโปรเจกต์ อ่านไฟล์นี้ก่อนเริ่มแก้ไขโค้ดทุกครั้ง

## 1. สถาปัตยกรรม & คำสั่งตรวจงาน
- **Framework:** Next.js 15 (App Router, React 19, TypeScript) + Tailwind CSS v4 (`@import "tailwindcss";` ใน `src/app/globals.css`)
- **Env Vars (`.env.example`):** `GEMINI_API_KEY`, `GEMINI_MODEL` (ค่าเริ่มต้น `gemini-2.5-flash`) — ห้าม hardcode API key ในโค้ด
- **API Routes (`src/app/api/`, ทั้งหมดใช้ `runtime = "nodejs"`):**
  - `analyze-story` — วิเคราะห์ลิงก์ YouTube (และคงโหมด `fast` ฝั่งเซิร์ฟเวอร์ไว้เพื่อรองรับ API contract เดิม)
  - `generate-script` — สร้างบทพูด TH/EN พร้อม beat map และแท็ก ElevenLabs
  - `bootstrap-game` — สร้างโปรเจกต์เกมใหม่จากลิงก์ YouTube
  - `refine-facts` — อัปเดต Facts และคำศัพท์ Glossary ผ่าน Google Search / YouTube / Story Merge
- **การตรวจสอบก่อนจบงาน:**
  - `npx tsc --noEmit` — เช็ค TypeScript
  - `npm run build` — เช็ค production build (ใช้ `output: "standalone"` ใน `next.config.ts`)
  - **หมายเหตุ:** โปรเจกต์นี้ยังไม่มี ESLint config ทำให้ `npm run lint` (`next lint`) เด้งถามตั้งค่าแบบ interactive ไม่ต้องเพิ่ม package lint เองโดยไม่จำเป็น
- **Dev Server:** `npm run dev` รันที่พอร์ต `3000` (`-H 0.0.0.0`)

## 2. กฎ UX/UI ที่ล็อกไว้แล้ว
- **แถบเมนูบน (Header):** แสดงเฉพาะ **2 แท็บหลัก** ที่ใช้ทุกวัน:
  - `สร้างจาก URL` (`activeTab = "url"`)
  - `สคริปต์ & เสียง` (`activeTab = "studio"`)
- **เมนูรองใต้ปุ่ม `•••` มุมขวาบน:**
  - `คลังเกม` (`knowledge` — Glossary & Facts)
  - `ตั้งค่าช่อง` (`settings` — โปรไฟล์เสียง เกณฑ์ความยาว และสำรองข้อมูล)
  - เมื่ออยู่ในหน้า `knowledge` หรือ `settings` ต้องมีปุ่ม `← กลับ` พากลับไปยังหน้าหลักล่าสุด (`lastMainTab`)
  - คงลิงก์ทางลัดจากหน้า `สร้างจาก URL` (`Facts · Glossary · Model`) และหน้าสคริปต์ (`แก้เกณฑ์`) ไว้เหมือนเดิม
- **หน้าแรก (`UrlToScriptTab.tsx`):**
  - ขั้นตอนที่ 1 เปิดตรงไปที่ช่อง **ลิงก์ YouTube / Shorts** เท่านั้น (**ซ่อนแท็บ "วางข้อความเอง" แล้ว** ห้ามนำกลับมาเว้นแต่ผู้ใช้สั่ง)
  - เป้าหมายหลักปัจจุบันคือ **วางลิงก์ YouTube → เรียบเรียงบทพูดใหม่ → คัดลอกข้อความสะอาดไปเจนเสียง ElevenLabs** (ยังไม่เน้นขั้นตอน Cardboard ใน flow หลัก)
  - `โทนสคริปต์` มีตัวเลือก **`กำหนดโทนเอง...`**, ส่งค่าไปคุมตั้งแต่ตอนวิเคราะห์ (`analyze-story`) ถึงตอนสร้างบท (`generate-script`), และเปิดแทรกแท็กอารมณ์ (`includeV3Tags`) เป็นค่าเริ่มต้น
  - กล่อง `สรุปเนื้อเรื่อง · ภาพและเสียง` เปิดโชว์เฉพาะชื่อเรื่องกับ **`จุดดึงความสนใจคนดู`** ส่วนที่เหลือ (เรื่องย่อ, ลำดับเหตุการณ์, ช็อตเด่น, คำศัพท์ใหม่) ยุบไว้ใต้ปุ่ม **`ดูรายละเอียดเพิ่มเติม`**
  - ส่วน `เลือกไอเดียเพื่อสร้างสคริปต์` แสดงเป็นลิสต์หัวข้อ **01–04** กดสลับดูรายละเอียดทีละข้อ (Master-Detail) และ**ไม่มี**ฟอร์ม `หรือกำหนดมุมเล่าเอง` แล้ว
  - เมื่อยังไม่ได้วิเคราะห์ แสดงสรุป 3 ขั้นตอนแบบโปร่ง (`01.` `02.` `03.`) โดยขั้นตอน `01.` อธิบายการใช้งานลิงก์ YouTube เท่านั้น
- **ดีไซน์และภาษา:**
  - ธีมสตูดิโอมืดเรียบ: พื้นหลัง `#0b0d12`, การ์ด `#11141c`, ช่องกรอก `#0e1118`, เส้นขอบ `border-white/[0.08]`, สีเน้นทองสีเดียว `#e2c275` (hover `#ecd291`)
  - ฟอนต์: `Plus_Jakarta_Sans` + `Noto_Sans_Thai` + `JetBrains_Mono`
  - หลีกเลี่ยงกล่องซ้อนกล่อง, pill ที่ไม่จำเป็น, และปุ่ม CTA ซ้ำกัน
  - ใช้ `AutoResizeTextarea` กับข้อความยาวเพื่อป้องกันข้อความถูกตัดหรือ scrollbar ซ้อน
  - สื่อสารใน UI เป็นภาษาไทยกระชับ เข้าใจง่าย ไม่ใส่ศัพท์เทคนิคเกินจำเป็น (เช่น ชื่อโฮสต์/เซิร์ฟเวอร์)

## 3. สัญญาข้อมูลที่ห้ามเปลี่ยน
- **`localStorage` keys (ห้ามเปลี่ยนชื่อเด็ดขาด ไม่งั้นข้อมูลผู้ใช้ที่แก้ไว้จะหาย):**
  - `game_voice_studio_state_v2`
  - `game_voice_studio_channel_config_v1`
  - `game_voice_studio_ui_prefs_v1`
  - `game_voice_studio_gemini_key_v1`
  - `game_voice_studio_url_draft_v1_<gameSlug>`
- **โครงสร้างข้อมูลเกม (`games/<slug>/`):**
  - `game-profile.md`, `facts.md`, `glossary.json`, `scripts/*.md` (โหลดผ่าน `src/lib/loadStudioData.ts` โดยข้ามไฟล์ที่มี `_draft`)
  - `core/channel-config.json` ใช้เป็นค่าเริ่มต้นของช่อง

## 4. จุดที่ต้องระวัง
- ไฟล์ใหญ่: `src/components/VoiceStudioApp.tsx` (~2,430 บรรทัด) และ `src/components/UrlToScriptTab.tsx` (~1,050 บรรทัด) — เวลาแก้ให้แก้แบบเจาะจงจุด ไม่ refactor โค้ดส่วนอื่นที่ไม่เกี่ยวข้อง
- ใน `src/app/page.tsx` ใช้ `export const dynamic = "force-static";` สำหรับโหลดข้อมูลเริ่มต้นจากไฟล์

## 5. งานค้าง / แผนปรับปรุงในอนาคต
- พิจารณาแยก `src/components/VoiceStudioApp.tsx` ออกเป็น component ย่อย (เช่น Header, ScriptStudio, GlossaryPanel) เมื่อต้องเพิ่มฟีเจอร์ใหม่
