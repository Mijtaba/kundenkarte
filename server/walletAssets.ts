import { deflateSync } from 'node:zlib';

type Rgba = readonly [number, number, number, number];

const crc32 = (buffer: Buffer) => {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }

  return (crc ^ 0xffffffff) >>> 0;
};

const pngChunk = (type: string, data: Buffer) => {
  const typeBuffer = Buffer.from(type, 'ascii');
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return chunk;
};

const parseHexColor = (value: string | undefined, fallback: Rgba): Rgba => {
  const hex = value?.replace('#', '').trim();
  if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return fallback;

  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
    255
  ];
};

const createCanvas = (width: number, height: number, background: Rgba) => {
  const rowSize = 1 + width * 4;
  const pixels = Buffer.alloc(rowSize * height);

  const setPixel = (x: number, y: number, color: Rgba) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const offset = y * rowSize + 1 + x * 4;
    pixels[offset] = color[0];
    pixels[offset + 1] = color[1];
    pixels[offset + 2] = color[2];
    pixels[offset + 3] = color[3];
  };

  const fillRect = (x: number, y: number, rectWidth: number, rectHeight: number, color: Rgba) => {
    for (let row = y; row < y + rectHeight; row += 1) {
      for (let column = x; column < x + rectWidth; column += 1) {
        setPixel(column, row, color);
      }
    }
  };

  const fillCircle = (centerX: number, centerY: number, radius: number, color: Rgba) => {
    const radiusSquared = radius * radius;
    for (let row = centerY - radius; row <= centerY + radius; row += 1) {
      for (let column = centerX - radius; column <= centerX + radius; column += 1) {
        const dx = column - centerX;
        const dy = row - centerY;
        if (dx * dx + dy * dy <= radiusSquared) setPixel(column, row, color);
      }
    }
  };

  fillRect(0, 0, width, height, background);

  const toPng = () => {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header[8] = 8;
    header[9] = 6;
    return Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      pngChunk('IHDR', header),
      pngChunk('IDAT', deflateSync(pixels)),
      pngChunk('IEND', Buffer.alloc(0))
    ]);
  };

  return { fillRect, fillCircle, toPng };
};

const white: Rgba = [255, 255, 255, 255];
const transparent: Rgba = [255, 255, 255, 0];
const red: Rgba = [227, 6, 19, 255];

const drawTreueMark = (
  canvas: ReturnType<typeof createCanvas>,
  x: number,
  y: number,
  size: number,
  color: Rgba
) => {
  const unit = Math.max(2, Math.round(size / 9));
  canvas.fillRect(x, y, unit * 7, unit * 2, color);
  canvas.fillRect(x + unit * 2, y + unit * 2, unit * 3, unit * 6, color);
  canvas.fillRect(x + unit * 5, y + unit * 2, unit * 2, unit * 2, color);
};

export const googleWalletLogoPng = (hexColor?: string) => {
  const brand = parseHexColor(hexColor, red);
  const canvas = createCanvas(660, 660, brand);
  drawTreueMark(canvas, 165, 145, 330, white);
  canvas.fillRect(205, 470, 250, 42, white);
  return canvas.toPng();
};

export const googleWalletHeroPng = (hexColor?: string) => {
  const brand = parseHexColor(hexColor, red);
  const canvas = createCanvas(1860, 520, white);

  for (let index = 0; index < 34; index += 1) {
    const x = (index * 173) % 1900 - 60;
    const y = 40 + ((index * 97) % 360);
    const size = 90 + ((index * 31) % 70);
    canvas.fillCircle(x + Math.round(size / 2), y + Math.round(size / 2), Math.round(size / 2), brand);
    drawTreueMark(canvas, x + Math.round(size * 0.24), y + Math.round(size * 0.22), Math.round(size * 0.56), white);
  }

  canvas.fillRect(0, 0, 1860, 20, transparent);
  return canvas.toPng();
};
