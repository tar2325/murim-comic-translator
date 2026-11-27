import { GlossaryEntry } from './types';

export const DEFAULT_MURIM_GLOSSARY: GlossaryEntry[] = [
  // พลังและวรยุทธ์ (Martial Arts & Cultivation)
  { id: 'm-1', source: 'Qi / Ki / Internal Energy', target: 'ลมปราณ / กำลังภายใน', category: 'martial_art', enabled: true },
  { id: 'm-2', source: 'Dantian', target: 'ตันเถียน', category: 'martial_art', enabled: true },
  { id: 'm-3', source: 'Meridians / Blood Vessels', target: 'เส้นลมปราณ / เส้นชีพจร', category: 'martial_art', enabled: true },
  { id: 'm-4', source: 'Sword Qi / Sword Aura', target: 'ปราณกระบี่', category: 'martial_art', enabled: true },
  { id: 'm-5', source: 'Martial Arts / Martial Technique', target: 'วรยุทธ์ / เคล็ดวิชา', category: 'martial_art', enabled: true },
  { id: 'm-6', source: 'Cultivation', target: 'การบำเพ็ญเพียร / ฝึกตน', category: 'martial_art', enabled: true },
  { id: 'm-7', source: 'Closed-door Training', target: 'กักตนฝึกวิชา', category: 'martial_art', enabled: true },
  { id: 'm-8', source: 'Qi Deviation', target: 'ธาตุไฟเข้าแทรก', category: 'martial_art', enabled: true },
  { id: 'm-9', source: 'Breakthrough / Enlightenment', target: 'ทะลวงคอขวด / บรรลุธรรม', category: 'martial_art', enabled: true },
  { id: 'm-10', source: 'Killing Intent', target: 'จิตสังหาร', category: 'martial_art', enabled: true },
  { id: 'm-11', source: 'Footwork / Qinggong', target: 'วิชาตัวเบา', category: 'martial_art', enabled: true },
  { id: 'm-12', source: 'Elixir / Spirit Pill', target: 'โอสถทิพย์ / ยาเม็ดวิเศษ', category: 'martial_art', enabled: true },
  { id: 'm-13', source: 'Peak Realm / Transcendent Realm', target: 'ระดับสุดยอดฝีมือ / ขอบเขตเหนือมนุษย์', category: 'martial_art', enabled: true },

  // สำนัก ตระกูล และฝ่าย (Sects & Factions)
  { id: 's-1', source: 'Murim / Jianghu / Kangho', target: 'ยุทธภพ / มูริม', category: 'sect', enabled: true },
  { id: 's-2', source: 'Orthodox Faction / Righteous Sect', target: 'ฝ่ายธรรมะ', category: 'sect', enabled: true },
  { id: 's-3', source: 'Unorthodox Faction', target: 'ฝ่ายอธรรม', category: 'sect', enabled: true },
  { id: 's-4', source: 'Demonic Cult / Heavenly Demon Cult', target: 'พรรคมาร / พรรคมารสวรรค์', category: 'sect', enabled: true },
  { id: 's-5', source: 'Heavenly Demon', target: 'มารสวรรค์', category: 'sect', enabled: true },
  { id: 's-6', source: 'Murim Alliance', target: 'พันธมิตรยุทธภพ', category: 'sect', enabled: true },
  { id: 's-7', source: 'Mount Hua Sect', target: 'สำนักหัวซาน', category: 'sect', enabled: true },
  { id: 's-8', source: 'Wudang Sect', target: 'สำนักบู๊ตึ๊ง', category: 'sect', enabled: true },
  { id: 's-9', source: 'Shaolin Temple', target: 'วัดเส้าหลิน', category: 'sect', enabled: true },
  { id: 's-10', source: 'Kunlun Sect', target: 'สำนักคุนหลุน', category: 'sect', enabled: true },
  { id: 's-11', source: 'Beggars Sect / Beggar Union', target: 'พรรคกระยาจก', category: 'sect', enabled: true },
  { id: 's-12', source: 'Namgung Clan', target: 'ตระกูลหนานกง', category: 'sect', enabled: true },
  { id: 's-13', source: 'Sichuan Tang Clan', target: 'ตระกูลถังแห่งเสฉวน', category: 'sect', enabled: true },
  { id: 's-14', source: 'Zhuge Clan / Moyong Clan', target: 'ตระกูลจูกัด / ตระกูลมู่หรง', category: 'sect', enabled: true },

  // คำเรียกขานและสำนวน (Honorifics & Idioms)
  { id: 'h-1', source: 'Young Master', target: 'คุณชายน้อย', category: 'honorific', enabled: true },
  { id: 'h-2', source: 'Sect Leader', target: 'เจ้าสำนัก', category: 'honorific', enabled: true },
  { id: 'h-3', source: 'Patriarch / Clan Head', target: 'ประมุขตระกูล / ผู้นำตระกูล', category: 'honorific', enabled: true },
  { id: 'h-4', source: 'Elder / Supreme Elder', target: 'ผู้อาวุโส / ผู้อาวุโสสูงสุด', category: 'honorific', enabled: true },
  { id: 'h-5', source: 'Senior Brother / Junior Brother', target: 'ศิษย์พี่ / ศิษย์น้อง', category: 'honorific', enabled: true },
  { id: 'h-6', source: 'Senior Sister / Junior Sister', target: 'ศิษย์พี่หญิง / ศิษย์น้องหญิง', category: 'honorific', enabled: true },
  { id: 'h-7', source: 'Master / Shifu', target: 'ท่านอาจารย์', category: 'honorific', enabled: true },
  { id: 'h-8', source: 'This old man / This humble one', target: 'ผู้เฒ่าเช่นข้า / ผู้น้อย', category: 'honorific', enabled: true },
  { id: 'h-9', source: 'Courting death!', target: 'รนหาที่ตาย!', category: 'other', enabled: true },
  { id: 'h-10', source: 'You dare?!', target: 'เจ้าบังอาจนักรึ?!', category: 'other', enabled: true },
];
