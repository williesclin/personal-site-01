import {stat} from 'node:fs/promises';
import {publishedNews} from '../app/news-articles.mjs';

const [day] = process.argv.slice(2);
const languages = ['en', 'zh-hant'];
const minimum = 10;

if (!/^20\d{2}-\d{2}-\d{2}$/.test(day ?? '') || !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day) {
 throw Error('Provide the Taipei publication date as YYYY-MM-DD.');
}

const items = publishedNews.filter(item => item.published === day);
const errors = [];
const usedImages = new Map();
for (const item of items) {
 for (const language of languages) {
  const {image, imageAlt} = item[language];
  if (!/^\/images\/news\/[a-z0-9-]+\.(?:png|webp|jpe?g)$/.test(image ?? '') || !imageAlt?.trim()) {
   errors.push(`${item.id} (${language}) needs a local editorial image and alt text.`);
   continue;
  }
  const imageOwner = usedImages.get(image);
  if (imageOwner && imageOwner !== item.id) errors.push(`${image} is reused by ${imageOwner} and ${item.id}.`);
  usedImages.set(image, item.id);
  const file = await stat(new URL(`../public${image}`, import.meta.url)).catch(() => null);
  if (!file?.isFile() || !file.size) errors.push(`${image} is missing or empty.`);
 }
}

console.log(`${day}: ${items.length} new bilingual articles, ${items.length * languages.length} localized pages.`);
if (items.length < minimum) errors.push(`${minimum - items.length} articles remain for the daily target.`);
for (const error of errors) console.error(error);
if (errors.length) process.exitCode = 1;
