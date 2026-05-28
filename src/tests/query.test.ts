import { chunkText } from '../services/chunkService';

describe('chunkService', () => {
  it('returns a single chunk for short text', () => {
    const text = 'Hello world this is a short text.';
    const chunks = chunkText(text, 500, 50);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toBe(text.trim());
  });

  it('splits long text into multiple chunks', () => {
    const words = Array(600).fill('word');
    const text = words.join(' ');
    const chunks = chunkText(text, 200, 20);
    expect(chunks.length).toBeGreaterThan(1);
  });

  it('respects overlap — last words of chunk N appear in chunk N+1', () => {
    const words = Array(250).fill(null).map((_, i) => `word${i}`);
    const text = words.join(' ');
    const chunks = chunkText(text, 100, 20);

    const chunk0Words = chunks[0].split(' ');
    const chunk1Words = chunks[1].split(' ');
    const lastOverlapWord = chunk0Words[chunk0Words.length - 1];

    expect(chunk1Words).toContain(lastOverlapWord);
  });

  it('returns empty array for empty input', () => {
    expect(chunkText('')).toEqual([]);
    expect(chunkText('   ')).toEqual([]);
  });
});
