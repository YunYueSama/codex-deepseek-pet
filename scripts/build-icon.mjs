import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const art=fileURLToPath(new URL('../design/sources/work-v4/icon.png',import.meta.url));
const target=fileURLToPath(new URL('../build/icon.png',import.meta.url));
await sharp(art).resize(512,512,{fit:'contain',background:'#00000000'}).png().toFile(target);
const sizes=[16,24,32,48,64,128,256];
const layers=await Promise.all(sizes.map(size=>sharp(target).resize(size).png().toBuffer()));
await fs.writeFile(new URL('../build/icon.ico',import.meta.url),await pngToIco(layers));
