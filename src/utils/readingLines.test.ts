import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInterleavedReadingLines } from './readingLines';

test('buildInterleavedReadingLines pairs multi-line Hanzi and Pinyin accurately', () => {
  const hanzi = 'A: 你好！\nB: 你好！认识你很高兴。';
  const pinyin = 'A: Nǐ hǎo!\nB: Nǐ hǎo! Rènshi nǐ hěn gāoxìng.';
  const lines = buildInterleavedReadingLines(hanzi, pinyin);

  assert.equal(lines.length, 2);
  assert.deepEqual(lines[0], { hanzi: 'A: 你好！', pinyin: 'A: Nǐ hǎo!' });
  assert.deepEqual(lines[1], {
    hanzi: 'B: 你好！认识你很高兴。',
    pinyin: 'B: Nǐ hǎo! Rènshi nǐ hěn gāoxìng.',
  });
});

test('buildInterleavedReadingLines handles missing Pinyin, CRLF, and mismatched line counts safely', () => {
  assert.deepEqual(buildInterleavedReadingLines('', ''), []);

  const crlf = buildInterleavedReadingLines('第一句。\r\n\r\n第二句。', 'Dì yī jù.');
  assert.deepEqual(crlf, [
    { hanzi: '第一句。', pinyin: 'Dì yī jù.' },
    { hanzi: '第二句。', pinyin: '' },
  ]);
});
