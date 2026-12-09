import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { lookCutout } from '../../scripts/content/lib';

describe('lookCutout: fondo blanco → transparente', () => {
  it('quita el fondo, conserva el blanco dentro de la silueta y apoya la foto abajo', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280"><rect width="720" height="1280" fill="#fff"/><path d="M230 330 Q360 280 490 330 L560 1200 L160 1200 Z" fill="#5b1a2b"/><rect x="300" y="420" width="120" height="160" fill="#fff"/></svg>';
    const f = path.join(os.tmpdir(), `look-${Date.now()}.png`);
    await sharp(Buffer.from(svg)).png().toFile(f);
    const { data, info } = await sharp(await lookCutout(f, 720)).raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)];
    expect(info.channels).toBe(4);
    expect(px(5, 5)[3]).toBe(0);                       // fondo transparente
    expect(px(360, 900)[3]).toBe(255);                 // vestido opaco
    expect(px(360, 500)).toEqual([255, 255, 255, 255]); // blanco interior (rodeado por la prenda) intacto
    fs.rmSync(f);
  });
});
