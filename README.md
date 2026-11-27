# ⚔️ Murim & Comic Translator (Chrome Extension - Manifest V3)

> **Chrome Extension สำหรับอ่านการ์ตูน / มังฮวา / เว็บตูนภาษาอังกฤษ**
> แปลงข้อความเป็นภาษาไทยสำนวนยุทธภพและแอ็กชันแบบ **กดแปลครั้งเดียว คลีนพื้นหลังบอลลูนระดับพิกเซล แล้ววางตัวหนังสือไทยพื้นหลังใสกึ่งกลางบอลลูน เลื่อนอ่านยาวต่อเนื่องได้ทั้งตอน**

รองรับทั้ง **Google Gemini API** (`3.8 Flash`, `3.5 Flash-Lite`, `4 Hydrogen`, `4 Argon`) และ **Anthropic Claude API** (`Claude 3.7 Sonnet`, `Claude 3.5 Sonnet`, `Claude 3.5 Haiku`)

---

## 🌟 ฟีเจอร์เด่น (Key Features)

1. **ระบบ 2 ขั้นตอน (Stage 1 Clean Background → Stage 2 Thai Typesetting)**
   - **Stage 1 (Pixel Bubble Cleaner)**: ใช้ Flood-Fill ตรวจจับและลบตัวอักษรภาษาอังกฤษทุกตัวในบอลลูนคำพูดจนเกลี้ยง (รวมถึงขอบหยัก JPEG 2px) โดย **หยุดที่เส้นขอบบอลลูน ไม่ล้นทะลุไปทับเส้นผมหรือภาพวาดตัวละคร** และตัดพิกเซลนอกบอลลูนให้โปร่งใส 100%
   - **Stage 2 (Centered Thai Typesetting)**: วางตัวหนังสือภาษาไทยลงตรงกึ่งกลางบอลลูนแบบพื้นหลังใส (`background: transparent`) สวยงามเหมือนมังฮวาแปลไทยมืออาชีพ
2. **กดครั้งเดียว เลื่อนอ่านได้ยาวทั้งตอน (Continuous Lookahead Translation)**
   - สแกนหน้าจอและแปลภาพตรงหน้าทันที (Priority 0)
   - ดึงภาพถัดไปด้านล่างล่วงหน้า 2,500px (Priority 1) มาแปลรอไว้ก่อนที่คุณจะเลื่อนจอลงไปถึง
   - ผูกพิกัดคำแปลติดกับภาพการ์ตูนแบบ `1:1` เลื่อนหน้าจอเร็วแค่ไหนคำแปลก็ติดหนึบไปกับภาพ
3. **ระบบหั่นภาพหลบบอลลูน (Smart Gutter Slicer)**
   - สแกนหาร่องว่างระหว่างช่องการ์ตูนก่อนหั่นภาพเว็บตูนขนาดยาว ป้องกันการหั่นภาพผ่ากลางบอลลูน
   - รวมกล่องที่ซ้อนกันด้วย **Containment Ratio** และป้องกันกรอบคำแปลชนกัน 100%
4. **ตัดคำภาษาไทยอัตโนมัติ (Thai Word Segmentation)**
   - ใช้ `Intl.Segmenter('th')` ไม่ตัดคำไทยขาดกลางคำ พร้อมคำนวณขนาดฟอนต์ให้พอดีบอลลูน
5. **สมุดคำศัพท์มูริมกำหนดเอง (Custom Murim Glossary)**
   - บรรจุคำศัพท์ยุทธภพมาตรฐานกว่า 37 คำ (ลมปราณ, ตันเถียน, มารสวรรค์, สำนักหัวซาน ฯลฯ)
   - เพิ่มชื่อตัวละคร ท่าไม้ตาย หรือคำศัพท์เฉพาะเรื่องได้เองในหน้า Options (Export / Import JSON ได้)
6. **สลับดูต้นฉบับง่ายดาย (Peek Original)**
   - กดปุ่ม **`Alt` ค้างไว้** (หรือกดปุ่ม `ไทย ↔ EN` บนแถบควบคุม) คำแปลจะโปร่งใสให้เห็นภาพและภาษาอังกฤษต้นฉบับทันที

---

## 🚀 วิธีติดตั้งใช้งานบน Google Chrome (Installation)

1. **Clone หรือดาวน์โหลดโปรเจกต์นี้**:
   ```bash
   git clone https://github.com/<your-username>/<your-repo-name>.git
   cd <your-repo-name>
   ```
2. **ติดตั้ง Dependencies และ Build**:
   ```bash
   npm install
   npm run build
   ```
   *(จะได้โฟลเดอร์ `dist/` ที่พร้อมใช้งาน)*
3. **โหลดเข้า Google Chrome**:
   - เปิด Chrome ไปที่ URL: `chrome://extensions/`
   - เปิดสวิตช์ **Developer mode (โหมดนักพัฒนาซอฟต์แวร์)** ที่มุมขวาบน
   - กดปุ่ม **Load unpacked (โหลดส่วนขยายที่คลายการแพ็กแล้ว)**
   - เลือกโฟลเดอร์ `dist` ของโปรเจกต์นี้
4. **ใส่ API Key ใน Popup**:
   - คลิกที่ไอคอน Extension บนแถบ Chrome
   - เลือกผู้ให้บริการ: **Google Gemini** หรือ **Anthropic Claude**
   - วาง API Key แล้วกด **"ทดสอบคีย์"**

---

## 🛠️ คำสั่งสำหรับนักพัฒนา (Developer Scripts)

```bash
# ตรวจสอบ TypeScript Types
npm run typecheck

# รัน Unit Tests (ครอบคลุมตัวคลีนพิกเซล, ตัวหั่นภาพ, ตัดคำไทย)
npm test

# Build โปรเจกต์ทั้งหมด (Popup, Options, Background, Content IIFE)
npm run build

# Build แบบ Hot Reload เมื่อแก้ไขโค้ด
npm run dev
```

---

## 📂 โครงสร้างโปรเจกต์ (Project Structure)

```text
├── public/
│   ├── manifest.json            # Chrome Extension Manifest V3
│   └── icons/                   # ไอคอน 16px, 48px, 128px
├── src/
│   ├── background/
│   │   ├── bubbleCleaner.ts     # Stage 1: Flood-Fill ลบตัวอักษรระดับพิกเซลในบอลลูน
│   │   ├── claudeTranslator.ts  # เชื่อมต่อ Anthropic Claude Messages API
│   │   ├── geminiTranslator.ts  # เชื่อมต่อ Google Gemini Interactions API
│   │   ├── imageSlicer.ts       # Gutter Slicer & Containment Deduplication
│   │   ├── index.ts             # Service Worker คิวงาน & จัดการแคช
│   │   ├── priorityQueue.ts     # คิวจัดลำดับความสำคัญ (Priority 0 vs 1)
│   │   └── promptBuilder.ts     # System Prompt & Murim Glossary Injection
│   ├── content/
│   │   ├── FloatingDock.tsx     # แถบควบคุมลอยมุมขวาล่างใน Shadow DOM
│   │   ├── index.tsx            # จุดเริ่มต้น Content Script (Shadow Host)
│   │   ├── OverlayApp.tsx       # จัดการเลเยอร์คำแปลและ Scroll Observers
│   │   ├── overlayStyles.ts     # สไตล์ CSS ภายใน Shadow DOM
│   │   ├── panelScanner.ts      # สแกนและวัดพิกัด <img> การ์ตูนบนหน้าเว็บ
│   │   ├── SeamlessBubble.tsx   # Layer 1 Clean Patch + Layer 2 Transparent Thai Text
│   │   └── thaiTypesetter.ts    # Intl.Segmenter ตัดคำไทย & คำนวณฟอนต์
│   ├── options/                 # หน้าจัดการคลังศัพท์มูริม (Options Page)
│   ├── popup/                   # หน้าตั้งค่าด่วน (Popup UI)
│   └── shared/                  # Types, Storage, Murim Glossary, Messaging
├── test-pages/
│   └── murim-webtoon-demo.html  # หน้าจำลองเว็บตูนมูริมสำหรับทดสอบ
└── tests/                       # ชุดทดสอบอัตโนมัติ Vitest (13 tests)
```

---

## 📄 License
MIT License
