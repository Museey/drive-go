// What the technical data room's central library takes (lib/px-library.ts; the owner's decision of 2026-12-08, ก16):
// a clip is a link, so a video or a sound file is never put in, whatever it is called; a link is a web address.
// (Putting files in, the 5 MB limit and the shops' read-only role: tests/db/px.test.mjs.)
//
//   npm run test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FILE_BYTES, isMedia, linkOf } from './px-library.ts';

const bytes = (...parts: (string | number[])[]) => Buffer.concat(parts.map(p => typeof p === 'string' ? Buffer.from(p, 'latin1') : Buffer.from(p)));

test('ไฟล์ละไม่เกิน 5 MB', () => {
  assert.equal(MAX_FILE_BYTES, 5 * 1024 * 1024);
});

test('วิดีโอและไฟล์เสียงถูกจับได้จากชื่อไฟล์ หรือจากไบต์แรกเมื่อเปลี่ยนชื่อ', () => {
  for (const name of ['a.mp4', 'A.MOV', 'b.webm', 'c.m4v', 'd.mkv', 'e.avi', 'f.mp3', 'g.m4a', 'h.wav', 'i.ogg', 'j.flac', 'k.wmv'])
    assert.equal(isMedia(name, Buffer.from('%PDF')), true, name);
  const renamed: [string, Buffer][] = [
    ['mp4', bytes([0, 0, 0, 0x20], 'ftypisom', [0, 0, 2, 0])],
    ['mov', bytes([0, 0, 0, 0x14], 'ftypqt  ')],
    ['m4a', bytes([0, 0, 0, 0x1c], 'ftypM4A ')],
    ['webm / mkv', bytes([0x1a, 0x45, 0xdf, 0xa3, 0x9f])],
    ['avi', bytes('RIFF', [1, 2, 3, 4], 'AVI LIST')],
    ['wav', bytes('RIFF', [1, 2, 3, 4], 'WAVEfmt ')],
    ['ogg', bytes('OggS', [0, 2])],
    ['flac', bytes('fLaC', [0, 0, 0, 0x22])],
    ['flv', bytes('FLV', [1, 5])],
    ['wmv', bytes([0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11, 0xa6, 0xd9])],
    ['mpeg', bytes([0, 0, 1, 0xba, 0x44])],
    ['mp3 with a tag', bytes('ID3', [4, 0, 0])],
    ['mp3 frame', bytes([0xff, 0xfb, 0x90, 0x64])],
    ['aac', bytes([0xff, 0xf1, 0x50, 0x80])],
  ];
  for (const [what, b] of renamed) assert.equal(isMedia('manual.pdf', b), true, what);
});

test('ไฟล์เอกสารไม่ถูกนับเป็นวิดีโอ', () => {
  const docs: [string, Buffer][] = [
    ['a.pdf', bytes('%PDF-1.4\n')],
    ['a.png', bytes([0x89], 'PNG\r\n', [0x1a, 0x0a])],
    ['a.jpg', bytes([0xff, 0xd8, 0xff, 0xe0])],
    ['a.gif', bytes('GIF89a')],
    ['a.webp', bytes('RIFF', [1, 2, 3, 4], 'WEBPVP8 ')],
    ['a.docx', bytes('PK', [3, 4, 20, 0])],
    ['a.xls', bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1])],
    ['a.txt', bytes([0xff, 0xfe], 'h\0i\0')],   // UTF-16 text
    ['a.csv', bytes([0xef, 0xbb, 0xbf], 'ID3,FLV,ftyp')],
    ['a.txt', Buffer.alloc(0)],
  ];
  for (const [name, b] of docs) assert.equal(isMedia(name, b), false, name);
});

test('ลิงก์ต้องเป็นที่อยู่เว็บ http หรือ https เท่านั้น', () => {
  assert.equal(linkOf('https://youtu.be/abcdefghijk'), 'https://youtu.be/abcdefghijk');
  assert.equal(linkOf(' https://drive.google.com/file/d/x/view?usp=sharing '), 'https://drive.google.com/file/d/x/view?usp=sharing');
  assert.equal(linkOf(''), '');
  for (const bad of ['javascript:alert(1)', 'data:video/mp4;base64,AAAA', 'file:///C:/clip.mp4', 'ftp://x/clip.mp4', 'youtube.com/watch?v=x', 'blob:https://x/y'])
    assert.throws(() => linkOf(bad), { status: 400 }, bad);
});
